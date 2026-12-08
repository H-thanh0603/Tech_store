import { beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/api/v1/assistant/merchant/approve/route'

vi.mock('@/lib/admin/auth', () => ({
  requireAdminSession: vi.fn(async (module?: string) => {
    if (module === 'products') return { role: 'admin', userId: 'u1' }
    throw new Error('FORBIDDEN')
  }),
}))

const signed = {
  change: {
    id: 'chg-1',
    kind: 'publish',
    summary: 'Xuất bản 1 sản phẩm',
    note: null,
    action: { kind: 'publish', target: 'publish', productIds: ['p1'] },
    items: [{ productId: 'p1', name: 'Laptop A', before: 'Bản nháp', after: 'Đã xuất bản' }],
    createdAt: new Date().toISOString(),
  },
  signature: 'a'.repeat(64),
}

const claimStagedMock = vi.hoisted(() => vi.fn(async () => true))
const releaseStagedMock = vi.hoisted(() => vi.fn(async () => {}))
const markDecidedMock = vi.hoisted(() => vi.fn(async () => true))
const applySignedMock = vi.hoisted(() =>
  vi.fn(async () => ({ ok: true, message: 'Đã xuất bản 1 sản phẩm.' })),
)

vi.mock('@/lib/assistant/merchant/ledger', () => ({
  recordStaged: vi.fn(async () => {}),
  listPendingStaged: vi.fn(async () => []),
  getStagedById: vi.fn(async (id: string) => (id === 'chg-1' ? signed : null)),
  getStagedDecisionMeta: decisionMetaMock,
  claimStagedForApply: claimStagedMock,
  releaseStagedClaim: releaseStagedMock,
  markStagedDecided: markDecidedMock,
}))

const decisionMetaMock = vi.hoisted(() =>
  vi.fn(async (id: string) =>
    id === 'chg-1'
      ? { status: 'staged', createdBy: 'u2', expiresAt: new Date(Date.now() + 3600_000).toISOString() }
      : null,
  ),
)

vi.mock('@/lib/assistant/merchant/stage', () => ({
  applySignedChange: applySignedMock,
}))

function post(body: unknown) {
  return POST(
    new Request('http://localhost/api/v1/assistant/merchant/approve', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
}

describe('merchant approve endpoint', () => {
  beforeEach(() => {
    claimStagedMock.mockReset().mockResolvedValue(true)
    releaseStagedMock.mockReset().mockResolvedValue(undefined)
    markDecidedMock.mockReset().mockResolvedValue(true)
    applySignedMock.mockReset().mockResolvedValue({ ok: true, message: 'Đã xuất bản 1 sản phẩm.' })
  })

  it('applies a staged change by id', async () => {
    const res = await post({ changeId: 'chg-1', decision: 'apply' })
    expect(res.status).toBe(200)
    const data = (await res.json()) as { ok: boolean }
    expect(data.ok).toBe(true)
  })

  it('discards without executing', async () => {
    const res = await post({ changeId: 'chg-1', decision: 'discard' })
    expect(res.status).toBe(200)
    const data = (await res.json()) as { ok: boolean; message: string }
    expect(data.ok).toBe(true)
    expect(data.message).toMatch(/bỏ/)
  })

  it('404s unknown change ids', async () => {
    const res = await post({ changeId: 'chg-nope', decision: 'apply' })
    expect(res.status).toBe(404)
  })

  it('rejects malformed bodies', async () => {
    const res = await post({ changeId: 'chg-1' })
    expect(res.status).toBe(400)
  })

  it('blocks self-approval (separation of duties)', async () => {
    decisionMetaMock.mockResolvedValueOnce({
      status: 'staged',
      createdBy: 'u1',
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    })
    const res = await post({ changeId: 'chg-1', decision: 'apply' })
    expect(res.status).toBe(403)
    const data = (await res.json()) as { code: string }
    expect(data.code).toBe('SELF_APPROVAL')
  })

  it('expires staged changes after 24h', async () => {
    decisionMetaMock.mockResolvedValueOnce({
      status: 'staged',
      createdBy: 'u2',
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    })
    const res = await post({ changeId: 'chg-1', decision: 'apply' })
    expect(res.status).toBe(410)
    const data = (await res.json()) as { code: string }
    expect(data.code).toBe('EXPIRED')
  })

  it('rejects null-actor approves (H5 SoD bypass)', async () => {
    decisionMetaMock.mockResolvedValueOnce({
      status: 'staged',
      createdBy: null as unknown as string,
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    })
    const res = await post({ changeId: 'chg-1', decision: 'apply' })
    expect(res.status).toBe(403)
    const data = (await res.json()) as { code: string }
    expect(data.code).toBe('UNKNOWN_ACTOR')
  })

  it('allows only one concurrent approve via atomic CAS claim (prevents double-apply)', async () => {
    let claimed = false
    claimStagedMock.mockImplementation(async () => {
      if (claimed) return false
      claimed = true
      return true
    })
    const [r1, r2] = await Promise.all([
      post({ changeId: 'chg-1', decision: 'apply' }),
      post({ changeId: 'chg-1', decision: 'apply' }),
    ])
    const statuses = [r1.status, r2.status].sort()
    expect(statuses).toEqual([200, 409])
    expect(applySignedMock).toHaveBeenCalledTimes(1)
  })

  it('releases the applying claim if applySignedChange fails validation', async () => {
    applySignedMock.mockResolvedValueOnce({ ok: false, message: 'Giá vượt ngưỡng.' })
    const res = await post({ changeId: 'chg-1', decision: 'apply' })
    expect(res.status).toBe(422)
    expect(releaseStagedMock).toHaveBeenCalledWith('chg-1', 'u1')
    expect(markDecidedMock).not.toHaveBeenCalled()
  })
})
