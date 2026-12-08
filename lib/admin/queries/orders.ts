import { getSupabaseAdminClient } from '@/lib/admin/supabase'
import type {
  AdminOrderDetail,
  AdminOrderListItem,
  AdminOrderListResult,
  OrderStatusEvent,
} from '@/lib/admin/types'
import {
  isOrderStatus,
  isPaymentStatus,
  type OrderFulfillment,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from '@/lib/commerce/types'
import { asRecord, num } from './shared'

export async function listAdminOrders(filter?: {
  status?: OrderStatus | 'all'
  q?: string
  paymentStatus?: PaymentStatus | 'all'
  paymentMethod?: PaymentMethod | 'all'
  dateFrom?: string
  dateTo?: string
  sort?: 'attention' | 'created_at' | 'total' | 'updated_at'
  dir?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}): Promise<AdminOrderListResult> {
  const { data, error } = await getSupabaseAdminClient().rpc('admin_list_orders', {
    p_search: filter?.q || undefined,
    p_order_status: filter?.status ?? 'all',
    p_payment_status: filter?.paymentStatus ?? 'all',
    p_payment_method: filter?.paymentMethod ?? 'all',
    p_date_from: filter?.dateFrom || undefined,
    p_date_to: filter?.dateTo || undefined,
    p_sort: filter?.sort ?? 'created_at',
    p_sort_dir: filter?.dir ?? 'desc',
    p_page: filter?.page ?? 1,
    p_page_size: filter?.pageSize ?? 20,
  })
  if (error) throw error

  const root = asRecord(data)
  const rows = (Array.isArray(root.rows) ? root.rows : []).map((item) => {
    const row = asRecord(item)
    return {
      orderCode: String(row.orderCode),
      customerName: String(row.customerName),
      customerPhone: String(row.customerPhone),
      paymentMethod: row.paymentMethod as PaymentMethod,
      paymentStatus: row.paymentStatus as PaymentStatus,
      orderStatus: row.orderStatus as OrderStatus,
      total: num(row.total),
      createdAt: String(row.createdAt),
      updatedAt: row.updatedAt == null ? undefined : String(row.updatedAt),
    } satisfies AdminOrderListItem
  })

  return {
    total: num(root.total),
    page: num(root.page) || 1,
    pageSize: num(root.pageSize) || 20,
    pageCount: Math.max(1, num(root.pageCount) || 1),
    rows,
  }
}

export async function getAdminOrder(orderCode: string): Promise<AdminOrderDetail | null> {
  const db = getSupabaseAdminClient()
  const { data, error } = await db
    .from('orders')
    .select(
      `
      id, order_code, customer_name, customer_phone, customer_email,
      address_snapshot, note, payment_method, payment_status, order_status,
      fulfillment_method, pickup_store_id,
      subtotal, discount_total, shipping_total, total, transfer_expires_at,
      coupon_snapshot, created_at, updated_at,
      order_items ( product_name, sku, attributes, unit_price, quantity, line_total )
    `,
    )
    .eq('order_code', orderCode.toUpperCase())
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  const address = asRecord(data.address_snapshot)
  const coupon = asRecord(data.coupon_snapshot)
  const items = ((data.order_items as Array<Record<string, unknown>> | null) ?? []).map((item) => {
    const attrs = asRecord(item.attributes)
    const attributes: Record<string, string> = {}
    for (const [k, val] of Object.entries(attrs)) attributes[k] = String(val)
    return {
      productName: String(item.product_name),
      sku: String(item.sku),
      attributes,
      unitPrice: num(item.unit_price),
      quantity: num(item.quantity),
      lineTotal: num(item.line_total),
    }
  })

  const orderId = String(data.id)
  const [eventsRes, notesRes, auditRes, storeRes] = await Promise.all([
    db
      .from('order_status_events')
      .select('id, from_status, to_status, event_type, reason, actor_label, created_at')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true }),
    db
      .from('order_internal_notes')
      .select('id, body, actor_label, created_at')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false }),
    // Audit-only actions (invoice, refund, return decision, customer cancel)
    // have no status_events row — pull them so the timeline shows everything.
    db
      .from('admin_audit_logs')
      .select('id, action, payload, actor_label, created_at')
      .eq('entity_type', 'order')
      .eq('entity_id', data.order_code)
      .order('created_at', { ascending: true }),
    data.pickup_store_id
      ? db
          .from('stores')
          .select('id, name, phone, province, district, street_address, opening_hours')
          .eq('id', data.pickup_store_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])

  if (storeRes.error) throw storeRes.error
  const store = storeRes.data

  const statusEvents: OrderStatusEvent[] = (eventsRes.data ?? []).flatMap((row): OrderStatusEvent[] => {
    const base = {
      id: String(row.id),
      reason: row.reason == null ? null : String(row.reason),
      actorLabel: String(row.actor_label),
      createdAt: String(row.created_at),
    }
    if (row.event_type === 'payment_status') {
      if (!isPaymentStatus(row.to_status)) return []
      return [
        {
          ...base,
          eventType: 'payment_status',
          fromStatus: isPaymentStatus(row.from_status) ? row.from_status : null,
          toStatus: row.to_status,
        },
      ]
    }
    if (!isOrderStatus(row.to_status)) return []
    return [
      {
        ...base,
        eventType: 'order_status',
        fromStatus: isOrderStatus(row.from_status) ? row.from_status : null,
        toStatus: row.to_status,
      },
    ]
  })

  const internalNotes = (notesRes.data ?? []).map((row) => ({
    id: String(row.id),
    body: String(row.body),
    actorLabel: String(row.actor_label),
    createdAt: String(row.created_at),
  }))

  // Audit-only entries: skip actions already covered by status_events
  // (mark_paid, status_change, cancel_order) and the noteId pointer row.
  const AUDIT_COVERED = new Set([
    'mark_paid',
    'status_change',
    'cancel_order',
    'internal_note',
  ])
  const AUDIT_LABEL: Record<string, string> = {
    issue_invoice: 'Xuất hóa đơn',
    return_approve: 'Duyệt trả hàng',
    return_reject: 'Từ chối trả hàng',
    customer_cancel: 'Khách tự hủy đơn',
    refund: 'Hoàn tiền',
    order_note: 'Ghi chú đơn',
  }
  const auditEntries = ((auditRes.data ?? []) as Array<Record<string, unknown>>)
    .filter((row) => !AUDIT_COVERED.has(String(row.action)))
    .map((row) => {
      const payload =
        row.payload && typeof row.payload === 'object'
          ? (row.payload as Record<string, unknown>)
          : {}
      const detail = [
        payload.invoiceNumber,
        payload.amount,
        payload.reason,
      ].filter((v) => v != null && v !== '')
      return {
        id: `audit-${String(row.id)}`,
        label:
          AUDIT_LABEL[String(row.action)] ?? String(row.action),
        detail: detail.map(String).join(' · ') || null,
        actorLabel: String(row.actor_label),
        createdAt: String(row.created_at),
      }
    })

  const fulfillment: OrderFulfillment =
    data.fulfillment_method === 'pickup' && store
      ? {
          fulfillmentMethod: 'pickup',
          pickupStore: {
            id: String(store.id),
            name: String(store.name),
            phone: store.phone == null ? null : String(store.phone),
            province: String(store.province),
            district: String(store.district),
            address: String(store.street_address),
            openingHours: String(store.opening_hours),
          },
        }
      : {
          fulfillmentMethod: 'delivery',
          pickupStore: null,
        }

  return {
    orderCode: String(data.order_code),
    customerName: String(data.customer_name),
    customerPhone: String(data.customer_phone),
    customerEmail: data.customer_email == null ? null : String(data.customer_email),
    paymentMethod: data.payment_method as PaymentMethod,
    paymentStatus: data.payment_status as PaymentStatus,
    orderStatus: data.order_status as OrderStatus,
    ...fulfillment,
    total: num(data.total),
    createdAt: String(data.created_at),
    updatedAt: data.updated_at == null ? undefined : String(data.updated_at),
    address: {
      province: String(address.province ?? ''),
      district: String(address.district ?? ''),
      ward: String(address.ward ?? ''),
      streetAddress: String(address.streetAddress ?? ''),
    },
    note: data.note == null ? null : String(data.note),
    subtotal: num(data.subtotal),
    discountTotal: num(data.discount_total),
    shippingTotal: num(data.shipping_total),
    transferExpiresAt:
      data.transfer_expires_at == null ? null : String(data.transfer_expires_at),
    couponCode: coupon.code ? String(coupon.code) : null,
    items,
    statusEvents,
    internalNotes,
    auditEntries,
  }
}
