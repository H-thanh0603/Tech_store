import { createHmac, randomUUID } from 'node:crypto'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

vi.mock('@/lib/admin/auth', () => ({
  requireAdminSession: vi.fn(async () => ({
    userId: '00000000-0000-4000-8000-000000000099',
    role: 'admin',
    displayName: 'Integration Admin',
    email: 'integration@techstore.local',
    actorLabel: 'integration-test',
  })),
}))

import { GET as vnpayIpnGET } from '@/app/api/vnpay/ipn/route'
import { getSupabaseAdminClient } from '@/lib/admin/supabase'
import { importProductsCsv } from '@/lib/admin/products/csv-import'
import { createOpaqueToken, hashToken } from '@/lib/commerce/tokens'
import { getSupabaseServerClient } from '@/lib/supabase/server'

const hasLocalSupabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY,
)

function signVnpayParams(params: Record<string, string>, secret: string): string {
  const query = new URLSearchParams(Object.entries(params))
  query.sort()
  const hash = createHmac('sha512', secret).update(query.toString()).digest('hex')
  return `${query.toString()}&vnp_SecureHash=${hash}`
}

describe.skipIf(!hasLocalSupabase)('real-Supabase commerce, VNPay IPN & CSV integration', () => {
  const productId = randomUUID()
  const variantId = randomUUID()
  const slug = `integ-laptop-${productId.slice(0, 8)}`
  const sku = `INTEG-${productId.slice(0, 8).toUpperCase()}`
  const csvSlug = `integ-csv-${productId.slice(0, 8)}`
  const csvSku = `CSV-${productId.slice(0, 8).toUpperCase()}`
  const vnpSecret = 'integration-vnpay-hmac-secret-0123456789'
  const vnpTmnCode = 'INTEG01'
  let categoryId = ''
  let categorySlug = ''
  let brandSlug = ''
  const createdOrderCodes: string[] = []

  beforeAll(async () => {
    process.env.VNPAY_TMN_CODE = vnpTmnCode
    process.env.VNPAY_SECRET = vnpSecret
    process.env.VNP_URL = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'

    const admin = getSupabaseAdminClient()
    const [{ data: cat }, { data: brand }] = await Promise.all([
      admin.from('categories').select('id, slug').eq('is_active', true).limit(1).single(),
      admin.from('brands').select('id, slug').eq('is_active', true).limit(1).single(),
    ])
    if (!cat || !brand) throw new Error('Seeded categories/brands required for integration tests')
    categoryId = cat.id
    categorySlug = cat.slug
    brandSlug = brand.slug

    const { error: prodErr } = await admin.from('products').insert({
      id: productId,
      category_id: categoryId,
      name: 'Integration Test Laptop',
      slug,
      description: 'integration fixture',
      is_published: false,
      is_archived: false,
    })
    if (prodErr) throw prodErr

    const { error: varErr } = await admin.from('product_variants').insert({
      id: variantId,
      product_id: productId,
      sku,
      attributes: { ram: '16GB' },
      regular_price: 10_000_000,
      is_active: true,
    })
    if (varErr) throw varErr

    const { error: invErr } = await admin
      .from('inventory')
      .upsert({ variant_id: variantId, quantity: 5, reserved_quantity: 0 }, { onConflict: 'variant_id' })
    if (invErr) throw invErr

    const { error: pubErr } = await admin.from('products').update({ is_published: true }).eq('id', productId)
    if (pubErr) throw pubErr
  })

  afterAll(async () => {
    const admin = getSupabaseAdminClient()
    for (const code of createdOrderCodes) {
      const { data: order } = await admin.from('orders').select('id').eq('order_code', code).maybeSingle()
      if (order) {
        await admin.from('order_returns').delete().eq('order_id', order.id)
        await admin.from('order_status_events').delete().eq('order_id', order.id)
        await admin.from('inventory_reservations').delete().eq('order_id', order.id)
        await admin.from('order_items').delete().eq('order_id', order.id)
        await admin.from('orders').delete().eq('id', order.id)
      }
    }
    await admin.from('inventory_adjustments').delete().eq('variant_id', variantId)
    await admin.from('inventory').delete().eq('variant_id', variantId)
    await admin.from('product_variants').delete().eq('id', variantId)
    await admin.from('products').delete().eq('id', productId)

    const { data: csvProd } = await admin.from('products').select('id').eq('slug', csvSlug).maybeSingle()
    if (csvProd) {
      const { data: csvVars } = await admin.from('product_variants').select('id').eq('product_id', csvProd.id)
      for (const v of csvVars ?? []) {
        await admin.from('inventory').delete().eq('variant_id', v.id)
        await admin.from('product_variants').delete().eq('id', v.id)
      }
      await admin.from('products').delete().eq('id', csvProd.id)
    }
  })

  it('runs checkout -> real signed VNPay IPN -> complete -> return restock against Postgres', async () => {
    const anon = getSupabaseServerClient()
    const admin = getSupabaseAdminClient()
    const cartHash = await hashToken(createOpaqueToken())
    const accessHash = await hashToken(createOpaqueToken())
    const idempotencyKey = randomUUID()

    const addRes = await anon.rpc('cart_add_item', {
      p_cart_token_hash: cartHash,
      p_variant_id: variantId,
      p_quantity: 2,
    })
    expect((addRes.data as { code?: string } | null)?.code).toBe('OK')

    const placeRes = await anon.rpc('place_order', {
      p_cart_token_hash: cartHash,
      p_idempotency_key: idempotencyKey,
      p_order_access_token_hash: accessHash,
      p_customer: {
        customerName: 'Nguyen Van Test',
        customerPhone: '0909123456',
        customerEmail: 'test@example.com',
        province: 'TP.HCM',
        district: 'Quan 1',
        ward: 'Ben Nghe',
        streetAddress: '123 Le Loi',
        fulfillmentMethod: 'delivery',
      },
      p_payment_method: 'vnpay',
    })
    const placed = placeRes.data as { code?: string; orderCode?: string; totals?: { total?: number } } | null
    expect(placed?.code).toBe('OK')
    const orderCode = placed?.orderCode ?? ''
    expect(orderCode).toMatch(/^TS-/)
    createdOrderCodes.push(orderCode)
    const totalVnd = Number(placed?.totals?.total ?? 0)
    expect(totalVnd).toBeGreaterThanOrEqual(20_000_000)

    const baseParams = {
      vnp_TmnCode: vnpTmnCode,
      vnp_TxnRef: orderCode,
      vnp_ResponseCode: '00',
      vnp_TransactionStatus: '00',
      vnp_TransactionNo: `VNP-INTEG-${productId.slice(0, 8)}`,
      vnp_Amount: String(Math.round(totalVnd * 100)),
      vnp_PayDate: '20261208120000',
    }

    // 1) Tampered HMAC must be rejected with RspCode 97
    const tamperedReq = new Request(
      `http://127.0.0.1:3000/api/vnpay/ipn?${signVnpayParams(baseParams, 'wrong-secret')}`,
    )
    const tamperedBody = (await (await vnpayIpnGET(tamperedReq)).json()) as { RspCode: string }
    expect(tamperedBody.RspCode).toBe('97')

    // 2) Wrong amount with valid signature must be rejected with RspCode 04
    const badAmountReq = new Request(
      `http://127.0.0.1:3000/api/vnpay/ipn?${signVnpayParams({ ...baseParams, vnp_Amount: '100' }, vnpSecret)}`,
    )
    const badAmountBody = (await (await vnpayIpnGET(badAmountReq)).json()) as { RspCode: string }
    expect(badAmountBody.RspCode).toBe('04')

    // 3) Real signed IPN settles the order and clears reservation expires_at
    const okReq = new Request(
      `http://127.0.0.1:3000/api/vnpay/ipn?${signVnpayParams(baseParams, vnpSecret)}`,
    )
    const okBody = (await (await vnpayIpnGET(okReq)).json()) as { RspCode: string }
    expect(okBody.RspCode).toBe('00')

    // 4) Exact replay stays idempotent (RspCode 00)
    const replayBody = (await (await vnpayIpnGET(okReq)).json()) as { RspCode: string }
    expect(replayBody.RspCode).toBe('00')

    const { data: orderRow } = await admin
      .from('orders')
      .select('id, payment_status')
      .eq('order_code', orderCode)
      .single()
    expect(orderRow?.payment_status).toBe('paid')

    const { data: resRow } = await admin
      .from('inventory_reservations')
      .select('expires_at, released_at')
      .eq('order_id', orderRow!.id)
      .single()
    expect(resRow?.expires_at).toBeNull()
    expect(resRow?.released_at).toBeNull()

    // 5) Fulfill order -> stock decrements 5 -> 3 -> return restocks 3 -> 5
    for (const nextStatus of ['confirmed', 'packing', 'shipping', 'completed'] as const) {
      const upd = await admin.rpc('admin_update_order', {
        p_order_code: orderCode,
        p_order_status: nextStatus,
        p_actor_label: 'integration-test',
      })
      expect((upd.data as { code?: string } | null)?.code).toBe('OK')
    }

    const { data: invAfterComplete } = await admin
      .from('inventory')
      .select('quantity')
      .eq('variant_id', variantId)
      .single()
    expect(invAfterComplete?.quantity).toBe(3)

    const retReq = await anon.rpc('request_order_return', {
      p_order_code: orderCode,
      p_access_token_hash: accessHash,
      p_phone: '0909123456',
      p_reason_code: 'defective',
    })
    expect((retReq.data as { code?: string } | null)?.code).toBe('OK')

    const { data: returnRow } = await admin
      .from('order_returns')
      .select('id')
      .eq('order_id', orderRow!.id)
      .single()
    const decide = await admin.rpc('admin_decide_return', {
      p_return_id: returnRow!.id,
      p_approve: true,
      p_refund_amount: totalVnd,
      p_actor_label: 'integration-test',
      p_restock: true,
    })
    expect((decide.data as { code?: string } | null)?.code).toBe('OK')

    const { data: invAfterReturn } = await admin
      .from('inventory')
      .select('quantity')
      .eq('variant_id', variantId)
      .single()
    expect(invAfterReturn?.quantity).toBe(5)
  })

  it('imports valid CSV rows and reports exact original CSV line numbers on rejection', async () => {
    const csv = [
      'slug,name,category_slug,brand_slug,variant_sku,variant_regular_price,variant_sale_price,variant_stock,is_published,description',
      // row 2: invalid Zod (empty name)
      `bad-row-${productId.slice(0, 6)},,${categorySlug},${brandSlug},BAD-1,1000000,,2,true,bad`,
      // row 3: valid Zod, unknown category_slug -> MUST report row 3 (not row 2!)
      `unknown-cat-${productId.slice(0, 6)},Missing Cat,no-such-category,${brandSlug},MISS-1,1000000,,2,true,miss`,
      // row 4: valid product + publish-after-variant
      `${csvSlug},CSV Valid Laptop,${categorySlug},${brandSlug},${csvSku},15000000,14000000,4,true,csv integration`,
    ].join('\n')

    const summary = await importProductsCsv(csv)
    expect(summary.total).toBe(3)
    expect(summary.inserted).toBe(1)
    expect(summary.variantsUpserted).toBe(1)
    expect(summary.rejected.map((r) => r.row).sort((a, b) => a - b)).toEqual([2, 3])
    expect(summary.rejected.find((r) => r.row === 3)?.reason).toContain('no-such-category')

    const { data: inserted } = await getSupabaseAdminClient()
      .from('products')
      .select('is_published')
      .eq('slug', csvSlug)
      .single()
    expect(inserted?.is_published).toBe(true)
  })
})
