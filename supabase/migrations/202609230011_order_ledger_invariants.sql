-- Order x Payment x Inventory Reservation x Coupon ledger invariants
-- (mirrors specs/order_ledger.tla).
--
-- Fixes 4 live state-machine / accounting bugs without adding new RPC overloads:
--   1. Clearing inventory_reservations.expires_at & store_inventory_reservations.expires_at
--      when payment settles (gateway or admin mark_paid) so paid orders taking >24h
--      never lose reservation protection or fail STOCK_CONSTRAINT on completion.
--   2. Rejecting admin mark_paid on cancelled/expired/returned orders & recording paid_at.
--   3. Fixing admin_decide_return for 'shipping' orders (release reservations, never
--      inflate inventory.quantity when stock was never decremented), adding FOR UPDATE
--      to request_order_return, deterministic variant lock order, and SQL refund bounds.
--   4. Re-creating active (non-expiring) reservations on VNPay late-payment reopen,
--      tightening order_track lazy expiry to awaiting_payment + all stock-holding methods,
--      and unifying place_order_internal coupon lock ordering + unique_violation handling.

create or replace function available_variant_stock(p_variant_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select greatest(
    inv.quantity - inv.reserved_quantity - coalesce((
      select sum(ir.quantity)
      from inventory_reservations ir
      join orders o on o.id = ir.order_id
      where ir.variant_id = p_variant_id
        and ir.released_at is null
        and (ir.expires_at is null or ir.expires_at > now())
        and o.order_status not in ('cancelled', 'expired', 'returned')
    ), 0),
    0
  )::integer
  from inventory inv
  where inv.variant_id = p_variant_id;
$$;

revoke all on function available_variant_stock(uuid) from public;
grant execute on function available_variant_stock(uuid) to anon, authenticated;

create or replace function enforce_inventory_reservation_floor()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_active_reserved integer;
begin
  select coalesce(sum(ir.quantity), 0)::integer
    into v_active_reserved
  from inventory_reservations ir
  join orders o on o.id = ir.order_id
  where ir.variant_id = new.variant_id
    and ir.released_at is null
    and (ir.expires_at is null or ir.expires_at > now())
    and o.order_status not in ('cancelled', 'expired', 'returned');

  if new.quantity < new.reserved_quantity + v_active_reserved then
    raise exception using
      errcode = '23514',
      message = 'inventory quantity cannot be lower than active reservations';
  end if;

  return new;
end;
$$;

revoke all on function enforce_inventory_reservation_floor() from public, anon, authenticated;

create or replace function admin_adjust_inventory(
  p_variant_id uuid,
  p_delta integer,
  p_reason_code text,
  p_note text default null,
  p_actor_label text default 'admin',
  p_expected_quantity integer default null,
  p_low_stock_threshold integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inv inventory%rowtype;
  v_prev integer;
  v_new integer;
  v_reserved integer;
  v_available integer;
  v_adj_id uuid;
begin
  if p_variant_id is null then
    return jsonb_build_object('code', 'VALIDATION_ERROR', 'message', 'Thiếu variant.');
  end if;
  if p_delta is null or p_delta = 0 then
    return jsonb_build_object('code', 'VALIDATION_ERROR', 'message', 'Delta phải khác 0.');
  end if;
  if p_reason_code is null or p_reason_code not in (
    'restock', 'correction', 'damaged', 'returned', 'manual_adjustment'
  ) then
    return jsonb_build_object('code', 'VALIDATION_ERROR', 'message', 'Reason code không hợp lệ.');
  end if;

  select * into v_inv
  from inventory
  where variant_id = p_variant_id
  for update;

  if not found then
    return jsonb_build_object('code', 'NOT_FOUND', 'message', 'Không tìm thấy tồn kho.');
  end if;

  if p_expected_quantity is not null and v_inv.quantity <> p_expected_quantity then
    return jsonb_build_object(
      'code', 'CONFLICT',
      'message', 'Tồn kho đã thay đổi. Tải lại và thử lại.',
      'currentQuantity', v_inv.quantity
    );
  end if;

  select v_inv.reserved_quantity + coalesce(sum(ir.quantity), 0)::integer
    into v_reserved
  from inventory_reservations ir
  join orders o on o.id = ir.order_id
  where ir.variant_id = p_variant_id
    and ir.released_at is null
    and (ir.expires_at is null or ir.expires_at > now())
    and o.order_status not in ('cancelled', 'expired', 'returned');

  v_reserved := coalesce(v_reserved, v_inv.reserved_quantity);
  v_prev := v_inv.quantity;
  v_new := v_prev + p_delta;
  v_available := v_new - v_reserved;

  if v_new < 0 or v_available < 0 then
    return jsonb_build_object(
      'code', 'STOCK_CONSTRAINT',
      'message', 'Tồn khả dụng không được âm (còn hàng đang giữ chỗ).'
    );
  end if;

  update inventory
  set quantity = v_new,
      low_stock_threshold = coalesce(p_low_stock_threshold, low_stock_threshold),
      updated_at = now()
  where id = v_inv.id
  returning * into v_inv;

  insert into inventory_adjustments (
    inventory_id, variant_id, previous_quantity, delta, new_quantity,
    reason_code, note, actor_label
  ) values (
    v_inv.id, p_variant_id, v_prev, p_delta, v_new,
    p_reason_code,
    nullif(trim(coalesce(p_note, '')), ''),
    coalesce(nullif(trim(p_actor_label), ''), 'admin')
  )
  returning id into v_adj_id;

  return jsonb_build_object(
    'code', 'OK',
    'adjustmentId', v_adj_id,
    'previousQuantity', v_prev,
    'delta', p_delta,
    'newQuantity', v_new,
    'reservedQuantity', v_reserved,
    'available', v_available,
    'lowStockThreshold', v_inv.low_stock_threshold
  );
end;
$$;

create or replace function admin_update_order(
  p_order_code text,
  p_order_status text default null,
  p_payment_status text default null,
  p_reason text default null,
  p_actor_label text default 'admin'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order orders%rowtype;
  v_from text;
  v_to text;
  v_res record;
  v_allowed boolean := false;
  v_actor text := coalesce(nullif(trim(p_actor_label), ''), 'admin');
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
  v_pay_from text;
  v_on_hand integer;
begin
  if p_order_code is null or trim(p_order_code) = '' then
    return jsonb_build_object('code', 'NOT_FOUND');
  end if;
  if p_order_status is null and p_payment_status is null then
    return jsonb_build_object('code', 'VALIDATION_ERROR');
  end if;

  select * into v_order
  from orders
  where order_code = upper(trim(p_order_code))
  for update;

  if not found then
    return jsonb_build_object('code', 'NOT_FOUND');
  end if;

  v_from := v_order.order_status;

  -- Validate the complete request before performing either payment or order writes.
  if p_payment_status is not null then
    if p_payment_status <> 'paid'
       or v_order.payment_status <> 'pending'
       or v_from in ('cancelled', 'expired', 'returned') then
      return jsonb_build_object('code', 'INVALID_PAYMENT');
    end if;
  end if;

  if p_order_status is not null then
    v_to := p_order_status;
    if v_to = v_from then
      return jsonb_build_object('code', 'INVALID_TRANSITION');
    end if;

    v_allowed := case v_from
      when 'pending' then v_to in ('confirmed', 'cancelled', 'expired')
      when 'awaiting_payment' then v_to in ('confirmed', 'cancelled', 'expired')
      when 'confirmed' then v_to in ('packing', 'cancelled')
      when 'packing' then v_to in ('shipping', 'cancelled')
      when 'shipping' then v_to in ('completed')
      else false
    end;
    if not v_allowed then
      return jsonb_build_object('code', 'INVALID_TRANSITION');
    end if;
    if v_to in ('cancelled', 'expired') and v_reason is null then
      return jsonb_build_object('code', 'REASON_REQUIRED', 'message', 'Hủy đơn bắt buộc nhập lý do.');
    end if;

    if v_to = 'completed' then
      for v_res in
        select ir.id, ir.variant_id, ir.quantity
        from inventory_reservations ir
        where ir.order_id = v_order.id and ir.released_at is null
        order by ir.variant_id
        for update of ir
      loop
        select quantity into v_on_hand
        from inventory
        where variant_id = v_res.variant_id
        for update;

        if not found or v_on_hand < v_res.quantity then
          return jsonb_build_object('code', 'STOCK_CONSTRAINT');
        end if;
      end loop;
    end if;
  end if;

  if p_payment_status is not null then
    v_pay_from := v_order.payment_status;
    update orders
    set payment_status = 'paid',
        paid_at = coalesce(paid_at, now()),
        updated_at = now()
    where id = v_order.id
    returning * into v_order;

    -- Once settled, reservations must never silently expire after 24h.
    update inventory_reservations
    set expires_at = null
    where order_id = v_order.id and released_at is null and expires_at is not null;

    update store_inventory_reservations
    set expires_at = null
    where order_id = v_order.id and released_at is null and expires_at is not null;

    insert into order_status_events (order_id, from_status, to_status, event_type, reason, actor_label)
    values (v_order.id, v_pay_from, 'paid', 'payment_status', v_reason, v_actor);

    insert into admin_audit_logs (action, entity_type, entity_id, payload, actor_label)
    values (
      'mark_paid', 'order', v_order.order_code,
      jsonb_build_object('from', v_pay_from, 'to', 'paid'), v_actor
    );
  end if;

  if p_order_status is not null then
    update orders
    set order_status = v_to, updated_at = now()
    where id = v_order.id
    returning * into v_order;

    insert into order_status_events (order_id, from_status, to_status, event_type, reason, actor_label)
    values (v_order.id, v_from, v_to, 'order_status', v_reason, v_actor);

    insert into admin_audit_logs (action, entity_type, entity_id, payload, actor_label)
    values (
      case when v_to in ('cancelled', 'expired') then 'cancel_order' else 'status_change' end,
      'order', v_order.order_code,
      jsonb_build_object('from', v_from, 'to', v_to, 'reason', v_reason), v_actor
    );

    if v_to in ('cancelled', 'expired') then
      update inventory_reservations
      set released_at = now()
      where order_id = v_order.id and released_at is null;

      update coupon_redemptions
      set released_at = now()
      where order_id = v_order.id and released_at is null;
    elsif v_to = 'completed' then
      for v_res in
        select ir.id, ir.variant_id, ir.quantity
        from inventory_reservations ir
        where ir.order_id = v_order.id and ir.released_at is null
        order by ir.variant_id
        for update of ir
      loop
        update inventory_reservations
        set released_at = now()
        where id = v_res.id;

        update inventory
        set quantity = quantity - v_res.quantity,
            updated_at = now()
        where variant_id = v_res.variant_id;
      end loop;
    end if;
  end if;

  return jsonb_build_object(
    'code', 'OK',
    'orderCode', v_order.order_code,
    'orderStatus', v_order.order_status,
    'paymentStatus', v_order.payment_status
  );
end;
$$;

create or replace function order_mark_paid_by_gateway(
  p_order_code text,
  p_vnp_transaction_no text,
  p_vnp_amount bigint,
  p_vnp_pay_date text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order orders%rowtype;
  v_transaction_no text := nullif(trim(coalesce(p_vnp_transaction_no, '')), '');
  v_pay_date text := nullif(trim(coalesce(p_vnp_pay_date, '')), '');
  v_line record;
  v_avail integer;
begin
  if p_order_code is null or trim(p_order_code) = ''
     or v_transaction_no is null
     or p_vnp_amount is null
     or p_vnp_amount <= 0 then
    return jsonb_build_object('code', 'VALIDATION_ERROR');
  end if;
  if v_pay_date is not null and v_pay_date !~ '^[0-9]{14}$' then
    return jsonb_build_object('code', 'VALIDATION_ERROR');
  end if;

  select * into v_order
  from orders
  where order_code = upper(trim(p_order_code))
  for update;

  if not found then
    return jsonb_build_object('code', 'NOT_FOUND');
  end if;
  if v_order.total * 100 <> p_vnp_amount then
    return jsonb_build_object('code', 'AMOUNT_MISMATCH');
  end if;

  if v_order.payment_status = 'paid' then
    if v_order.payment_ref = v_transaction_no then
      return jsonb_build_object('code', 'ALREADY_PAID');
    end if;
    return jsonb_build_object('code', 'PAYMENT_CONFLICT');
  end if;

  -- Case 2: sweeper already expired the order; money arrived late.
  -- Re-acquire active non-expiring reservations in deterministic variant order.
  if v_order.order_status = 'expired'
     and v_order.payment_status = 'expired'
     and v_order.payment_method = 'vnpay' then
    if exists (
      select 1 from orders
      where payment_ref = v_transaction_no and id <> v_order.id
    ) then
      return jsonb_build_object('code', 'PAYMENT_CONFLICT');
    end if;

    for v_line in
      select oi.variant_id, oi.quantity
      from order_items oi
      where oi.order_id = v_order.id and oi.variant_id is not null
      order by oi.variant_id
    loop
      perform pg_advisory_xact_lock(hashtext('variant:' || v_line.variant_id::text));
      perform 1 from inventory where variant_id = v_line.variant_id for update;
      v_avail := available_variant_stock(v_line.variant_id);
      if v_avail is null or v_avail < v_line.quantity then
        insert into order_status_events (order_id, event_type, from_status, to_status, reason)
        values (v_order.id, 'payment_status', 'expired', 'expired', 'late_vnpay_insufficient_stock');
        return jsonb_build_object('code', 'OUT_OF_STOCK', 'orderCode', v_order.order_code);
      end if;
      if v_order.fulfillment_method = 'pickup' and v_order.pickup_store_id is not null then
        perform 1 from store_inventory
        where store_id = v_order.pickup_store_id and variant_id = v_line.variant_id
        for update;
        if available_store_stock(v_order.pickup_store_id, v_line.variant_id) < v_line.quantity then
          insert into order_status_events (order_id, event_type, from_status, to_status, reason)
          values (v_order.id, 'payment_status', 'expired', 'expired', 'late_vnpay_insufficient_stock');
          return jsonb_build_object('code', 'OUT_OF_STOCK', 'orderCode', v_order.order_code);
        end if;
      end if;
    end loop;

    begin
      update orders
      set order_status = 'confirmed',
          payment_status = 'paid',
          payment_ref = v_transaction_no,
          paid_at = now(),
          gateway_pay_date = coalesce(v_pay_date, gateway_pay_date),
          transfer_expires_at = now() + interval '24 hours',
          updated_at = now()
      where id = v_order.id;
    exception when unique_violation then
      return jsonb_build_object('code', 'PAYMENT_CONFLICT');
    end;

    -- Re-create active non-expiring reservations so stock stays protected until completion.
    for v_line in
      select oi.variant_id, oi.quantity
      from order_items oi
      where oi.order_id = v_order.id and oi.variant_id is not null
      order by oi.variant_id
    loop
      insert into inventory_reservations (order_id, variant_id, quantity, expires_at)
      values (v_order.id, v_line.variant_id, v_line.quantity, null);

      if v_order.fulfillment_method = 'pickup' and v_order.pickup_store_id is not null then
        insert into store_inventory_reservations (order_id, store_id, variant_id, quantity, expires_at)
        values (v_order.id, v_order.pickup_store_id, v_line.variant_id, v_line.quantity, null);
      end if;
    end loop;

    insert into order_status_events (order_id, event_type, from_status, to_status, reason)
    values
      (v_order.id, 'order_status', 'expired', 'confirmed', 'late_vnpay_reopen'),
      (v_order.id, 'payment_status', 'expired', 'paid', 'late_vnpay_reopen');

    return jsonb_build_object(
      'code', 'REOPENED',
      'orderCode', v_order.order_code,
      'paymentStatus', 'paid',
      'paymentRef', v_transaction_no,
      'reopenedFromExpired', true
    );
  end if;

  if v_order.payment_status <> 'pending'
     or v_order.payment_method <> 'vnpay'
     or v_order.order_status <> 'awaiting_payment' then
    return jsonb_build_object('code', 'ORDER_NOT_PAYABLE');
  end if;

  if v_order.transfer_expires_at is null or v_order.transfer_expires_at <= now() then
    if exists (
      select 1 from orders
      where payment_ref = v_transaction_no and id <> v_order.id
    ) then
      return jsonb_build_object('code', 'PAYMENT_CONFLICT');
    end if;

    begin
      update orders
      set payment_status = 'paid',
          payment_ref = v_transaction_no,
          paid_at = now(),
          gateway_pay_date = coalesce(v_pay_date, gateway_pay_date),
          transfer_expires_at = now() + interval '24 hours',
          updated_at = now()
      where id = v_order.id;
    exception when unique_violation then
      return jsonb_build_object('code', 'PAYMENT_CONFLICT');
    end;

    update inventory_reservations
    set expires_at = null
    where order_id = v_order.id and released_at is null;

    update store_inventory_reservations
    set expires_at = null
    where order_id = v_order.id and released_at is null;

    insert into order_status_events (order_id, event_type, from_status, to_status, reason)
    values (v_order.id, 'payment_status', 'pending', 'paid', 'late_vnpay_accepted');

    return jsonb_build_object(
      'code', 'REOPENED',
      'orderCode', v_order.order_code,
      'paymentStatus', 'paid',
      'paymentRef', v_transaction_no,
      'reopenedFromExpired', false
    );
  end if;

  if exists (
    select 1 from orders
    where payment_ref = v_transaction_no and id <> v_order.id
  ) then
    return jsonb_build_object('code', 'PAYMENT_CONFLICT');
  end if;

  begin
    update orders
    set payment_status = 'paid',
        payment_ref = v_transaction_no,
        paid_at = now(),
        gateway_pay_date = coalesce(v_pay_date, gateway_pay_date),
        updated_at = now()
    where id = v_order.id;
  exception when unique_violation then
    return jsonb_build_object('code', 'PAYMENT_CONFLICT');
  end;

  update inventory_reservations
  set expires_at = null
  where order_id = v_order.id and released_at is null;

  update store_inventory_reservations
  set expires_at = null
  where order_id = v_order.id and released_at is null;

  insert into order_status_events (order_id, event_type, from_status, to_status)
  values (v_order.id, 'payment_status', v_order.payment_status, 'paid');

  return jsonb_build_object(
    'code', 'OK',
    'orderCode', v_order.order_code,
    'paymentStatus', 'paid',
    'paymentRef', v_transaction_no
  );
end;
$$;

revoke all on function order_mark_paid_by_gateway(text, text, bigint, text) from public, anon, authenticated;
grant execute on function order_mark_paid_by_gateway(text, text, bigint, text) to service_role;

create or replace function request_order_return(
  p_order_code text,
  p_access_token_hash text,
  p_phone text,
  p_reason_code text,
  p_customer_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order orders%rowtype;
  v_not_found constant jsonb := jsonb_build_object('code', 'ORDER_NOT_FOUND');
  v_bucket timestamptz;
  v_attempts integer;
  v_phone_digits text;
  v_return_id uuid;
begin
  if p_access_token_hash !~ '^[a-f0-9]{64}$' then
    return v_not_found;
  end if;
  if p_reason_code not in ('defective', 'wrong_item', 'not_as_described', 'changed_mind', 'other') then
    return jsonb_build_object('code', 'VALIDATION_ERROR');
  end if;
  if p_customer_note is not null and length(p_customer_note) > 1000 then
    return jsonb_build_object('code', 'VALIDATION_ERROR');
  end if;

  v_bucket := date_bin(interval '15 minutes', now(), '2000-01-01T00:00:00Z'::timestamptz);
  insert into request_rate_limits (action_name, identity_hash, bucket_started_at, attempt_count)
  values ('return_request', p_access_token_hash, v_bucket, 1)
  on conflict (action_name, identity_hash, bucket_started_at)
  do update set attempt_count = request_rate_limits.attempt_count + 1
  returning attempt_count into v_attempts;
  if v_attempts > 2 then
    return jsonb_build_object('code', 'RATE_LIMITED');
  end if;

  v_phone_digits := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if v_phone_digits = '' then
    return jsonb_build_object('code', 'VALIDATION_ERROR');
  end if;

  -- Lock order row to prevent racing with admin_update_order ('shipping' -> 'completed').
  select * into v_order
  from orders
  where order_code = upper(trim(p_order_code))
    and regexp_replace(customer_phone, '\D', '', 'g') = v_phone_digits
    and access_token_hash = p_access_token_hash
  for update;
  if not found then
    return v_not_found;
  end if;

  if exists (select 1 from order_returns where order_id = v_order.id) then
    return jsonb_build_object('code', 'RETURN_ALREADY_REQUESTED');
  end if;

  if v_order.order_status not in ('shipping', 'completed') then
    return jsonb_build_object('code', 'NOT_RETURNABLE');
  end if;

  insert into order_returns (
    order_id, requested_by_phone, reason_code, customer_note,
    previous_order_status
  )
  values (
    v_order.id, v_order.customer_phone, p_reason_code, p_customer_note,
    v_order.order_status
  )
  on conflict (order_id) do nothing
  returning id into v_return_id;
  if not found then
    return jsonb_build_object('code', 'RETURN_ALREADY_REQUESTED');
  end if;

  update orders set order_status = 'return_requested', updated_at = now()
  where id = v_order.id;

  return jsonb_build_object('code', 'OK', 'orderCode', v_order.order_code);
end;
$$;

revoke all on function request_order_return(text, text, text, text, text) from public;
grant execute on function request_order_return(text, text, text, text, text) to anon, authenticated;

create or replace function admin_decide_return(
  p_return_id uuid,
  p_approve boolean,
  p_admin_note text default null,
  p_refund_amount numeric default null,
  p_actor_label text default 'admin',
  p_restock boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_return order_returns%rowtype;
  v_order orders%rowtype;
  v_item record;
  v_inv inventory%rowtype;
  v_prev int;
  v_restore text;
  v_was_completed boolean;
begin
  select * into v_return from order_returns where id = p_return_id for update;
  if not found then
    return jsonb_build_object('code', 'NOT_FOUND', 'message', 'Không tìm thấy yêu cầu trả hàng.');
  end if;
  if v_return.status <> 'requested' then
    return jsonb_build_object('code', 'ALREADY_DECIDED', 'message', 'Yêu cầu này đã được xử lý.');
  end if;

  select * into v_order from orders where id = v_return.order_id for update;
  if not found then
    return jsonb_build_object('code', 'NOT_FOUND');
  end if;

  if p_approve then
    if p_refund_amount is not null and (p_refund_amount < 0 or p_refund_amount > v_order.total) then
      return jsonb_build_object(
        'code', 'VALIDATION_ERROR',
        'message', 'Số tiền hoàn không hợp lệ (phải từ 0 đến tổng giá trị đơn).'
      );
    end if;

    v_was_completed := (coalesce(v_return.previous_order_status, 'completed') = 'completed');

    update order_returns
    set status = 'approved',
        admin_note = p_admin_note,
        refund_amount = p_refund_amount,
        decided_at = now(),
        decided_by_label = coalesce(p_actor_label, 'admin')
    where id = v_return.id;

    update orders
    set order_status = 'returned', updated_at = now()
    where id = v_return.order_id;

    -- Always release any active reservations (e.g. returns initiated from 'shipping').
    update inventory_reservations
    set released_at = now()
    where order_id = v_return.order_id and released_at is null;

    update coupon_redemptions
    set released_at = now()
    where order_id = v_return.order_id and released_at is null;

    -- Only restock inventory.quantity when stock was actually decremented ('completed').
    -- A 'shipping' order never decremented inventory.quantity; releasing its reservation
    -- already restores available_variant_stock without inflating on-hand quantity.
    if coalesce(p_restock, true) and v_was_completed then
      for v_item in
        select oi.variant_id, oi.quantity
        from order_items oi
        where oi.order_id = v_return.order_id and oi.variant_id is not null
        order by oi.variant_id
      loop
        select * into v_inv
        from inventory
        where variant_id = v_item.variant_id
        for update;
        if found then
          v_prev := v_inv.quantity;
          update inventory
          set quantity = v_inv.quantity + v_item.quantity, updated_at = now()
          where id = v_inv.id;
          insert into inventory_adjustments (
            inventory_id, variant_id, previous_quantity, delta, new_quantity,
            reason_code, note, actor_label
          ) values (
            v_inv.id, v_item.variant_id, v_prev, v_item.quantity, v_prev + v_item.quantity,
            'returned', 'auto: order return ' || v_order.order_code, coalesce(p_actor_label, 'admin')
          );
        end if;
      end loop;
    end if;
  else
    update order_returns
    set status = 'rejected',
        admin_note = p_admin_note,
        decided_at = now(),
        decided_by_label = coalesce(p_actor_label, 'admin')
    where id = v_return.id;

    v_restore := coalesce(v_return.previous_order_status, 'completed');
    update orders
    set order_status = v_restore, updated_at = now()
    where id = v_return.order_id;
  end if;

  insert into admin_audit_logs (action, entity_type, entity_id, payload, actor_label)
  values (
    case when p_approve then 'return_approved' else 'return_rejected' end,
    'order',
    v_order.order_code,
    jsonb_build_object(
      'return_id', v_return.id,
      'refund_amount', p_refund_amount,
      'restock', case when p_approve then coalesce(p_restock, true) and v_was_completed else false end,
      'restored_status', case when p_approve then null else v_restore end,
      'admin_note', p_admin_note
    ),
    coalesce(p_actor_label, 'admin')
  );

  return jsonb_build_object('code', 'OK', 'orderCode', v_order.order_code);
end;
$$;

revoke all on function admin_decide_return(uuid, boolean, text, numeric, text, boolean) from public, anon, authenticated;
grant execute on function admin_decide_return(uuid, boolean, text, numeric, text, boolean) to service_role;

create or replace function order_track(
  p_order_code text,
  p_phone text,
  p_identity_hash text,
  p_new_access_token_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_bucket timestamptz;
  v_attempts integer;
  v_order orders%rowtype;
  v_items jsonb;
  v_not_found constant jsonb := jsonb_build_object('code', 'ORDER_NOT_FOUND');
begin
  if p_identity_hash !~ '^[a-f0-9]{64}$' or p_new_access_token_hash !~ '^[a-f0-9]{64}$' then
    return v_not_found;
  end if;

  v_bucket := date_bin(interval '15 minutes', now(), '2000-01-01T00:00:00Z'::timestamptz);
  insert into request_rate_limits (action_name, identity_hash, bucket_started_at, attempt_count)
  values ('order_track', p_identity_hash, v_bucket, 1)
  on conflict (action_name, identity_hash, bucket_started_at)
  do update set attempt_count = request_rate_limits.attempt_count + 1
  returning attempt_count into v_attempts;
  if v_attempts > 5 then return v_not_found; end if;

  select * into v_order
  from orders
  where order_code = upper(trim(p_order_code))
    and regexp_replace(customer_phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g')
  for update;
  if not found then return v_not_found; end if;

  -- Only lazily expire awaiting_payment + pending timed holds (never overwrite confirmed/packing/cancelled).
  if v_order.order_status = 'awaiting_payment'
     and v_order.payment_status = 'pending'
     and v_order.payment_method in ('bank_transfer', 'vnpay', 'bank_card', 'momo', 'zalopay', 'installment')
     and v_order.transfer_expires_at is not null
     and v_order.transfer_expires_at <= now() then
    update orders
    set payment_status = 'expired', order_status = 'expired', updated_at = now()
    where id = v_order.id
    returning * into v_order;

    update inventory_reservations set released_at = now()
    where order_id = v_order.id and released_at is null;

    update coupon_redemptions set released_at = now()
    where order_id = v_order.id and released_at is null;

    insert into order_status_events (order_id, from_status, to_status, event_type, reason, actor_label)
    values
      (v_order.id, 'awaiting_payment', 'expired', 'order_status', 'payment_timeout', 'order_track'),
      (v_order.id, 'pending', 'expired', 'payment_status', 'payment_timeout', 'order_track');
  end if;

  update orders set access_token_hash = p_new_access_token_hash where id = v_order.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'productName', product_name, 'sku', sku, 'attributes', attributes,
    'unitPrice', unit_price, 'quantity', quantity, 'lineTotal', line_total
  ) order by id), '[]'::jsonb)
  into v_items from order_items where order_id = v_order.id;

  return jsonb_build_object(
    'code', 'OK', 'orderCode', v_order.order_code,
    'paymentMethod', v_order.payment_method, 'paymentStatus', v_order.payment_status,
    'orderStatus', v_order.order_status, 'subtotal', v_order.subtotal,
    'discountTotal', v_order.discount_total, 'shippingTotal', v_order.shipping_total,
    'total', v_order.total,
    'transferExpiresAt', v_order.transfer_expires_at, 'items', v_items
  );
end;
$$;

create or replace function place_order_internal(
  p_cart_token_hash text,
  p_idempotency_key uuid,
  p_order_access_token_hash text,
  p_customer jsonb,
  p_payment_method text,
  p_coupon_code text default null,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cart carts%rowtype;
  v_existing orders%rowtype;
  v_coupon coupons%rowtype;
  v_cart_coupon_code text;
  v_order_id uuid;
  v_order_code text;
  v_subtotal numeric(12, 2) := 0;
  v_discount numeric(12, 2) := 0;
  v_shipping numeric(12, 2) := 0;
  v_total numeric(12, 2);
  v_transfer_expires_at timestamptz;
  v_available integer;
  v_coupon_code text;
  v_item record;
  v_user_id uuid;
  v_holds_stock boolean;
  v_item_count integer := 0;
  v_rate shipping_rates%rowtype;
  v_is_pickup boolean := false;
begin
  if p_cart_token_hash !~ '^[a-f0-9]{64}$'
     or p_order_access_token_hash !~ '^[a-f0-9]{64}$'
     or p_idempotency_key is null
     or p_payment_method not in (
        'cod', 'bank_transfer', 'vnpay',
        'bank_card', 'momo', 'zalopay', 'installment'
     ) then
    return jsonb_build_object('code', 'INTERNAL_ERROR');
  end if;

  perform pg_advisory_xact_lock(hashtext('place_order:' || p_idempotency_key::text));

  v_user_id := auth.uid();
  if v_user_id is null then
    v_user_id := p_user_id;
  elsif p_user_id is not null and p_user_id <> v_user_id then
    return jsonb_build_object('code', 'INTERNAL_ERROR');
  end if;

  v_holds_stock := p_payment_method in (
    'bank_transfer', 'vnpay', 'bank_card', 'momo', 'zalopay', 'installment'
  );

  select * into v_existing
  from orders
  where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('code', 'IDEMPOTENT_REPLAY', 'orderCode', v_existing.order_code);
  end if;

  select * into v_cart
  from carts
  where token_hash = p_cart_token_hash
  for update;
  if not found or v_cart.status <> 'open' then
    if found then
      select * into v_existing from orders where cart_id = v_cart.id order by created_at desc limit 1;
      if found then
        return jsonb_build_object('code', 'IDEMPOTENT_REPLAY', 'orderCode', v_existing.order_code);
      end if;
    end if;
    return jsonb_build_object('code', 'CART_EMPTY');
  end if;

  if not exists (select 1 from cart_items where cart_id = v_cart.id) then
    return jsonb_build_object('code', 'CART_EMPTY');
  end if;

  for v_item in
    select ci.variant_id
    from cart_items ci
    where ci.cart_id = v_cart.id
    order by ci.variant_id
  loop
    perform pg_advisory_xact_lock(hashtext('variant:' || v_item.variant_id::text));
    perform 1
    from inventory
    where variant_id = v_item.variant_id
    for update;
    if not found then
      return jsonb_build_object('code', 'OUT_OF_STOCK', 'available', 0);
    end if;
  end loop;

  for v_item in
    select ci.*, v.product_id, v.sku, v.attributes,
      coalesce(v.sale_price, v.regular_price) as current_price,
      p.name as product_name, p.is_published, p.is_archived, v.is_active
    from cart_items ci
    join product_variants v on v.id = ci.variant_id
    join products p on p.id = v.product_id
    where ci.cart_id = v_cart.id
    order by ci.variant_id
  loop
    if not v_item.is_active or not v_item.is_published or v_item.is_archived then
      return jsonb_build_object('code', 'PRODUCT_UNAVAILABLE');
    end if;

    v_available := available_variant_stock(v_item.variant_id);
    if v_available < v_item.quantity then
      return jsonb_build_object('code', 'OUT_OF_STOCK', 'available', v_available);
    end if;

    if v_item.price_at_add <> v_item.current_price then
      return jsonb_build_object('code', 'PRICE_CHANGED');
    end if;

    v_subtotal := v_subtotal + v_item.current_price * v_item.quantity;
    v_item_count := v_item_count + v_item.quantity;
  end loop;

  if p_coupon_code is not null and trim(p_coupon_code) <> '' then
    perform pg_advisory_xact_lock(hashtext('coupon:' || upper(trim(p_coupon_code))));
    select * into v_coupon
    from coupons
    where code = upper(trim(p_coupon_code))
    for update;
    if not found or not v_coupon.is_active then
      return jsonb_build_object('code', 'COUPON_INVALID');
    end if;
    if v_coupon.starts_at is not null and v_coupon.starts_at > now() then
      return jsonb_build_object('code', 'COUPON_INVALID');
    end if;
    if v_coupon.ends_at is not null and v_coupon.ends_at <= now() then
      return jsonb_build_object('code', 'COUPON_EXPIRED');
    end if;
    if v_coupon.usage_limit is not null and
       (select count(*) from coupon_redemptions
        where coupon_id = v_coupon.id and released_at is null) >= v_coupon.usage_limit then
      return jsonb_build_object('code', 'COUPON_EXHAUSTED');
    end if;
    if v_subtotal < v_coupon.minimum_order then
      return jsonb_build_object('code', 'COUPON_MINIMUM');
    end if;
    v_discount := least(
      case when v_coupon.discount_type = 'percentage'
        then floor(v_subtotal * v_coupon.discount_value / 100)
        else v_coupon.discount_value end,
      coalesce(v_coupon.maximum_discount, v_subtotal),
      v_subtotal
    );
    v_coupon_code := v_coupon.code;
  elsif v_cart.applied_coupon_id is not null then
    -- Same lock order as p_coupon_code branch: advisory lock BEFORE coupons FOR UPDATE.
    select code into v_cart_coupon_code from coupons where id = v_cart.applied_coupon_id;
    if v_cart_coupon_code is not null then
      perform pg_advisory_xact_lock(hashtext('coupon:' || v_cart_coupon_code));
    end if;
    select * into v_coupon from coupons where id = v_cart.applied_coupon_id for update;
    if found and v_coupon.is_active
       and (v_coupon.starts_at is null or v_coupon.starts_at <= now())
       and (v_coupon.ends_at is null or v_coupon.ends_at > now())
       and (v_coupon.usage_limit is null or
         (select count(*) from coupon_redemptions
          where coupon_id = v_coupon.id and released_at is null) < v_coupon.usage_limit)
       and v_subtotal >= v_coupon.minimum_order then
      v_discount := least(
        case when v_coupon.discount_type = 'percentage'
          then floor(v_subtotal * v_coupon.discount_value / 100)
          else v_coupon.discount_value end,
        coalesce(v_coupon.maximum_discount, v_subtotal),
        v_subtotal
      );
      v_coupon_code := v_coupon.code;
    else
      return jsonb_build_object('code', 'COUPON_INVALID');
    end if;
  end if;

  v_is_pickup := coalesce(p_customer->>'fulfillmentMethod', '') = 'pickup';
  if not v_is_pickup and v_item_count > 0 then
    select * into v_rate
    from shipping_rates
    where is_active = true
    order by created_at asc
    limit 1;
    if found then
      if v_rate.free_threshold > 0 and v_subtotal >= v_rate.free_threshold then
        v_shipping := 0;
      else
        v_shipping := v_rate.base_rate + (v_rate.per_item_rate * greatest(v_item_count - 1, 0));
      end if;
    end if;
  end if;

  v_total := v_subtotal - v_discount + v_shipping;
  if v_holds_stock then
    v_transfer_expires_at := now() + interval '24 hours';
  end if;
  v_order_code := 'TS-' || to_char(current_date, 'YYYYMMDD') || '-' ||
    lpad(nextval('commerce_order_code_seq')::text, 6, '0');

  begin
    insert into orders (
      order_code, cart_id, idempotency_key, access_token_hash,
      customer_name, customer_phone, customer_email, address_snapshot, note,
      payment_method, payment_status, order_status,
      subtotal, discount_total, shipping_total, total, coupon_snapshot,
      transfer_expires_at, user_id
    ) values (
      v_order_code, v_cart.id, p_idempotency_key, p_order_access_token_hash,
      trim(p_customer->>'customerName'), trim(p_customer->>'customerPhone'),
      nullif(trim(p_customer->>'customerEmail'), ''),
      jsonb_build_object(
        'province', trim(p_customer->>'province'),
        'district', trim(p_customer->>'district'),
        'ward', trim(p_customer->>'ward'),
        'streetAddress', trim(p_customer->>'streetAddress')
      ),
      nullif(trim(p_customer->>'note'), ''),
      p_payment_method, 'pending',
      case when v_holds_stock then 'awaiting_payment' else 'pending' end,
      v_subtotal, v_discount, v_shipping, v_total,
      case when v_coupon_code is null then null else jsonb_build_object(
        'code', v_coupon_code, 'type', v_coupon.discount_type,
        'value', v_coupon.discount_value, 'maximum', v_coupon.maximum_discount
      ) end,
      v_transfer_expires_at,
      v_user_id
    ) returning id into v_order_id;
  exception when unique_violation then
    select * into v_existing from orders where idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object('code', 'IDEMPOTENT_REPLAY', 'orderCode', v_existing.order_code);
    end if;
    return jsonb_build_object('code', 'INTERNAL_ERROR');
  end;

  for v_item in
    select ci.*, v.sku, v.attributes,
      coalesce(v.sale_price, v.regular_price) as current_price,
      p.name as product_name
    from cart_items ci
    join product_variants v on v.id = ci.variant_id
    join products p on p.id = v.product_id
    where ci.cart_id = v_cart.id
    order by ci.variant_id
  loop
    insert into order_items (
      order_id, variant_id, product_name, sku, attributes,
      unit_price, quantity, line_total
    ) values (
      v_order_id, v_item.variant_id, v_item.product_name, v_item.sku,
      coalesce(v_item.attributes, '{}'::jsonb), v_item.current_price,
      v_item.quantity, v_item.current_price * v_item.quantity
    );
    insert into inventory_reservations (order_id, variant_id, quantity, expires_at)
    values (v_order_id, v_item.variant_id, v_item.quantity, v_transfer_expires_at);
  end loop;

  if v_coupon_code is not null then
    insert into coupon_redemptions (coupon_id, order_id, expires_at)
    values (v_coupon.id, v_order_id, v_transfer_expires_at);
  end if;

  update carts set status = 'converted' where id = v_cart.id;

  return jsonb_build_object(
    'code', 'OK',
    'orderCode', v_order_code,
    'totals', jsonb_build_object(
      'subtotal', v_subtotal, 'discountTotal', v_discount,
      'shippingTotal', v_shipping, 'total', v_total
    ),
    'paymentMethod', p_payment_method,
    'orderStatus', case when v_holds_stock then 'awaiting_payment' else 'pending' end,
    'transferExpiresAt', v_transfer_expires_at
  );
exception when others then
  -- Outer exception rolls back the subtransaction (including uncommitted v_order_id),
  -- so any existing row found now belongs to a committed concurrent winner.
  begin
    select * into v_existing from orders where idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object('code', 'IDEMPOTENT_REPLAY', 'orderCode', v_existing.order_code);
    end if;
  exception when others then
    null;
  end;
  return jsonb_build_object('code', 'INTERNAL_ERROR');
end;
$$;

revoke all on function place_order_internal(text, uuid, text, jsonb, text, text, uuid) from public, anon, authenticated;
