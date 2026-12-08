import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  allowedNextOrderStatuses,
  canMarkPaymentPaid,
  canTransitionOrderStatus,
  isTerminalOrderStatus,
  ORDER_STATUS_TRANSITIONS,
} from '@/lib/admin/status-rules'
import type { OrderStatus } from '@/lib/commerce/types'

describe('admin order status rules', () => {
  it('allows the expected pending transitions', () => {
    expect(canTransitionOrderStatus('pending', 'confirmed')).toBe(true)
    expect(canTransitionOrderStatus('pending', 'cancelled')).toBe(true)
    expect(canTransitionOrderStatus('pending', 'shipping')).toBe(false)
  })

  it('blocks terminal self-transitions and gates the return flow', () => {
    expect(canTransitionOrderStatus('cancelled', 'completed')).toBe(false)
    // Returns go through request_order_return / admin_decide_return, never
    // through admin_update_order — so no status button may offer them.
    expect(canTransitionOrderStatus('shipping', 'return_requested')).toBe(false)
    expect(canTransitionOrderStatus('completed', 'return_requested')).toBe(false)
    expect(isTerminalOrderStatus('completed')).toBe(true)
    expect(isTerminalOrderStatus('returned')).toBe(true)
    expect(allowedNextOrderStatuses('shipping')).toEqual(['completed'])
    expect(allowedNextOrderStatuses('completed')).toEqual([])
    expect(allowedNextOrderStatuses('return_requested')).toEqual([])
  })

  it('only allows paid from pending payment on non-terminal orders', () => {
    expect(canMarkPaymentPaid('pending')).toBe(true)
    expect(canMarkPaymentPaid('pending', 'awaiting_payment')).toBe(true)
    expect(canMarkPaymentPaid('pending', 'cancelled')).toBe(false)
    expect(canMarkPaymentPaid('pending', 'expired')).toBe(false)
    expect(canMarkPaymentPaid('pending', 'returned')).toBe(false)
    expect(canMarkPaymentPaid('paid')).toBe(false)
    expect(canMarkPaymentPaid('expired')).toBe(false)
  })

  it('stays in exact lockstep with latest SQL admin_update_order transition table', () => {
    const dir = 'supabase/migrations'
    const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
    let latestBody = ''
    const fnRe = /create\s+or\s+replace\s+function\s+admin_update_order\s*\([\s\S]*?\$\$([\s\S]*?)\$\$;/gi
    for (const file of files) {
      const sql = readFileSync(join(dir, file), 'utf8')
      for (const m of sql.matchAll(fnRe)) {
        if (m[1]) latestBody = m[1]
      }
    }
    expect(latestBody.length).toBeGreaterThan(0)

    const caseBlock = latestBody.match(/v_allowed\s*:=\s*case\s+v_from([\s\S]*?)end;/i)?.[1] ?? ''
    expect(caseBlock.length).toBeGreaterThan(0)

    const sqlTransitions = new Map<string, string[]>()
    for (const m of caseBlock.matchAll(/when\s+'([a-z_]+)'\s+then\s+v_to\s+in\s*\(([^)]+)\)/gi)) {
      const fromStatus = m[1]
      const targetList = m[2]
      if (!fromStatus || !targetList) continue
      const targets = [...targetList.matchAll(/'([a-z_]+)'/g)]
        .map((t) => t[1])
        .filter((t): t is string => Boolean(t))
        .sort()
      sqlTransitions.set(fromStatus, targets)
    }

    for (const status of Object.keys(ORDER_STATUS_TRANSITIONS) as OrderStatus[]) {
      const tsTargets = [...ORDER_STATUS_TRANSITIONS[status]].sort()
      const dbTargets = sqlTransitions.get(status) ?? []
      expect(tsTargets, `TS vs SQL transition mismatch for ${status}`).toEqual(dbTargets)
    }
  })
})
