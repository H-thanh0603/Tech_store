# Supabase Migrations & RPC Invariants

- **Forward-only migrations:** Never edit an already-applied migration. Add a new timestamped compensating migration (`YYYYMMDDNNNN_<slug>.sql`) instead.
- **No duplicate RPC arities:** Before changing an RPC signature, `DROP FUNCTION IF EXISTS public.<fn>(<old arg types>)` in the same migration so PostgREST never hits ambiguous overloads.
- **Order/payment/stock ledger:** Keep `admin_update_order` transitions in lockstep with `lib/admin/status-rules.ts` and `specs/order_ledger.tla`. Never restock inventory unless the order actually transitioned out of a fulfilled state; lock `orders` (`FOR UPDATE`) before return/refund mutations.
- **Merchant staged changes:** Preserve the atomic CAS claim flow (`pending -> applying -> applied/failed`) and non-null `actor_user_id` SoD checks in `assistant_merchant_staged`.
- **Required local verification loop:** After any SQL change, run:
  ```bash
  supabase db reset --yes && supabase test db && npm run db:types
  ```
  Commit the regenerated `lib/supabase/database.types.ts` alongside the migration.
