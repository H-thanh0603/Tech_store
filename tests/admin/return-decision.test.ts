import { beforeEach, describe, expect, it, vi } from 'vitest'

const { eq, read, rpc, revalidatePath } = vi.hoisted(() => ({
  eq: vi.fn(),
  read: vi.fn(),
  rpc: vi.fn(),
  revalidatePath: vi.fn(),
}))

vi.mock('next/cache', () => ({ revalidatePath }))
vi.mock('@/lib/admin/auth', () => ({ requireAdminPermission: async () => ({ actorLabel: 'operator' }) }))
vi.mock('@/lib/admin/supabase', () => ({
  getSupabaseAdminClient: () => ({
    from: () => ({ select: () => ({ eq }) }),
    rpc,
  }),
}))

import { decideReturn } from '@/lib/admin/order-actions'

const returnId = 'd42dc387-758d-4743-b828-8411c1116ea8'

function decision(refundAmount: string) {
  const form = new FormData()
  form.set('returnId', returnId)
  form.set('decision', 'approve')
  form.set('orderCode', 'TS-IGNORED')
  form.set('refundAmount', refundAmount)
  form.set('adminNote', 'Mã hoàn tiền: VNP-123')
  return form
}

describe('admin return decisions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    eq.mockReturnValue({ returns: () => ({ maybeSingle: read }) })
    read.mockResolvedValue({ data: { orders: { total: 250000 } }, error: null })
    rpc.mockResolvedValue({ data: { code: 'OK', orderCode: 'TS-ACTUAL' }, error: null })
  })

  it('records an existing refund against the return’s order and respects unchecked restocking', async () => {
    expect(await decideReturn({ ok: true }, decision('120001'))).toMatchObject({ ok: true })
    expect(eq).toHaveBeenCalledWith('id', returnId)
    expect(rpc).toHaveBeenCalledExactlyOnceWith('admin_decide_return', {
      p_return_id: returnId,
      p_approve: true,
      p_admin_note: 'Mã hoàn tiền: VNP-123',
      p_refund_amount: 120001,
      p_actor_label: 'operator',
      p_restock: false,
    })
    expect(revalidatePath).toHaveBeenCalledWith('/admin/orders/TS-ACTUAL')
    expect(revalidatePath).not.toHaveBeenCalledWith('/admin/orders/TS-IGNORED')
  })

  it('rejects a refund amount exceeding the stored order total', async () => {
    expect(await decideReturn({ ok: true }, decision('250001'))).toMatchObject({ ok: false })
    expect(rpc).not.toHaveBeenCalled()
  })
})
