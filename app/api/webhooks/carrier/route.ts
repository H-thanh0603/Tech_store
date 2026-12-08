import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { z } from 'zod'

import { getServerEnv } from '@/lib/env/server'
import { logger } from '@/lib/logger'

const carrierWebhookBodySchema = z
  .object({
    orderCode: z.string().trim().max(64).optional(),
    trackingCode: z.string().trim().max(120).optional(),
    status: z.string().trim().max(64).optional(),
    timestamp: z.string().trim().max(64).optional(),
  })
  .passthrough()

// Carrier tracking webhook stub (GHN/GHTK → TechStore).
// Hiện tại: verify chữ ký tối giản qua shared secret, log event, trả 200 để
// carrier không retry bão. Live processing (đổi ship_state, notify khách)
// làm khi shop có hợp đồng + mapping mã địa chỉ — xem lib/shipping/*.
export async function POST(request: Request) {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID()
  const carrier = request.headers.get('x-carrier')?.toLowerCase() ?? 'unknown'
  const signature = request.headers.get('x-carrier-signature') ?? ''
  const expected = getServerEnv().CARRIER_WEBHOOK_SECRET ?? ''

  let rawBody: unknown = null
  try {
    rawBody = await request.json()
  } catch {
    return NextResponse.json({ ok: false, code: 'BAD_JSON' }, { status: 400 })
  }

  const parsed = carrierWebhookBodySchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json({ ok: false, code: 'INVALID_PAYLOAD' }, { status: 400 })
  }

  // L2: constant-time compare like every other webhook in the codebase —
  // plain !== leaks prefix-match timing to signature guessers.
  const authorized =
    expected.length > 0 &&
    signature.length > 0 &&
    (() => {
      try {
        const a = Buffer.from(signature)
        const b = Buffer.from(expected)
        return a.length === b.length && timingSafeEqual(a, b)
      } catch {
        return false
      }
    })()
  if (!authorized) {
    logger.warn('carrier webhook unauthorized', { requestId, carrier })
    return NextResponse.json({ ok: false, code: 'UNAUTHORIZED' }, { status: 401 })
  }

  logger.info('carrier webhook received', { requestId, carrier, body: parsed.data })
  return NextResponse.json({ ok: true }, { headers: { 'x-request-id': requestId } })
}
