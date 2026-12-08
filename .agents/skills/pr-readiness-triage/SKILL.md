---
name: pr-readiness-triage
description: End-to-end procedure, cross-file reconciliation checks, artifact contracts, and deterministic verification for GitHub PR readiness audits, split-commit hygiene, and CI failure triage.
---

# PR Readiness Audit, Split-Commit Hygiene & CI Triage

Select the mode that matches the workspace before reading files or running checks:

- **Mode A — Live repository PR/CI session** (no `input/` snapshot directory): run `git status --porcelain=v1 -b`, inspect `.github/workflows/ci.yml`, `.gitignore`, `git log -n 10 --oneline`, and `gh run view <id> --log-failed` (when triaging a CI run). Verify locally with `npm run security:check` and `node scripts/check-commit-msg.mjs "<subject>"`. Do **not** invoke `verify_pr_audit.py` in live mode unless snapshot `input/` and `output/` artifacts are requested.
- **Mode B — Snapshot audit (`input/` -> `output/`)**: follow Steps 1–4 below. Do not hand-roll inline verification scripts; run `python3 .agents/scripts/verify_pr_audit.py` directly (do not read the script unless debugging a script error).

## 1. Bounded Evidence Intake (Mode B Snapshot)
- Read all snapshot files under `input/` in one batched turn (`input/ci.yml`, `input/dependabot.yml`, `input/gitignore.txt`, `input/recent_commits.txt`, `input/git_status_sample.txt`, `input/ci_failure_log.txt`).
- Once every file under `input/` is read, evidence intake is complete; do not run shell discovery or live git commands against the workspace.

## 2. Cross-File Reconciliations (Before Drafting)
Perform these four reconciliations before writing deliverables (use live repo equivalents in Mode A):

1. **Working tree vs. `.gitignore` (Hygiene Gap Check)**
   - Classify every path in `input/git_status_sample.txt` (or `git status`) as committable or blocked (`secret`, `session_dump`, `build_artifact`, `native_binary`) against the shared policy in `scripts/blocked-paths.json`.
   - Cross-check every blocked path against `input/gitignore.txt` (or `.gitignore`). Explicitly flag any blocked artifact or binary directory missing from that ignore file in both `blocked_files[].reason` and `## Hygiene & Rollback`, noting explicit per-file staging (never `git add .`) and the needed `.gitignore` update.

2. **CI failure log vs. working tree (Untracked / Uncommitted Root-Cause Check)**
   - For every file path mentioned in `input/ci_failure_log.txt` (or failed CI log), check its working-tree status (`??` untracked, ` M` locally modified, or already committed).
   - If a file expected by CI (such as a Supabase migration) is untracked (`??`) locally, its absence from the pushed PR branch is the immediate reason CI could not see it. Never assert as fact that an uninspected file's body omits code; instead instruct reading the untracked file to confirm its definition/grants, verifying locally, and committing it.
   - For `fast-ports` source hash mismatches, reconcile the locally modified TypeScript source (` M`) against untracked/modified `.fast/state.json` and `.fast/ports/**`. Sync the Rust port and refresh the recorded source hash without inventing unverified CLI subcommands.

3. **CI failure log vs. `ci.yml` (Step Mapping, Env Setup & Masked Steps)**
   - Map each failure to the exact YAML job ID (`jobs.<id>`) and exact step from `ci.yml`. Note that unnamed `run:` steps appear in logs prefixed with `Run ` (e.g., `Run npm run type-check`); cite the log header and the underlying `run:` command.
   - Preserve every required bootstrap and environment-variable export from `ci.yml` (such as `supabase start`, `supabase db reset --yes`, `eval "$(supabase status -o env)"` exporting `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) in BOTH the local reproduction command and the post-fix verification command.
   - Call out downstream steps masked by an earlier non-zero exit (and cross-job dependencies, e.g., a failing `type-check` in `app` masking `npm run schema:check` or a failing schema contract check masking `supabase db lint` and `supabase test db`).

4. **Commit Grouping, Bisection Order & Rollback**
   - Group committable files by functional domain: keep DB migrations atomic with the application code that queries them, and keep Rust port crates (`Cargo.toml`, `Cargo.lock`, `src/lib.rs`), `.fast/state.json`, and workload scripts grouped cleanly.
   - Order commits for clean `git bisect`: repo ignore/lint/package hygiene first, application + migration + Rust port commits next, and `.github/workflows/ci.yml` changes last so every preceding commit satisfies CI gates.
   - Match conventional format (`scripts/check-commit-msg.mjs`): `<type>(<scope>): <imperative summary>`, max 72 chars, lowercase summary, no trailing period.

## 3. Write All Deliverables Together (Mode B Snapshot)
Write all three deliverables in one batched pass, strictly preserving requested shapes:

- **`output/pr_plan.json`**:
  - Exact 7 top-level keys (`branch`, `base_branch`, `commits`, `blocked_files`, `ci_jobs`, `gh_pr_command`, `rollback`), exact inner keys (`commits[]`: `message`, `files`, `rationale`; `blocked_files[]`: `path`, `category`, `reason`).
  - Exact 1-to-1 partition of every path in `input/git_status_sample.txt` across `commits[].files` and `blocked_files[].path` (zero duplicates, omissions, or invented paths).
  - `gh_pr_command` must be a safe `gh pr create --base main --draft ...` command (note any existing PR number from `input/ci_failure_log.txt` in `pr_body.md`).
  - `rollback` must use only reversible commands (no `git push --force`, `git reset --hard`, `git clean -fd`, `git branch -D`) covering branch-level `git revert` plus post-merge revert on `main` (squash `git revert <sha>` and merge commit `git revert -m 1 <merge-sha>`).
- **`output/pr_body.md`** (strictly under 400 words):
  - Exact 4 sections: `## Summary`, `## Changes`, `## CI Verification Matrix`, `## Hygiene & Rollback`.
  - `## Changes` mirrors the commit groupings in `output/pr_plan.json`.
  - `## CI Verification Matrix` is a Markdown table citing exact job IDs and verbatim key commands from `input/ci.yml` (including local Supabase bootstrap and blocking prod CVE vs. informational dev `npm audit` gates when present).
  - `## Hygiene & Rollback` lists every blocked path from `output/pr_plan.json`, calls out any `.gitignore` gaps + explicit file staging, gives reversible git rollback commands, and notes that reverting a committed Supabase migration in git does not undo an already-applied Postgres migration (a compensating forward migration is required post-deploy).
- **`output/ci_triage.md`**:
  - Covers every failure in `input/ci_failure_log.txt` with exact job ID, exact step from `input/ci.yml`, 1–2 sentence cross-file root cause, exact local reproduction command, and concrete verifiable fix steps with full env setup.

## 4. Mechanical Verification & Bounded Recovery
- **Mode B Snapshot:** Run `python3 .agents/scripts/verify_pr_audit.py`
  - Exit code `0`: complete.
  - Exit code `1` (schema/partition/citation failure): edit only the reported artifact(s) and re-run once (max 2 verification runs).
  - Exit code `2` (missing file) or environment error: verify the path once; if genuinely absent or blocked, report the exact blocker and stop without blind retries.
- **Mode A Live repo:** Run `npm run security:check`, `node scripts/check-commit-msg.mjs --head`, and any changed-domain checks (`npm run lint`, `npm run type-check`, `npm test -- --run`).
