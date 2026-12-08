import { z } from 'zod'

/**
 * Preprocess an optional numeric HTML form value so blank strings (`""`, whitespace),
 * `null`, and `undefined` stay `undefined` instead of being coerced to `0` by
 * `z.coerce.number()`.
 */
export function optionalBlankNumber<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess((value) => {
    if (value === undefined || value === null) return undefined
    if (typeof value === 'string' && value.trim() === '') return undefined
    return value
  }, schema.optional())
}

/**
 * Optional date/datetime string from HTML forms: blank stays `undefined`;
 * non-blank strings must parse cleanly with `Date.parse` and normalize to ISO-8601
 * so downstream `new Date(...).toISOString()` can never throw `RangeError`.
 */
export const optionalIsoDate = z.preprocess(
  (value) => {
    if (value === undefined || value === null) return undefined
    if (typeof value === 'string' && value.trim() === '') return undefined
    return typeof value === 'string' ? value.trim() : value
  },
  z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), 'Ngày giờ không hợp lệ.')
    .transform((value) => new Date(value).toISOString())
    .optional(),
)
