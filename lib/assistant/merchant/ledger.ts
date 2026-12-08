/**
 * Persistence for merchant staged changes (assistant_staged_changes).
 * Service-role only — staff reach rows exclusively through the API routes,
 * which enforce session + signature + guardrails.
 */

import { getSupabaseAdminClient } from '@/lib/admin/supabase'
import type { Json } from '@/lib/supabase/database.types'

import type {
  PriceAction,
  PublishAction,
  SignedChange,
  StagedChange,
  StockAction,
} from './guardrails'

interface Row {
  id: string
  kind: string
  summary: string
  note: string | null
  action: unknown
  items: unknown
  signature: string
  status: string
  created_at: string
}

function toSigned(row: Row): SignedChange | null {
  if (
    typeof row.summary !== 'string' ||
    typeof row.signature !== 'string' ||
    row.action === null ||
    typeof row.action !== 'object' ||
    !Array.isArray(row.items)
  ) {
    return null
  }
  const actionObj = row.action as { kind?: unknown }
  const base = {
    id: row.id,
    summary: row.summary,
    note: typeof row.note === 'string' ? row.note : null,
    items: row.items as StagedChange['items'],
    createdAt: row.created_at,
  }
  let change: StagedChange
  if (row.kind === 'publish' && actionObj.kind === 'publish') {
    change = { ...base, kind: 'publish', action: row.action as PublishAction }
  } else if (row.kind === 'price' && actionObj.kind === 'price') {
    change = { ...base, kind: 'price', action: row.action as PriceAction }
  } else if (row.kind === 'stock' && actionObj.kind === 'stock') {
    change = { ...base, kind: 'stock', action: row.action as StockAction }
  } else {
    return null
  }
  return { change, signature: row.signature }
}

export async function recordStaged(signed: SignedChange, actorUserId: string): Promise<void> {
  // H5: bind the stager at stage time — a blank actor would make SoD
  // unenforceable at approve time (anyone could approve it).
  if (!actorUserId.trim()) throw new Error('record staged change: actorUserId is required')
  const { error } = await getSupabaseAdminClient().from('assistant_staged_changes').insert({
    id: signed.change.id,
    kind: signed.change.kind,
    summary: signed.change.summary,
    note: signed.change.note,
    action: signed.change.action as unknown as NonNullable<Json>,
    items: signed.change.items as unknown as NonNullable<Json>,
    signature: signed.signature,
    status: 'staged',
    created_by: actorUserId,
  })
  if (error) throw new Error(`record staged change: ${error.message}`)
}

export async function listPendingStaged(limit = 20): Promise<SignedChange[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from('assistant_staged_changes')
    .select('id, kind, summary, note, action, items, signature, status, created_at')
    .eq('status', 'staged')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw new Error(`list pending changes: ${error.message}`)
  const out: SignedChange[] = []
  for (const row of (data ?? []) as Row[]) {
    const signed = toSigned(row)
    if (signed) out.push(signed)
  }
  return out
}

export async function getStagedById(changeId: string): Promise<SignedChange | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from('assistant_staged_changes')
    .select('id, kind, summary, note, action, items, signature, status, created_at')
    .eq('id', changeId.slice(0, 80))
    .maybeSingle()
  if (error || !data) return null
  return toSigned(data as Row)
}

export interface StagedDecisionMeta {
  status: string
  createdBy: string | null
  expiresAt: string | null
}

/** Decision metadata for approval gates (expiry + separation of duties). */
export async function getStagedDecisionMeta(changeId: string): Promise<StagedDecisionMeta | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from('assistant_staged_changes')
    .select('status, created_by, expires_at')
    .eq('id', changeId.slice(0, 80))
    .maybeSingle()
  if (error || !data) return null
  const row = data as { status: string; created_by: string | null; expires_at: string | null }
  return { status: row.status, createdBy: row.created_by, expiresAt: row.expires_at }
}

/**
 * Atomic compare-and-swap claim (`staged -> applying`) executed BEFORE
 * mutating live catalog/pricing/stock so concurrent approve requests can never
 * double-execute relative changes.
 */
export async function claimStagedForApply(
  changeId: string,
  actorUserId: string,
): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient()
    .from('assistant_staged_changes')
    .update({ status: 'applying', decided_by: actorUserId })
    .eq('id', changeId)
    .eq('status', 'staged')
    .select('id')
    .maybeSingle()
  if (error) throw new Error(`claim staged change: ${error.message}`)
  return Boolean(data)
}

/** Releases an `applying` claim back to `staged` when pre-write validation fails. */
export async function releaseStagedClaim(
  changeId: string,
  actorUserId: string,
): Promise<void> {
  await getSupabaseAdminClient()
    .from('assistant_staged_changes')
    .update({ status: 'staged', decided_by: null })
    .eq('id', changeId)
    .eq('status', 'applying')
    .eq('decided_by', actorUserId)
}

export async function markStagedDecided(
  changeId: string,
  status: 'applied' | 'discarded',
  actorUserId: string,
): Promise<boolean> {
  const expectedStatus = status === 'applied' ? 'applying' : 'staged'
  const { data, error } = await getSupabaseAdminClient()
    .from('assistant_staged_changes')
    .update({ status, decided_at: new Date().toISOString(), decided_by: actorUserId })
    .eq('id', changeId)
    .eq('status', expectedStatus)
    .select('id')
    .maybeSingle()
  if (error) throw new Error(`mark change ${status}: ${error.message}`)
  return Boolean(data)
}
