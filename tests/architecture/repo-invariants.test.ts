import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  findMissingGitignoreEntries,
  isBlockedTrackedPath,
} from '@/scripts/check-secret-hygiene.mjs'

function walkFiles(dir: string, exts: string[]): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) {
      out.push(...walkFiles(full, exts))
    } else if (exts.some((ext) => entry.endsWith(ext))) {
      out.push(full)
    }
  }
  return out.sort()
}

const SERVER_ONLY_TOKENS = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'ASSISTANT_STAGING_SECRET',
  'CRON_SECRET',
  'ANTHROPIC_API_KEY',
  'DEEPSEEK_API_KEY',
  'OPENROUTER_API_KEY',
  'TOKENROUTER_API_KEY',
  'getSupabaseAdminClient',
  'getSupabaseServiceRoleClient',
  '@/lib/supabase/service-role',
]

const HTTP_VERBS_RE =
  /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b|export\s+(?:const|let)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b|export\s*\{[^}]*\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b[^}]*\}/g

function extractExportedHttpVerbs(src: string): string[] {
  const verbs = new Set<string>()
  for (const m of src.matchAll(HTTP_VERBS_RE)) {
    const verb = m[1] ?? m[2] ?? m[3]
    if (verb) verbs.add(verb)
  }
  return [...verbs].sort()
}

function countSqlArgs(rawArgs: string): number {
  const cleaned = rawArgs.replace(/--[^\n]*/g, '').trim()
  if (!cleaned) return 0
  // Track nested parentheses so numeric(12,2) does not inflate argument count.
  let depth = 0
  let count = 1
  for (const ch of cleaned) {
    if (ch === '(') depth += 1
    else if (ch === ')') depth = Math.max(0, depth - 1)
    else if (ch === ',' && depth === 0) count += 1
  }
  return count
}

describe('repository architectural invariants', () => {
  describe('SQL migration invariants (replaces prose migration checklist)', () => {
    const migrationsDir = 'supabase/migrations'
    const sqlFiles = readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort()

    it('uses strict YYYYMMDDHHMM(SS)_snake_case.sql naming with monotonic timestamps', () => {
      expect(sqlFiles.length).toBeGreaterThan(0)
      const invalidNames = sqlFiles.filter((f) => !/^\d{12,14}_[a-z0-9_]+\.sql$/.test(f))
      expect(invalidNames).toEqual([])

      const prefixes = sqlFiles.map((f) => f.split('_', 1)[0])
      const sorted = [...prefixes].sort()
      expect(prefixes).toEqual(sorted)
      expect(new Set(prefixes).size).toBe(prefixes.length)
    })

    it('every SECURITY DEFINER function explicitly pins search_path', () => {
      const violations: string[] = []
      const fnRe = /create\s+(?:or\s+replace\s+)?function\s+([^\s(]+)[\s\S]*?(?:\$\$\s*;|\$[a-z0-9_]*\$\s*;)/gi

      for (const file of sqlFiles) {
        const sql = readFileSync(join(migrationsDir, file), 'utf8')
        for (const match of sql.matchAll(fnRe)) {
          const block = match[0]
          if (/security\s+definer/i.test(block) && !/search_path\s*=/i.test(block)) {
            violations.push(`${file}:${match[1]}`)
          }
        }
      }
      expect(violations).toEqual([])
    })

    it('every table created across migrations has Row Level Security enabled', () => {
      const created = new Set<string>()
      const rlsEnabled = new Set<string>()

      for (const file of sqlFiles) {
        const sql = readFileSync(join(migrationsDir, file), 'utf8')
        for (const m of sql.matchAll(
          /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?([a-z_][a-z0-9_]*)"?/gi,
        )) {
          if (m[1]) created.add(m[1].toLowerCase())
        }
        for (const m of sql.matchAll(
          /alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?"?([a-z_][a-z0-9_]*)"?\s+enable\s+row\s+level\s+security/gi,
        )) {
          if (m[1]) rlsEnabled.add(m[1].toLowerCase())
        }
      }

      const missingRls = [...created].filter((t) => !rlsEnabled.has(t)).sort()
      expect(missingRls).toEqual([])
    })

    it('never seeds literal UUID credentials into admin_users in migrations or seed.sql', () => {
      const literalAdminInsertRe =
        /insert\s+into\s+(?:public\.)?admin_users[\s\S]{0,200}'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'/i

      const offenders: string[] = []
      for (const file of sqlFiles) {
        const sql = readFileSync(join(migrationsDir, file), 'utf8')
        if (literalAdminInsertRe.test(sql)) offenders.push(file)
      }
      if (existsSync('supabase/seed.sql')) {
        const seed = readFileSync('supabase/seed.sql', 'utf8')
        if (literalAdminInsertRe.test(seed)) offenders.push('supabase/seed.sql')
      }
      expect(offenders).toEqual([])
    })

    it('never leaves undropped multi-arity SQL function overloads in public schema', () => {
      const activeArities = new Map<string, Set<number>>()

      for (const file of sqlFiles) {
        const sql = readFileSync(join(migrationsDir, file), 'utf8').replace(/--[^\n]*/g, '')
        for (const m of sql.matchAll(
          /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z_][a-z0-9_]*)\s*\(([^)]*)\)/gi,
        )) {
          if (!m[1] || m[2] === undefined) continue
          const name = m[1].toLowerCase()
          const arity = countSqlArgs(m[2])
          const set = activeArities.get(name) ?? new Set<number>()
          set.add(arity)
          activeArities.set(name, set)
        }
        for (const m of sql.matchAll(
          /drop\s+function\s+(?:if\s+exists\s+)?(?:public\.)?([a-z_][a-z0-9_]*)\s*\(([^)]*)\)/gi,
        )) {
          if (!m[1] || m[2] === undefined) continue
          const name = m[1].toLowerCase()
          const arity = countSqlArgs(m[2])
          activeArities.get(name)?.delete(arity)
        }
      }

      const overloaded = [...activeArities.entries()]
        .filter(([, arities]) => arities.size > 1)
        .map(([name, arities]) => `${name}(arities: ${[...arities].sort((a, b) => a - b).join(',')})`)
        .sort()

      expect(overloaded).toEqual([])
    })
  })

  describe('API versioning & route guardrails', () => {
    it('every app/api/agents/**/route.ts has a matching thin v1 re-export with HTTP verb parity', () => {
      const canonicalRoutes = walkFiles('app/api/agents', ['route.ts'])
      expect(canonicalRoutes.length).toBeGreaterThan(0)

      for (const canonical of canonicalRoutes) {
        const rel = relative('app/api/agents', canonical)
        const v1Path = join('app/api/v1/agents', rel)
        expect(existsSync(v1Path), `Missing v1 re-export: ${v1Path}`).toBe(true)

        const canonicalSource = readFileSync(canonical, 'utf8')
        const v1Source = readFileSync(v1Path, 'utf8')
        const expectedImport = `@/app/api/agents/${rel.replace(/\.ts$/, '')}`
        expect(v1Source).toContain(expectedImport)

        const canonicalVerbs = extractExportedHttpVerbs(canonicalSource)
        const v1Verbs = extractExportedHttpVerbs(v1Source)
        expect(v1Verbs, `${v1Path} must match HTTP verbs of ${canonical}`).toEqual(canonicalVerbs)
      }
    })

    it('app/api/v1/health/route.ts thin-re-exports app/api/health/route.ts', () => {
      const src = readFileSync('app/api/v1/health/route.ts', 'utf8')
      expect(src).toContain('@/app/api/health/route')
    })

    it('every cron route enforces CRON_SECRET authorization', () => {
      const cronRoutes = walkFiles('app/api/cron', ['route.ts'])
      expect(cronRoutes.length).toBeGreaterThan(0)

      for (const route of cronRoutes) {
        const src = readFileSync(route, 'utf8')
        expect(src, `${route} must verify CRON_SECRET`).toMatch(/CRON_SECRET|verifyCron|requireCron/)
      }
    })

    it('every admin and merchant assistant API route checks staff session', () => {
      const protectedRoutes = [
        ...walkFiles('app/api/admin', ['route.ts']),
        ...walkFiles('app/api/v1/assistant/merchant', ['route.ts']),
      ]
      expect(protectedRoutes.length).toBeGreaterThan(0)

      for (const route of protectedRoutes) {
        const src = readFileSync(route, 'utf8')
        expect(src, `${route} must enforce staff session`).toMatch(
          /\b(?:getAdminSession|requireAdminSession|getAdminAuthState)\b/,
        )
      }
    })

    it('every "use server" module exports only async functions (Turbopack safety)', () => {
      const tsFiles = [...walkFiles('app', ['.ts']), ...walkFiles('lib', ['.ts'])]
      const violations: string[] = []
      const syncExportRe =
        /^export\s+(?!async\s+function\b|type\b|interface\b)(function|const|let|var|class)\s+(\w+)/gm

      for (const file of tsFiles) {
        const src = readFileSync(file, 'utf8')
        if (!/^\s*['"]use server['"]/.test(src)) continue
        for (const m of src.matchAll(syncExportRe)) {
          violations.push(`${file} exports non-async ${m[1]} ${m[2]}`)
        }
      }
      expect(violations).toEqual([])
    })

    it('every exported admin Server Action invokes an admin auth guard', () => {
      const adminFiles = walkFiles('lib/admin', ['.ts']).filter(
        (f) => f !== 'lib/admin/auth-actions.ts' && f !== 'lib/admin/mfa-actions.ts',
      )
      const checkedFiles: string[] = []
      const violations: string[] = []

      for (const file of adminFiles) {
        const src = readFileSync(file, 'utf8')
        if (!/^\s*['"]use server['"]/.test(src)) continue
        checkedFiles.push(file)

        const guardHelpers = new Set<string>([
          'requireAdminSession',
          'requireAdminPermission',
          'assertAdmin',
        ])
        for (const m of src.matchAll(
          /(?:^|\n)(?:export\s+)?async\s+function\s+(\w+)\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/g,
        )) {
          if (m[1] && m[2] && /\b(?:requireAdminSession|requireAdminPermission)\s*\(/.test(m[2])) {
            guardHelpers.add(m[1])
          }
        }
        const guardCallRe = new RegExp(`\\b(?:${[...guardHelpers].join('|')})\\s*\\(`)

        const parts = src.split(/(?=^export\s+async\s+function\s+)/m)
        for (const part of parts.slice(1)) {
          const name = part.match(/^export\s+async\s+function\s+(\w+)/)?.[1] ?? 'unknown'
          const bodySlice = part.slice(0, 600)
          if (!guardCallRe.test(bodySlice)) {
            violations.push(`${file}::${name} missing admin auth guard`)
          }
        }
      }

      expect(checkedFiles.length).toBeGreaterThan(0)
      expect(violations).toEqual([])
    })
  })

  describe('client/server secret boundary', () => {
    it('privileged Supabase clients import server-only', () => {
      for (const file of ['lib/admin/supabase.ts', 'lib/supabase/service-role.ts']) {
        const src = readFileSync(file, 'utf8')
        expect(src, `${file} must import 'server-only'`).toMatch(/^\s*import\s+['"]server-only['"]/m)
      }
    })
    it('no "use client" module references server secrets or service_role client', () => {
      const tsFiles = [
        ...walkFiles('app', ['.ts', '.tsx']),
        ...walkFiles('components', ['.ts', '.tsx']),
        ...walkFiles('lib', ['.ts', '.tsx']),
      ]

      const violations: string[] = []
      for (const file of tsFiles) {
        const src = readFileSync(file, 'utf8')
        if (!/^\s*['"]use client['"]/.test(src)) continue
        for (const token of SERVER_ONLY_TOKENS) {
          if (src.includes(token)) {
            violations.push(`${file} references ${token}`)
          }
        }
      }
      expect(violations).toEqual([])
    })
  })

  describe('secret & build-artifact hygiene rules', () => {
    it('blocks secrets, session dumps, local CLI logs, and native build artifacts', () => {
      const mustBlock = [
        '.env',
        '.env.local',
        '.env.assistant',
        '.env.local.bak',
        'backup.bak',
        'admin-storage-state.json',
        'test-results/.admin-auth.json',
        'recovery-codes.txt',
        '.admin-e2e-mfa-secret',
        '.fast/target/release/libfoo.so',
        '.fast/lib/fencing.node',
        '.fast/cpuprof/cpu.001.cpuprofile',
        '.harness2/runs/run1/out.json',
        '.qoder/settings.local.json',
        '.claude/settings.local.json',
        '.impeccable/hook.cache.json',
      ]
      for (const path of mustBlock) {
        expect(isBlockedTrackedPath(path), `Expected blocked: ${path}`).toBe(true)
      }

      const mustAllow = [
        '.env.example',
        '.env.assistant.example',
        '.env.template',
        '.env.sample',
        'lib/commerce/types.ts',
        '.fast/ports/foo/Cargo.toml',
      ]
      for (const path of mustAllow) {
        expect(isBlockedTrackedPath(path), `Expected allowed: ${path}`).toBe(false)
      }
    })

    it('keeps required secret and artifact patterns in .gitignore', () => {
      const gitignore = readFileSync('.gitignore', 'utf8')
      expect(findMissingGitignoreEntries(gitignore)).toEqual([])
    })
  })
})
