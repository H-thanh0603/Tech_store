import { describe, expect, it } from 'vitest'

import { validateCommitSubject } from '@/scripts/check-commit-msg.mjs'

describe('conventional commit check (scripts/check-commit-msg.mjs)', () => {
  it('accepts valid conventional commit subjects', () => {
    expect(validateCommitSubject('feat(catalog): add laptop finder candidates')).toEqual([])
    expect(validateCommitSubject('fix(ci): enforce migration search_path in tests')).toEqual([])
    expect(validateCommitSubject('chore(hygiene): remove dead markdown docs')).toEqual([])
    expect(validateCommitSubject('Merge branch main into feat/launch')).toEqual([])
    expect(validateCommitSubject('Revert "feat(admin): old change"')).toEqual([])
  })

  it('rejects malformed, uppercase, over-long, or period-terminated subjects', () => {
    expect(validateCommitSubject('Update stuff')).not.toEqual([])
    expect(validateCommitSubject('feat(admin): Uppercase summary')).not.toEqual([])
    expect(validateCommitSubject('feat(admin): trailing period.')).not.toEqual([])
    expect(validateCommitSubject(`feat(admin): ${'a'.repeat(65)}`)).not.toEqual([])
    expect(validateCommitSubject('unknown(scope): bad type')).not.toEqual([])
  })
})
