import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import {
  couponUpsertSchema,
  createProductSchema,
  variantUpsertSchema,
} from '@/lib/admin/validation'
import { checkoutSchema } from '@/lib/commerce/validation'

const VALID_UUID = '10000000-0000-4000-8000-000000000001'

describe('form validation property & fuzz invariants', () => {
  it('never coerces blank/whitespace optional numeric fields to 0 in couponUpsertSchema', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('', ' ', '   ', '\t', undefined),
        fc.constantFrom('', ' ', '   ', undefined),
        (blankMax, blankUsage) => {
          const parsed = couponUpsertSchema.safeParse({
            code: 'SAVE10',
            discountType: 'percentage',
            discountValue: 10,
            minimumOrder: 0,
            maximumDiscount: blankMax,
            usageLimit: blankUsage,
            startsAt: '',
            endsAt: '',
          })
          expect(parsed.success).toBe(true)
          if (parsed.success) {
            expect(parsed.data.maximumDiscount).toBeUndefined()
            expect(parsed.data.usageLimit).toBeUndefined()
            expect(parsed.data.startsAt).toBeUndefined()
            expect(parsed.data.endsAt).toBeUndefined()
          }
        },
      ),
    )
  })

  it('rejects unparseable coupon dates so downstream toISOString never throws RangeError', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 40 }).filter((s) => s.trim() !== '' && Number.isNaN(Date.parse(s))),
        (badDate) => {
          const parsed = couponUpsertSchema.safeParse({
            code: 'DATE10',
            discountType: 'fixed',
            discountValue: 50000,
            minimumOrder: 0,
            startsAt: badDate,
            endsAt: '',
          })
          expect(parsed.success).toBe(false)
        },
      ),
      { numRuns: 50 },
    )
  })

  it('rejects salePrice > regularPrice across both createProductSchema and variantUpsertSchema', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1000, max: 50_000_000 }),
        fc.integer({ min: 1, max: 10_000_000 }),
        (regularPrice, delta) => {
          const salePrice = regularPrice + delta
          const prod = createProductSchema.safeParse({
            name: 'Laptop Test',
            slug: 'laptop-test',
            categoryId: VALID_UUID,
            sku: 'LAP-1',
            regularPrice,
            salePrice,
            quantity: 5,
          })
          const variant = variantUpsertSchema.safeParse({
            sku: 'LAP-1',
            regularPrice,
            salePrice,
            quantity: 5,
            lowStockThreshold: 2,
          })
          expect(prod.success).toBe(false)
          expect(variant.success).toBe(false)
        },
      ),
      { numRuns: 50 },
    )
  })

  it('never throws on arbitrary adversarial string payloads across checkout & coupon schemas', () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 80 }),
        fc.string({ maxLength: 80 }),
        fc.string({ maxLength: 80 }),
        (a, b, c) => {
          expect(() =>
            checkoutSchema.safeParse({
              customerName: a,
              customerPhone: b,
              customerEmail: c,
              paymentMethod: 'cod',
              idempotencyKey: VALID_UUID,
              fulfillmentMethod: 'delivery',
              province: a,
              district: b,
              ward: c,
              streetAddress: a,
            }),
          ).not.toThrow()

          expect(() =>
            couponUpsertSchema.safeParse({
              code: a,
              discountType: 'percentage',
              discountValue: b,
              maximumDiscount: c,
              startsAt: b,
              endsAt: c,
            }),
          ).not.toThrow()
        },
      ),
      { numRuns: 60 },
    )
  })
})
