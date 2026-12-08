-- Allow an intermediate 'applying' claim state on assistant_staged_changes so
-- concurrent POST /api/v1/assistant/merchant/approve calls cannot pass the
-- staged check simultaneously and double-execute relative price/stock mutations.

alter table assistant_staged_changes
  drop constraint if exists assistant_staged_changes_status_check;

alter table assistant_staged_changes
  add constraint assistant_staged_changes_status_check
  check (status in ('staged', 'applying', 'applied', 'discarded'));
