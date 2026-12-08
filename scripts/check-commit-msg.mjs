#!/usr/bin/env node
/**
 * Mechanically enforces TechStore conventional commit subject rules:
 *   <type>(<scope>): <imperative lowercase summary>
 *   - max 72 chars, no trailing period
 * Usage:
 *   node scripts/check-commit-msg.mjs "<subject>"
 *   node scripts/check-commit-msg.mjs --file <path>
 *   node scripts/check-commit-msg.mjs --head
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

export const ALLOWED_TYPES = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
]

const SUBJECT_RE = new RegExp(
  `^(?:${ALLOWED_TYPES.join('|')})\\([a-z0-9][a-z0-9._/-]*\\):\\s+(?![A-Z])\\S`,
)

export function validateCommitSubject(raw) {
  const subject = String(raw ?? '').split(/\r?\n/, 1)[0].trim()
  const errors = []
  if (!subject) {
    return ['commit subject is empty']
  }
  if (/^(Merge |Revert ")/.test(subject)) {
    return []
  }
  if (subject.length > 72) {
    errors.push(`subject exceeds 72 chars (${subject.length})`)
  }
  if (subject.endsWith('.')) {
    errors.push('subject must not end with a trailing period')
  }
  if (!SUBJECT_RE.test(subject)) {
    errors.push(
      `subject must match <type>(<scope>): <lowercase summary> with type in [${ALLOWED_TYPES.join(', ')}]`,
    )
  }
  return errors
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2)
  let subject = ''
  if (args[0] === '--file' && args[1]) {
    subject = readFileSync(args[1], 'utf8')
  } else if (args[0] === '--head' || args.length === 0) {
    subject = execFileSync('git', ['log', '-1', '--pretty=%s'], { encoding: 'utf8' })
  } else {
    subject = args.join(' ')
  }
  const errors = validateCommitSubject(subject)
  if (errors.length) {
    console.error(`Commit message check failed for "${subject.trim()}":\n- ${errors.join('\n- ')}`)
    process.exit(1)
  }
  console.log(`Commit message check passed: ${subject.trim()}`)
}
