import type { RawSearchParams } from '@/lib/catalog/search-params'
import { USE_CASE_FILTERS } from '@/lib/content/nav-view'

export const MAX_LAPTOP_BUDGET = 1_000_000_000

export function parseLaptopFinder(params: RawSearchParams) {
  const useCase = USE_CASE_FILTERS.find((option) => option.slug === params.useCase)
  const budget = typeof params.budget === 'string' && /^[0-9]{1,10}$/.test(params.budget)
    ? Number(params.budget)
    : 0

  if (!useCase || budget < 1 || budget > MAX_LAPTOP_BUDGET) return null
  return { useCase, budget }
}
