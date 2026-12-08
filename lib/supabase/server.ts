import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { requireServerEnv } from '@/lib/env/server'
import type { Database } from '@/lib/supabase/database.types'

// Server-only Supabase client for catalog reads. There is no auth in this
// scope, so the anon key plus RLS is the complete security boundary: the
// browser never receives a write policy and the server only ever reads
// published/active rows. Never import this into a Client Component.

let client: SupabaseClient<Database> | null = null

export function getSupabaseServerClient(): SupabaseClient<Database> {
  if (client) {
    return client
  }

  const url = requireServerEnv('NEXT_PUBLIC_SUPABASE_URL')
  const anonKey = requireServerEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY')

  client = createClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })

  return client
}
