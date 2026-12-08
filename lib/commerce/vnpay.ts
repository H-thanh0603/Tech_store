import { createHmac, timingSafeEqual } from 'node:crypto'

import { getServerEnv } from '@/lib/env/server'

// VNPay payment gateway helpers. Env-gated: without VNPAY_TMN_CODE +
// VNPAY_SECRET the checkout form hides the VNPay option entirely.
// VNPay 2.1.0 signs the sorted, form-encoded query with HMAC-SHA512.

export interface VnpayConfig {
  tmnCode: string
  secret: string
  previousSecret?: string
  paymentUrl: string
}

export const VNPAY_LIVE_URL = 'https://www.vnpayment.vn/paymentv2/vpcpay.html'
export const VNPAY_SANDBOX_URL = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'

export function getVnpayConfig(): VnpayConfig | null {
  const env = getServerEnv()
  const tmnCode = env.VNPAY_TMN_CODE
  const secret = env.VNPAY_SECRET
  if (!tmnCode || !secret) return null
  const paymentUrl = env.VNP_URL ?? VNPAY_SANDBOX_URL
  if (env.VERCEL_ENV === 'preview') {
    if (paymentUrl !== VNPAY_SANDBOX_URL) {
      throw new Error('Vercel Preview requires the VNPay sandbox gateway.')
    }
  } else if (env.NODE_ENV === 'production' && paymentUrl.includes('sandbox')) {
    throw new Error('VNP_URL must point at the live VNPay gateway in production.')
  }
  return {
    tmnCode,
    secret,
    // Rotation không downtime: đặt secret mới vào VNPAY_SECRET, giữ secret cũ
    // ở VNPAY_SECRET_PREVIOUS trong 24-48h để IPN đang bay vẫn verify được.
    previousSecret: env.VNPAY_SECRET_PREVIOUS,
    paymentUrl,
  }
}

function signedQuery(params: Record<string, string>): string {
  const query = new URLSearchParams(Object.entries(params))
  query.sort()
  return query.toString()
}

function sign(query: string, secret: string): string {
  return createHmac('sha512', secret).update(query).digest('hex')
}

export function verifyVnpaySignature(
  params: Record<string, string>,
  secret: string,
  previousSecret?: string,
): boolean {
  const { vnp_SecureHash: received, ...rest } = params
  if (!received || !/^[a-f0-9]{128}$/i.test(received)) return false
  delete rest.vnp_SecureHashType
  const query = signedQuery(rest)
  const receivedBytes = Buffer.from(received, 'hex')
  const secrets = [secret, ...(previousSecret ? [previousSecret] : [])]
  return secrets.some((s) => {
    return timingSafeEqual(Buffer.from(sign(query, s), 'hex'), receivedBytes)
  })
}

function vnpayCreateDate(date: Date): string {
  return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 19).replace(/\D/g, '')
}

export function buildVnpayUrl(options: {
  orderCode: string
  amountVnd: number
  ipAddr: string
  returnUrl: string
}): string | null {
  const config = getVnpayConfig()
  if (!config) return null

  const now = new Date()
  const params: Record<string, string> = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: config.tmnCode,
    // VNPay requires the amount in the smallest currency unit (VND × 100).
    vnp_Amount: String(Math.round(options.amountVnd * 100)),
    vnp_CreateDate: vnpayCreateDate(now),
    vnp_ExpireDate: vnpayCreateDate(new Date(now.getTime() + 15 * 60 * 1000)),
    vnp_CurrCode: 'VND',
    vnp_IpAddr: options.ipAddr || '127.0.0.1',
    vnp_Locale: 'vn',
    vnp_OrderInfo: `Thanh toan don hang ${options.orderCode}`,
    vnp_OrderType: 'other',
    vnp_ReturnUrl: options.returnUrl,
    vnp_TxnRef: options.orderCode,
  }
  const query = signedQuery(params)
  return `${config.paymentUrl}?${query}&vnp_SecureHash=${sign(query, config.secret)}`
}
