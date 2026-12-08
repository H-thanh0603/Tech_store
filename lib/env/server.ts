import 'server-only'

import { z } from 'zod'

const nonEmptyOptional = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z.string().min(1).optional(),
)

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  VERCEL_ENV: z.enum(['production', 'preview', 'development']).optional(),
  VERCEL_URL: nonEmptyOptional,
  NEXT_PUBLIC_SUPABASE_URL: nonEmptyOptional,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: nonEmptyOptional,
  SUPABASE_SERVICE_ROLE_KEY: nonEmptyOptional,
  NEXT_PUBLIC_SITE_URL: nonEmptyOptional,
  SITE_URL: nonEmptyOptional,
  CRON_SECRET: nonEmptyOptional,
  CARRIER_WEBHOOK_SECRET: nonEmptyOptional,
  TOKEN_PEPPER: nonEmptyOptional,
  RESEND_API_KEY: nonEmptyOptional,
  EMAIL_FROM: nonEmptyOptional,
  VIETQR_BANK_ID: nonEmptyOptional,
  VIETQR_ACCOUNT_NO: nonEmptyOptional,
  VIETQR_ACCOUNT_NAME: nonEmptyOptional,
  VNPAY_TMN_CODE: nonEmptyOptional,
  VNPAY_SECRET: nonEmptyOptional,
  VNPAY_SECRET_PREVIOUS: nonEmptyOptional,
  VNP_URL: nonEmptyOptional,
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

/**
 * Validated server-side environment view. Parsed lazily per call so Vitest
 * cases that override `process.env` mid-run observe the updated values.
 */
export function getServerEnv(): ServerEnv {
  return serverEnvSchema.parse({
    NODE_ENV: process.env.NODE_ENV || 'development',
    VERCEL_ENV: process.env.VERCEL_ENV || undefined,
    VERCEL_URL: process.env.VERCEL_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    SITE_URL: process.env.SITE_URL,
    CRON_SECRET: process.env.CRON_SECRET,
    CARRIER_WEBHOOK_SECRET: process.env.CARRIER_WEBHOOK_SECRET,
    TOKEN_PEPPER: process.env.TOKEN_PEPPER,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    VIETQR_BANK_ID: process.env.VIETQR_BANK_ID,
    VIETQR_ACCOUNT_NO: process.env.VIETQR_ACCOUNT_NO,
    VIETQR_ACCOUNT_NAME: process.env.VIETQR_ACCOUNT_NAME,
    VNPAY_TMN_CODE: process.env.VNPAY_TMN_CODE,
    VNPAY_SECRET: process.env.VNPAY_SECRET,
    VNPAY_SECRET_PREVIOUS: process.env.VNPAY_SECRET_PREVIOUS,
    VNP_URL: process.env.VNP_URL,
  })
}

export function requireServerEnv(
  key: 'NEXT_PUBLIC_SUPABASE_URL' | 'NEXT_PUBLIC_SUPABASE_ANON_KEY' | 'SUPABASE_SERVICE_ROLE_KEY',
): string {
  const value = process.env[key]
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`)
  }
  return value
}
