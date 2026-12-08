import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

import { requirePublicSupabaseEnv } from '@/lib/env/public'
import type { Database } from '@/lib/supabase/database.types'

/**
 * Cookie-backed Supabase client for customer auth (server components / actions).
 * Prefer this over the plain anon client when the user session matters.
 */
export async function createSupabaseAuthClient(): Promise<SupabaseClient<Database>> {
  const cookieStore = await cookies()
  const { url, anonKey } = requirePublicSupabaseEnv()

  // @supabase/ssr 0.6 passes 3 type args to SupabaseClient (supabase-js 2.110
  // expects 4), collapsing Schema to never unless narrowed back to Database.
  return createServerClient<Database>(url, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options)
            }
          } catch {
            // Called from a Server Component — middleware will refresh session.
          }
        },
      },
    },
  ) as unknown as SupabaseClient<Database>
}

export async function getAuthUser() {
  const supabase = await createSupabaseAuthClient()
  const { data } = await supabase.auth.getUser()
  return data.user
}
