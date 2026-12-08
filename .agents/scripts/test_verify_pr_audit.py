import pathlib
import tempfile
import unittest

from verify_pr_audit import (
    check_ci_triage,
    check_snapshot_hygiene,
    matches_blocked_pattern,
    parse_ci_jobs,
)


CI = """jobs:
  app:
    steps:
      - run: npm run type-check
  database:
    steps:
      - run: supabase start
      - run: supabase db reset --yes
      - name: Check schema contract
        run: |
          eval "$(supabase status -o env)"
          NEXT_PUBLIC_SUPABASE_URL="$API_URL" node scripts/check-schema-contract.mjs
"""


class AuditVerifierTests(unittest.TestCase):
    def check_triage(self, text, failure):
        with tempfile.TemporaryDirectory() as directory:
            path = pathlib.Path(directory) / "ci_triage.md"
            path.write_text(text, encoding="utf-8")
            return check_ci_triage(path, CI, parse_ci_jobs(CI), [failure])

    def test_step_must_belong_to_the_failed_job(self):
        self.assertFalse(self.check_triage("app: npm run type-check", ("app", "Run npm run type-check")))
        errors = self.check_triage("database: npm run type-check", ("database", "Run npm run type-check"))
        self.assertTrue(any("not a step of jobs.database" in error for error in errors))

    def test_reproduction_includes_ci_environment(self):
        failure = ("database", "Check schema contract")
        commands = "database: Check schema contract\nsupabase start\nsupabase db reset --yes\nsupabase status -o env"
        errors = self.check_triage(commands, failure)
        self.assertTrue(any("NEXT_PUBLIC_SUPABASE_URL" in error for error in errors))
        self.assertFalse(self.check_triage(commands + '\nNEXT_PUBLIC_SUPABASE_URL="$API_URL"', failure))

    def test_snapshot_hygiene_reports_unignored_builds_and_schema_rollback(self):
        with tempfile.TemporaryDirectory() as directory:
            ignore = pathlib.Path(directory, "gitignore.txt")
            body = pathlib.Path(directory, "pr_body.md")
            ignore.write_text(".env*\n", encoding="utf-8")
            body.write_text("## Hygiene & Rollback\nRun git revert.\n", encoding="utf-8")
            plan = {
                "blocked_files": [{"path": ".fast/lib/native.node", "reason": "Build artifact"}],
                "commits": [{"files": ["supabase/migrations/202601010001_schema.sql"]}],
            }
            self.assertEqual(len(check_snapshot_hygiene(ignore, body, plan)), 3)
            plan["blocked_files"][0]["reason"] = "Build artifact missing from .gitignore"
            body.write_text(
                "## Hygiene & Rollback\nAdd .fast/lib/ to .gitignore. Stage each path.\n"
                "Run git revert for code and a compensating forward migration for applied SQL.\n",
                encoding="utf-8",
            )
            self.assertEqual(check_snapshot_hygiene(ignore, body, plan), [])

    def test_blocked_paths_match_shared_policy(self):
        must_block = [
            ".env",
            ".env.local",
            ".env.assistant",
            ".env.local.bak",
            "backup.bak",
            "admin-storage-state.json",
            "test-results/.admin-auth.json",
            "recovery-codes.txt",
            ".admin-e2e-mfa-secret",
            "deploy-secrets.txt",
            "_vercel_deploy.json",
            "_deploy_state.json",
            ".fast/target/release/libfoo.so",
            ".fast/lib/fencing.node",
            ".fast/cpuprof/cpu.001.cpuprofile",
            ".fast/backup.lock",
            ".harness2/runs/run1/out.json",
            ".qoder/settings.local.json",
            ".claude/settings.local.json",
            ".impeccable/hook.cache.json",
        ]
        for path in must_block:
            self.assertTrue(matches_blocked_pattern(path), f"expected blocked: {path}")

        must_allow = [
            ".env.example",
            ".env.assistant.example",
            ".env.template",
            ".env.sample",
            "lib/commerce/types.ts",
            ".fast/ports/foo/Cargo.toml",
        ]
        for path in must_allow:
            self.assertFalse(matches_blocked_pattern(path), f"expected allowed: {path}")


if __name__ == "__main__":
    unittest.main()
