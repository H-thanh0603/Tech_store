import type { OrderStatus, PaymentStatus } from '@/lib/commerce/types'

const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['confirmed', 'cancelled', 'expired'],
  awaiting_payment: ['confirmed', 'cancelled', 'expired'],
  confirmed: ['packing', 'cancelled'],
  packing: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: [],
  // Returns are decided through admin_decide_return, which either
  // restocks (returned) or restores the previous state server-side.
  // Mirrors SQL admin_update_order (which rejects return_requested).
  return_requested: [],
  returned: [],
  cancelled: [],
  expired: [],
}

export const ORDER_STATUS_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> =
  ORDER_TRANSITIONS

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  if (from === to) return false
  return ORDER_TRANSITIONS[from].includes(to)
}

export function allowedNextOrderStatuses(from: OrderStatus): OrderStatus[] {
  return [...ORDER_TRANSITIONS[from]]
}

export function canMarkPaymentPaid(
  status: PaymentStatus,
  orderStatus?: OrderStatus,
): boolean {
  if (status !== 'pending') return false
  if (orderStatus && (orderStatus === 'cancelled' || orderStatus === 'expired' || orderStatus === 'returned')) {
    return false
  }
  return true
}

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return ORDER_TRANSITIONS[status].length === 0
}
