import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const policy = JSON.parse(
  readFileSync(fileURLToPath(new URL('./blocked-paths.json', import.meta.url)), 'utf8'),
)

export const FORBIDDEN_PATH_PATTERNS = policy.forbiddenPathPatterns.map(
  ({ pattern, flags }) => new RegExp(pattern, flags),
)

export const ENV_FILE_RE = new RegExp(policy.envFilePattern.pattern, policy.envFilePattern.flags)
export const ENV_TEMPLATE_RE = new RegExp(
  policy.envTemplatePattern.pattern,
  policy.envTemplatePattern.flags,
)
const secretPattern = '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|(^|[^A-Za-z0-9_])(sb_secret_|sk_live_|ghp_)[A-Za-z0-9_-]{16,}'
export const SECRET_VALUE_RE = new RegExp(secretPattern)

export const REQUIRED_GITIGNORE_ENTRIES = policy.requiredGitignoreEntries

export function isBlockedTrackedPath(file) {
  if (FORBIDDEN_PATH_PATTERNS.some((re) => re.test(file))) return true
  if (ENV_FILE_RE.test(file) && !ENV_TEMPLATE_RE.test(file)) return true
  return false
}

export function findMissingGitignoreEntries(gitignoreContent) {
  const lines = new Set(
    gitignoreContent
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#')),
  )
  return REQUIRED_GITIGNORE_ENTRIES.filter((entry) => !lines.has(entry))
}

export function runSecretHygieneCheck() {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)

  const failures = files.filter((file) => {
    if (isBlockedTrackedPath(file)) return existsSync(file)
    try {
      return SECRET_VALUE_RE.test(readFileSync(file, 'utf8'))
    } catch {
      return false
    }
  })

  // A sanitized worktree can hide a secret still in the index.
  try {
    const indexMatches = execFileSync('git', ['grep', '--cached', '-I', '-l', '-z', '-E', '-e', secretPattern, '--'], { encoding: 'utf8' })
    failures.push(...indexMatches.split('\0').filter(Boolean))
  } catch (error) {
    if (error.status !== 1) throw error
  }

  const missingIgnores = findMissingGitignoreEntries(readFileSync('.gitignore', 'utf8'))
  return { failures: [...new Set(failures)], missingIgnores }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { failures, missingIgnores } = runSecretHygieneCheck()
  if (failures.length || missingIgnores.length) {
    if (failures.length) {
      console.error(`Secret/artifact hygiene check failed for tracked files: ${failures.join(', ')}`)
    }
    if (missingIgnores.length) {
      console.error(`Missing required .gitignore entries: ${missingIgnores.join(', ')}`)
    }
    process.exit(1)
  }
  console.log('Secret hygiene check passed')
}
