'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireAdminPermission, type AdminSession } from '@/lib/admin/auth'
import { adminUserMessage } from '@/lib/admin/errors'
import { canMarkPaymentPaid, canTransitionOrderStatus } from '@/lib/admin/status-rules'
import { getSupabaseAdminClient } from '@/lib/admin/supabase'
import type { AdminActionState } from '@/lib/admin/types'
import { invoiceIssueSchema, orderNoteSchema, orderPaymentSchema, orderStatusSchema } from '@/lib/admin/validation'
import type { OrderStatus, PaymentStatus } from '@/lib/commerce/types'

function fail(
  code: string,
  fieldErrors?: Record<string, string[] | undefined>,
): AdminActionState {
  return { ok: false, code, message: adminUserMessage(code), fieldErrors }
}

async function assertAdmin(
  permission:
    | 'orders.update'
    | 'orders.mark_paid'
    | 'orders.note'
    | 'orders.return'
    | 'orders.invoice',
): Promise<AdminSession | AdminActionState> {
  try {
    return await requireAdminPermission(permission)
  } catch (error) {
    return fail(error instanceof Error && error.message === 'FORBIDDEN' ? 'FORBIDDEN' : 'UNAUTHORIZED')
  }
}

function revalidateOrders(orderCode?: string) {
  revalidatePath('/admin')
  revalidatePath('/admin/orders')
  revalidatePath('/admin/customers')
  if (orderCode) revalidatePath(`/admin/orders/${orderCode}`)
}

export async function updateOrderStatus(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await assertAdmin('orders.update')
  if (!('actorLabel' in admin)) return admin

  const parsed = orderStatusSchema.safeParse({
    orderCode: formData.get('orderCode'),
    orderStatus: formData.get('orderStatus'),
    reason: formData.get('reason') ?? '',
  })
  if (!parsed.success) {
    return fail('VALIDATION_ERROR', parsed.error.flatten().fieldErrors)
  }

  const db = getSupabaseAdminClient()
  const { data: order, error: readError } = await db
    .from('orders')
    .select('order_code, order_status, payment_status')
    .eq('order_code', parsed.data.orderCode.toUpperCase())
    .maybeSingle()

  if (readError) return fail('INTERNAL_ERROR')
  if (!order) return fail('NOT_FOUND')

  const from = order.order_status as OrderStatus
  const to = parsed.data.orderStatus
  if (!canTransitionOrderStatus(from, to)) return fail('INVALID_TRANSITION')

  const { data, error } = await db.rpc('admin_update_order', {
    p_order_code: order.order_code,
    p_order_status: to,
    p_payment_status: undefined,
    p_reason: parsed.data.reason || undefined,
    p_actor_label: admin.actorLabel,
  })

  if (error) return fail('INTERNAL_ERROR')
  const code = (data as { code?: string } | null)?.code
  if (code !== 'OK') return fail(code ?? 'INTERNAL_ERROR')

  revalidateOrders(order.order_code)
  return { ok: true, message: `Đã chuyển đơn sang ${to}.` }
}

export async function markOrderPaid(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await assertAdmin('orders.mark_paid')
  if (!('actorLabel' in admin)) return admin

  const parsed = orderPaymentSchema.safeParse({
    orderCode: formData.get('orderCode'),
    paymentStatus: 'paid',
    alsoConfirmOrder:
      formData.get('alsoConfirmOrder') === 'on' || formData.get('alsoConfirmOrder') === 'true',
  })
  if (!parsed.success) return fail('VALIDATION_ERROR')

  const db = getSupabaseAdminClient()
  const { data: order, error: readError } = await db
    .from('orders')
    .select('order_code, order_status, payment_status')
    .eq('order_code', parsed.data.orderCode.toUpperCase())
    .maybeSingle()

  if (readError) return fail('INTERNAL_ERROR')
  if (!order) return fail('NOT_FOUND')

  if (!canMarkPaymentPaid(order.payment_status as PaymentStatus)) {
    return fail('INVALID_PAYMENT')
  }

  let nextOrderStatus: OrderStatus | null = null
  if (
    parsed.data.alsoConfirmOrder &&
    canTransitionOrderStatus(order.order_status as OrderStatus, 'confirmed')
  ) {
    nextOrderStatus = 'confirmed'
  }

  const { data, error } = await db.rpc('admin_update_order', {
    p_order_code: order.order_code,
    p_order_status: nextOrderStatus ?? undefined,
    p_payment_status: 'paid' satisfies PaymentStatus,
    p_reason: undefined,
    p_actor_label: admin.actorLabel,
  })

  if (error) return fail('INTERNAL_ERROR')
  const code = (data as { code?: string } | null)?.code
  if (code !== 'OK') return fail(code ?? 'INTERNAL_ERROR')

  revalidateOrders(order.order_code)
  return { ok: true, message: 'Đã xác nhận thanh toán.' }
}

export async function addOrderInternalNote(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await assertAdmin('orders.note')
  if (!('actorLabel' in admin)) return admin

  const parsed = orderNoteSchema.safeParse({
    orderCode: formData.get('orderCode'),
    body: formData.get('body'),
  })
  if (!parsed.success) return fail('VALIDATION_ERROR', parsed.error.flatten().fieldErrors)

  const { data, error } = await getSupabaseAdminClient().rpc('admin_add_order_note', {
    p_order_code: parsed.data.orderCode,
    p_body: parsed.data.body,
    p_actor_label: admin.actorLabel,
  })
  if (error) return fail('INTERNAL_ERROR')
  const code = (data as { code?: string } | null)?.code
  if (code !== 'OK') return fail(code ?? 'INTERNAL_ERROR')

  revalidateOrders(parsed.data.orderCode.toUpperCase())
  return { ok: true, message: 'Đã thêm ghi chú nội bộ.' }
}

export async function decideReturn(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await assertAdmin('orders.return')
  if (!('actorLabel' in admin)) return admin

  const returnId = z.uuid().safeParse(formData.get('returnId'))
  const decision = String(formData.get('decision') ?? '')
  const adminNote = String(formData.get('adminNote') ?? '').trim()
  const refundRaw = String(formData.get('refundAmount') ?? '').trim()
  const restock = formData.get('restock') === 'true'

  if (!returnId.success) {
    return fail('VALIDATION_ERROR', { returnId: ['Mã yêu cầu trả hàng không hợp lệ.'] })
  }
  if (!['approve', 'reject'].includes(decision)) {
    return fail('VALIDATION_ERROR', { decision: ['Quyết định không hợp lệ.'] })
  }
  if (adminNote.length > 1000) {
    return fail('VALIDATION_ERROR', { adminNote: ['Ghi chú tối đa 1.000 ký tự.'] })
  }
  const db = getSupabaseAdminClient()
  let refundAmount: number | null = null
  if (decision === 'approve' && refundRaw !== '') {
    refundAmount = Number(refundRaw)
    if (!/^\d+$/.test(refundRaw) || !Number.isSafeInteger(refundAmount)) {
      return fail('VALIDATION_ERROR', { refundAmount: ['Nhập số tiền nguyên không âm bằng đồng.'] })
    }
    const { data: target, error } = await db
      .from('order_returns')
      .select('orders!inner(total)')
      .eq('id', returnId.data)
      .returns<{ orders: { total: number } }[]>()
      .maybeSingle()
    if (error) return fail('INTERNAL_ERROR')
    if (!target) return fail('NOT_FOUND')
    if (refundAmount > Number(target.orders.total)) {
      return fail('VALIDATION_ERROR', { refundAmount: ['Số tiền hoàn vượt quá tổng đơn hàng.'] })
    }
  }

  const { data, error } = await db.rpc('admin_decide_return', {
    p_return_id: returnId.data,
    p_approve: decision === 'approve',
    p_admin_note: adminNote || undefined,
    p_refund_amount: refundAmount ?? undefined,
    p_actor_label: admin.actorLabel,
    p_restock: restock,
  })
  if (error) return fail('INTERNAL_ERROR')
  const result = data as { code?: string; orderCode?: string } | null
  if (result?.code !== 'OK') return fail(result?.code ?? 'INTERNAL_ERROR')

  revalidateOrders(result.orderCode)
  revalidatePath('/admin/orders/returns')
  revalidatePath('/admin/inventory')
  return {
    ok: true,
    message: decision === 'approve' ? 'Đã duyệt trả hàng.' : 'Đã từ chối yêu cầu trả hàng.',
  }
}

export async function issueInvoice(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await assertAdmin('orders.invoice')
  if (!('actorLabel' in admin)) return admin

  const parsed = invoiceIssueSchema.safeParse({
    orderCode: formData.get('orderCode'),
    taxCode: formData.get('taxCode') ?? '',
    companyName: formData.get('companyName') ?? '',
  })
  if (!parsed.success) {
    return fail('VALIDATION_ERROR', parsed.error.flatten().fieldErrors)
  }

  const db = getSupabaseAdminClient()
  const { data: order, error: readError } = await db
    .from('orders')
    .select('id, order_code')
    .eq('order_code', parsed.data.orderCode.toUpperCase())
    .maybeSingle()
  if (readError || !order) return fail('NOT_FOUND')

  const { data, error } = await db.rpc('issue_invoice', {
    p_order_id: order.id,
    p_tax_code: parsed.data.taxCode || undefined,
    p_company_name: parsed.data.companyName || undefined,
    p_actor_label: admin.actorLabel,
  })
  if (error) return fail('INTERNAL_ERROR')
  const result = data as { code?: string; invoiceNumber?: string } | null
  if (result?.code === 'ALREADY_ISSUED') {
    return { ok: true, message: `Đơn đã có hóa đơn ${result.invoiceNumber ?? ''}.` }
  }
  if (result?.code !== 'OK') return fail(result?.code ?? 'INTERNAL_ERROR')

  revalidateOrders(order.order_code)
  return { ok: true, message: `Đã xuất hóa đơn ${result.invoiceNumber}.` }
}
