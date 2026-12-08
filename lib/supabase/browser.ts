'use client'

import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'

import { requirePublicSupabaseEnv } from '@/lib/env/public'
import type { Database } from '@/lib/supabase/database.types'

export function createSupabaseBrowserClient(): SupabaseClient<Database> {
  const { url, anonKey } = requirePublicSupabaseEnv()
  return createBrowserClient<Database>(url, anonKey) as unknown as SupabaseClient<Database>
}
