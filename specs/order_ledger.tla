--------------------------- MODULE order_ledger ---------------------------
\* Formal state machine for TechStore's joint Order x Payment x Inventory
\* Reservation x Coupon Redemption ledger.
\*
\* Mirrors the SQL RPCs in supabase/migrations/202609230011_order_ledger_invariants.sql:
\*   - place_order_internal (PlaceOrder)
\*   - order_mark_paid_by_gateway (GatewayPay, GatewayLateReopen)
\*   - admin_update_order (AdminMarkPaid, AdminAdvance, AdminComplete, CancelOrder)
\*   - release_expired_reservations / order_track (ExpireUnpaid)
\*   - request_order_return / admin_decide_return (RequestReturn, ApproveReturn, RejectReturn)

EXTENDS Naturals, FiniteSets

CONSTANTS
  Orders,        \* e.g. {o1, o2}
  InitialStock,  \* e.g. 2
  CouponLimit    \* e.g. 1

VARIABLES
  onHand,        \* inventory.quantity
  orderStatus,   \* [Orders -> {"none","pending","awaiting_payment","confirmed","packing","shipping","completed","cancelled","expired","return_requested","returned"}]
  paymentStatus, \* [Orders -> {"none","pending","paid","expired"}]
  reserved,      \* [Orders -> {0, 1}] active inventory_reservations row exists
  resExpires,    \* [Orders -> {"none","timed","never"}] inventory_reservations.expires_at
  prevStatus,    \* [Orders -> {"none","shipping","completed"}] order_returns.previous_order_status
  couponUsed,    \* [Orders -> BOOLEAN] active coupon_redemptions row exists
  deducted       \* [Orders -> BOOLEAN] ghost variable: inventory.quantity currently holds -1 for this order

vars == <<onHand, orderStatus, paymentStatus, reserved, resExpires, prevStatus, couponUsed, deducted>>

OrderStatuses == {
  "none", "pending", "awaiting_payment", "confirmed", "packing",
  "shipping", "completed", "cancelled", "expired", "return_requested", "returned"
}
PaymentStatuses == {"none", "pending", "paid", "expired"}
ResExpiries == {"none", "timed", "never"}
PrevStatuses == {"none", "shipping", "completed"}

RECURSIVE SumOver(_, _)
SumOver(S, f) ==
  IF S = {} THEN 0
  ELSE LET x == CHOOSE y \in S : TRUE
       IN f[x] + SumOver(S \ {x}, f)

SumReserved == SumOver(Orders, [o \in Orders |-> reserved[o]])
SumDeducted == SumOver(Orders, [o \in Orders |-> IF deducted[o] THEN 1 ELSE 0])
SumCoupon   == SumOver(Orders, [o \in Orders |-> IF couponUsed[o] THEN 1 ELSE 0])
Available   == onHand - SumReserved

Init ==
  /\ onHand = InitialStock
  /\ orderStatus = [o \in Orders |-> "none"]
  /\ paymentStatus = [o \in Orders |-> "none"]
  /\ reserved = [o \in Orders |-> 0]
  /\ resExpires = [o \in Orders |-> "none"]
  /\ prevStatus = [o \in Orders |-> "none"]
  /\ couponUsed = [o \in Orders |-> FALSE]
  /\ deducted = [o \in Orders |-> FALSE]

\* place_order_internal: reserves 1 unit (timed if holdsStock else never), optionally consumes coupon.
PlaceOrder(o, holdsStock, useCoupon) ==
  /\ orderStatus[o] = "none"
  /\ Available >= 1
  /\ (~useCoupon \/ SumCoupon < CouponLimit)
  /\ orderStatus' = [orderStatus EXCEPT ![o] = IF holdsStock THEN "awaiting_payment" ELSE "pending"]
  /\ paymentStatus' = [paymentStatus EXCEPT ![o] = "pending"]
  /\ reserved' = [reserved EXCEPT ![o] = 1]
  /\ resExpires' = [resExpires EXCEPT ![o] = IF holdsStock THEN "timed" ELSE "never"]
  /\ couponUsed' = [couponUsed EXCEPT ![o] = useCoupon]
  /\ UNCHANGED <<onHand, prevStatus, deducted>>

\* order_mark_paid_by_gateway (normal or clock-expired awaiting_payment): marks paid & clears reservation expiry.
GatewayPay(o) ==
  /\ orderStatus[o] = "awaiting_payment"
  /\ paymentStatus[o] = "pending"
  /\ paymentStatus' = [paymentStatus EXCEPT ![o] = "paid"]
  /\ resExpires' = [resExpires EXCEPT ![o] = "never"]
  /\ UNCHANGED <<onHand, orderStatus, reserved, prevStatus, couponUsed, deducted>>

\* order_mark_paid_by_gateway Case 2 (swept expired -> confirmed/paid): re-acquires active reservation with no expiry.
GatewayLateReopen(o) ==
  /\ orderStatus[o] = "expired"
  /\ paymentStatus[o] = "expired"
  /\ Available >= 1
  /\ orderStatus' = [orderStatus EXCEPT ![o] = "confirmed"]
  /\ paymentStatus' = [paymentStatus EXCEPT ![o] = "paid"]
  /\ reserved' = [reserved EXCEPT ![o] = 1]
  /\ resExpires' = [resExpires EXCEPT ![o] = "never"]
  /\ UNCHANGED <<onHand, prevStatus, couponUsed, deducted>>

\* admin_update_order(..., p_payment_status => 'paid'): forbids terminal orders, clears reservation expiry.
AdminMarkPaid(o) ==
  /\ paymentStatus[o] = "pending"
  /\ orderStatus[o] \notin {"none", "cancelled", "expired", "returned"}
  /\ paymentStatus' = [paymentStatus EXCEPT ![o] = "paid"]
  /\ resExpires' = [resExpires EXCEPT ![o] = IF reserved[o] = 1 THEN "never" ELSE resExpires[o]]
  /\ UNCHANGED <<onHand, orderStatus, reserved, prevStatus, couponUsed, deducted>>

\* admin_update_order non-terminal fulfillment advances.
AdminAdvance(o, next) ==
  /\ \/ (orderStatus[o] \in {"pending", "awaiting_payment"} /\ next = "confirmed")
     \/ (orderStatus[o] = "confirmed" /\ next = "packing")
     \/ (orderStatus[o] = "packing" /\ next = "shipping")
  /\ orderStatus' = [orderStatus EXCEPT ![o] = next]
  /\ UNCHANGED <<onHand, paymentStatus, reserved, resExpires, prevStatus, couponUsed, deducted>>

\* admin_update_order(..., 'completed'): releases active reservation and deducts onHand atomically.
AdminComplete(o) ==
  /\ orderStatus[o] = "shipping"
  /\ reserved[o] = 1
  /\ onHand >= 1
  /\ orderStatus' = [orderStatus EXCEPT ![o] = "completed"]
  /\ onHand' = onHand - 1
  /\ reserved' = [reserved EXCEPT ![o] = 0]
  /\ resExpires' = [resExpires EXCEPT ![o] = "none"]
  /\ deducted' = [deducted EXCEPT ![o] = TRUE]
  /\ UNCHANGED <<paymentStatus, prevStatus, couponUsed>>

\* admin_update_order / customer_cancel_order: cancels active pre-shipping order, releases reservation & coupon.
CancelOrder(o) ==
  /\ orderStatus[o] \in {"pending", "awaiting_payment", "confirmed", "packing"}
  /\ orderStatus' = [orderStatus EXCEPT ![o] = "cancelled"]
  /\ reserved' = [reserved EXCEPT ![o] = 0]
  /\ resExpires' = [resExpires EXCEPT ![o] = "none"]
  /\ couponUsed' = [couponUsed EXCEPT ![o] = FALSE]
  /\ UNCHANGED <<onHand, paymentStatus, prevStatus, deducted>>

\* release_expired_reservations / order_track: only expires awaiting_payment + pending timed holds.
ExpireUnpaid(o) ==
  /\ orderStatus[o] = "awaiting_payment"
  /\ paymentStatus[o] = "pending"
  /\ resExpires[o] = "timed"
  /\ orderStatus' = [orderStatus EXCEPT ![o] = "expired"]
  /\ paymentStatus' = [paymentStatus EXCEPT ![o] = "expired"]
  /\ reserved' = [reserved EXCEPT ![o] = 0]
  /\ resExpires' = [resExpires EXCEPT ![o] = "none"]
  /\ couponUsed' = [couponUsed EXCEPT ![o] = FALSE]
  /\ UNCHANGED <<onHand, prevStatus, deducted>>

\* request_order_return: from shipping or completed, snapshots previous_order_status under FOR UPDATE.
RequestReturn(o) ==
  /\ orderStatus[o] \in {"shipping", "completed"}
  /\ orderStatus' = [orderStatus EXCEPT ![o] = "return_requested"]
  /\ prevStatus' = [prevStatus EXCEPT ![o] = orderStatus[o]]
  /\ UNCHANGED <<onHand, paymentStatus, reserved, resExpires, couponUsed, deducted>>

\* admin_decide_return(..., p_approve => true): releases any reservation, only restocks if previously completed.
ApproveReturn(o, restock) ==
  /\ orderStatus[o] = "return_requested"
  /\ LET wasCompleted == (prevStatus[o] = "completed")
         doRestock == restock /\ wasCompleted
     IN
       /\ orderStatus' = [orderStatus EXCEPT ![o] = "returned"]
       /\ reserved' = [reserved EXCEPT ![o] = 0]
       /\ resExpires' = [resExpires EXCEPT ![o] = "none"]
       /\ couponUsed' = [couponUsed EXCEPT ![o] = FALSE]
       /\ onHand' = IF doRestock THEN onHand + 1 ELSE onHand
       /\ deducted' = [deducted EXCEPT ![o] = IF doRestock THEN FALSE ELSE deducted[o]]
       /\ UNCHANGED <<paymentStatus, prevStatus>>

\* admin_decide_return(..., p_approve => false): restores previous_order_status cleanly.
RejectReturn(o) ==
  /\ orderStatus[o] = "return_requested"
  /\ orderStatus' = [orderStatus EXCEPT ![o] = prevStatus[o]]
  /\ prevStatus' = [prevStatus EXCEPT ![o] = "none"]
  /\ UNCHANGED <<onHand, paymentStatus, reserved, resExpires, couponUsed, deducted>>

Next ==
  \E o \in Orders :
    \/ \E holds \in BOOLEAN, useC \in BOOLEAN : PlaceOrder(o, holds, useC)
    \/ GatewayPay(o)
    \/ GatewayLateReopen(o)
    \/ AdminMarkPaid(o)
    \/ \E nxt \in {"confirmed", "packing", "shipping"} : AdminAdvance(o, nxt)
    \/ AdminComplete(o)
    \/ CancelOrder(o)
    \/ ExpireUnpaid(o)
    \/ RequestReturn(o)
    \/ \E r \in BOOLEAN : ApproveReturn(o, r)
    \/ RejectReturn(o)

Spec == Init /\ [][Next]_vars

\* ─── Safety Invariants ───────────────────────────────────────────────────────

TypeOK ==
  /\ onHand \in 0..InitialStock
  /\ orderStatus \in [Orders -> OrderStatuses]
  /\ paymentStatus \in [Orders -> PaymentStatuses]
  /\ reserved \in [Orders -> {0, 1}]
  /\ resExpires \in [Orders -> ResExpiries]
  /\ prevStatus \in [Orders -> PrevStatuses]
  /\ couponUsed \in [Orders -> BOOLEAN]
  /\ deducted \in [Orders -> BOOLEAN]

\* 1. Stock floor: on-hand stock never goes negative or below active reservations.
InvStockFloor ==
  /\ onHand >= 0
  /\ onHand >= SumReserved

\* 2. Conservation of stock: on-hand + currently deducted orders == InitialStock (no phantom stock).
InvStockConservation ==
  onHand + SumDeducted = InitialStock

\* 3. Reservation coherence: active reservation exists iff order is pre-completion active;
\*    paid orders never hold a timed reservation that could silently expire after 24h.
InvReservationCoherence ==
  \A o \in Orders :
    /\ (reserved[o] = 1) <=>
         ( orderStatus[o] \in {"pending", "awaiting_payment", "confirmed", "packing", "shipping"}
           \/ (orderStatus[o] = "return_requested" /\ prevStatus[o] = "shipping") )
    /\ (reserved[o] = 0) <=> (resExpires[o] = "none")
    /\ (paymentStatus[o] = "paid" /\ reserved[o] = 1) => (resExpires[o] = "never")

\* 4. Payment/order coherence: expired orders are never paid.
InvPaymentOrderCoherence ==
  \A o \in Orders :
    (orderStatus[o] = "expired") => (paymentStatus[o] # "paid")

\* 5. Coupon quota conservation: active redemptions never exceed limit and terminal orders release coupons.
InvCouponQuota ==
  /\ SumCoupon <= CouponLimit
  /\ \A o \in Orders :
       orderStatus[o] \in {"none", "cancelled", "expired", "returned"} => ~couponUsed[o]

=============================================================================
