import { randomUUID } from 'node:crypto'

import { getSupabaseAdminClient } from '@/lib/admin/supabase'
import { getServerEnv } from '@/lib/env/server'
import { getSiteUrl } from '@/lib/site'

// Notification outbox drain. Sends pending rows via Resend REST (no SDK).
// Without RESEND_API_KEY rows stay pending — checkout never blocks on email.

interface OutboxRow {
  id: string
  type: string
  payload: Record<string, unknown>
  retry_count: number
}

function isOutboxRow(value: unknown): value is OutboxRow {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.type === 'string' &&
    typeof v.retry_count === 'number' &&
    v.payload !== null &&
    typeof v.payload === 'object'
  )
}

const MAX_RETRIES = 5

// Q88 mini circuit-breaker (process-local): after N consecutive Resend
// failures the drain stops early for this invocation instead of hammering a
// dead provider on every row. Resets on first success. Cron retries next run.
const BREAKER_TRIP_AFTER = 5
let consecutiveFailures = 0

/** Test helper: reset the breaker state. */
export function _resetNotifyBreakerForTests(): void {
  consecutiveFailures = 0
}

function formatVnd(value: unknown): string {
  const n = Number(value)
  return Number.isFinite(n) ? n.toLocaleString('vi-VN') + '₫' : ''
}

function escapeHtml(value: unknown): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function emailFor(type: string, payload: Record<string, unknown>): {
  subject: string
  html: string
} | null {
  const site = escapeHtml(getSiteUrl())
  const name = escapeHtml(payload.customerName ?? 'bạn')
  switch (type) {
    case 'order_confirmation': {
      const code = escapeHtml(payload.orderCode ?? '')
      return {
        subject: `Xác nhận đơn hàng ${code} — TechStore`,
        html:
          `<p>Chào ${name},</p>` +
          `<p>Đơn hàng <strong>${code}</strong> đã được ghi nhận với tổng tiền ` +
          `<strong>${formatVnd(payload.total)}</strong>.</p>` +
          `<p>Tra cứu đơn: <a href="${site}/track-order">${site}/track-order</a></p>` +
          `<p>Cảm ơn bạn đã mua sắm tại TechStore.</p>`,
      }
    }
    case 'order_transfer_paid': {
      const code = escapeHtml(payload.orderCode ?? '')
      return {
        subject: `Đã nhận thanh toán đơn ${code} — TechStore`,
        html:
          `<p>Chào ${name},</p>` +
          `<p>TechStore đã nhận thanh toán <strong>${formatVnd(payload.total)}</strong> ` +
          `cho đơn <strong>${code}</strong>. Đơn sẽ được xử lý và giao sớm nhất.</p>`,
      }
    }
    case 'restock_alert':
      return {
        subject: 'Sản phẩm bạn quan tâm đã có hàng — TechStore',
        html:
          `<p>Chào bạn,</p>` +
          `<p>Sản phẩm bạn đăng ký nhận thông báo đã có hàng trở lại.</p>` +
          `<p><a href="${site}/products">Xem ngay tại TechStore</a></p>`,
      }
    case 'abandoned_cart': {
      const count = escapeHtml(payload.itemCount ?? '')
      const second = Number(payload.reminder ?? 1) >= 2
      // First touch stays soft; the second (~24h) carries urgency because
      // stock and flash-sale prices are not held for abandoned carts.
      return {
        subject: second
          ? 'Sắp hết hàng? Giỏ hàng của bạn tại TechStore'
          : 'Giỏ hàng của bạn vẫn đang chờ tại TechStore',
        html:
          `<p>Chào ${name},</p>` +
          `<p>Bạn còn <strong>${count}</strong> sản phẩm trong giỏ hàng chưa hoàn tất` +
          (second ? ' — số lượng có hạn, đặt sớm để giữ giá.' : '.') +
          `</p>` +
          `<p><a href="${site}/cart">Hoàn tất đơn hàng</a></p>` +
          `<p>Giỏ hàng sẽ được giữ sẵn khi bạn quay lại TechStore.</p>`,
      }
    }
    case 'review_request': {
      const code = escapeHtml(payload.orderCode ?? '')
      return {
        subject: `Bạn thấy đơn ${code} thế nào? — TechStore`,
        html:
          `<p>Chào ${name},</p>` +
          `<p>Đơn <strong>${code}</strong> đã hoàn tất. Nếu hài lòng, hãy để lại đánh giá ` +
          `giúp khách hàng khác nhé.</p>`,
      }
    }
    default:
      return null
  }
}

export async function processPendingNotifications(batchSize = 20): Promise<{
  sent: number
  failed: number
  skipped: number
}> {
  const env = getServerEnv()
  const apiKey = env.RESEND_API_KEY
  const from = env.EMAIL_FROM ?? 'TechStore <onboarding@resend.dev>'
  const admin = getSupabaseAdminClient()
  const result = { sent: 0, failed: 0, skipped: 0 }

  // Do not claim work that cannot be sent; it should remain immediately eligible.
  if (!apiKey) return result

  const claimToken = randomUUID()
  const { data: rows, error: claimError } = await admin.rpc('claim_notification_outbox', {
    p_limit: batchSize,
    p_claim_token: claimToken,
  })
  if (claimError) throw claimError

  const claimedRows: OutboxRow[] = Array.isArray(rows)
    ? (rows as unknown[]).filter(isOutboxRow)
    : []
  for (const row of claimedRows) {
    // Q88: stop hammering a dead provider — the rest stay pending/processing
    // for the next cron run (Q86: `failed` rows are the dead-letter set,
    // retained 30d by purge_expired_logs for manual inspection).
    if (consecutiveFailures >= BREAKER_TRIP_AFTER) break
    const email = emailFor(row.type, row.payload)
    const to = String(row.payload.email ?? '')
    if (!email || !to) {
      await admin
        .from('notification_outbox')
        .update({ status: 'skipped', claim_token: null, claimed_at: null })
        .eq('id', row.id)
        .eq('claim_token', claimToken)
      result.skipped += 1
      continue
    }

    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 15_000)
      let response: Response
      try {
        response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': `notification/${row.id}`,
          },
          body: JSON.stringify({ from, to, subject: email.subject, html: email.html }),
          signal: controller.signal,
        })
      } finally {
        clearTimeout(timeout)
      }
      if (!response.ok) {
        throw new Error(`Resend ${response.status}: ${await response.text()}`)
      }
      consecutiveFailures = 0
      const { error: updateError } = await admin
        .from('notification_outbox')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          error: null,
          claim_token: null,
          claimed_at: null,
        })
        .eq('id', row.id)
        .eq('claim_token', claimToken)
      if (updateError) throw updateError
      result.sent += 1
    } catch (error) {
      consecutiveFailures += 1
      const retries = row.retry_count + 1
      const exhausted = retries >= MAX_RETRIES
      // Exponential backoff: 1m, 2m, 4m, 8m, 16m.
      const backoffMs = 60_000 * 2 ** row.retry_count
      await admin
        .from('notification_outbox')
        .update({
          status: exhausted ? 'failed' : 'pending',
          retry_count: retries,
          error: error instanceof Error ? error.message.slice(0, 500) : 'unknown',
          claim_token: null,
          claimed_at: null,
          next_retry_at: exhausted
            ? null
            : new Date(Date.now() + backoffMs).toISOString(),
        })
        .eq('id', row.id)
        .eq('claim_token', claimToken)
      result.failed += 1
    }
  }
  return result
}
