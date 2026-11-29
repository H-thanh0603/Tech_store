import { describe, expect, it } from 'vitest'

import { MAX_LAPTOP_BUDGET, parseLaptopFinder } from '@/lib/catalog/laptop-finder'

describe('laptop finder query', () => {
  it('accepts a supported use case and exact VND limit', () => {
    expect(parseLaptopFinder({ useCase: 'lap-trinh', budget: '25000000' })).toEqual({
      useCase: { slug: 'lap-trinh', label: 'Lập trình' },
      budget: 25_000_000,
    })
    expect(parseLaptopFinder({ useCase: 'hoc-tap', budget: String(MAX_LAPTOP_BUDGET) })?.budget)
      .toBe(MAX_LAPTOP_BUDGET)
  })

  it.each([undefined, '', '0', '-100', '1.5', '2e7', '1000000001', ['100', '200']])(
    'rejects invalid or ambiguous budgets (%j)',
    (budget) => expect(parseLaptopFinder({ useCase: 'lap-trinh', budget })).toBeNull(),
  )

  it('requires a recognized, unambiguous use case', () => {
    expect(parseLaptopFinder({ useCase: 'unknown', budget: '100' })).toBeNull()
    expect(parseLaptopFinder({ useCase: ['gaming', 'hoc-tap'], budget: '100' })).toBeNull()
  })
})
