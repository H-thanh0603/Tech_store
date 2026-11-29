'use client'

import Form from 'next/form'

import { Button } from '@/components/ui/button'
import { track } from '@/lib/analytics'
import { MAX_LAPTOP_BUDGET } from '@/lib/catalog/laptop-finder'
import { USE_CASE_FILTERS } from '@/lib/content/nav-view'

const inputClass = 'min-h-12 w-full rounded-lg border border-border bg-bg-primary px-3 text-base text-fg'

export function LaptopFinderForm({ useCase, budget }: { useCase?: string; budget?: number }) {
  return (
    <Form action="/laptop-finder" onSubmit={() => track('search_performed', { source: 'laptop_finder' })} className="grid gap-4">
      <label className="grid gap-2 text-sm font-semibold">
        Nhu cầu chính
        <select name="useCase" required defaultValue={useCase ?? ''} className={inputClass}>
          <option value="" disabled>Chọn nhu cầu</option>
          {USE_CASE_FILTERS.map((option) => <option key={option.slug} value={option.slug}>{option.label}</option>)}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-semibold">
        Ngân sách tối đa (₫)
        <input
          type="number"
          name="budget"
          inputMode="numeric"
          min={1}
          max={MAX_LAPTOP_BUDGET}
          step={1}
          required
          placeholder="Ví dụ 25000000"
          defaultValue={budget}
          className={inputClass}
        />
      </label>
      <Button type="submit" className="min-h-12">Tìm máy còn hàng</Button>
    </Form>
  )
}
