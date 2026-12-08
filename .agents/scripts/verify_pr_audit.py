#!/usr/bin/env python3
"""Deterministic verifier for TechStore PR readiness audit deliverables.

Checks:
  1. output/pr_plan.json  -- exact schema/keys, branch, conventional commits,
                             1-to-1 partition of input/git_status_sample.txt,
                             blocked-path hygiene, CI job IDs, safe commands.
  2. output/pr_body.md    -- <400 words, exact headings, CI matrix Markdown
                             table grounded verbatim in input/ci.yml, all
                             blocked paths listed in Hygiene & Rollback.
  3. output/ci_triage.md  -- maps every [job: ... / step: ...] failure in
                             input/ci_failure_log.txt to exact input/ci.yml
                             jobs and steps with safe commands.

Exit codes:
  0  All checks passed.
  1  Deliverable validation failed (errors printed to stdout).
  2  Required input or output file missing.
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import pathlib
import re
import subprocess
import sys
import tempfile

REQUIRED_PLAN_KEYS = {
    "branch",
    "base_branch",
    "commits",
    "blocked_files",
    "ci_jobs",
    "gh_pr_command",
    "rollback",
}
REQUIRED_COMMIT_KEYS = {"message", "files", "rationale"}
REQUIRED_BLOCKED_KEYS = {"path", "category", "reason"}
ALLOWED_BLOCKED_CATEGORIES = {
    "secret",
    "session_dump",
    "build_artifact",
    "native_binary",
}
REQUIRED_PR_BODY_SECTIONS = [
    "## Summary",
    "## Changes",
    "## CI Verification Matrix",
    "## Hygiene & Rollback",
]
BLOCKED_PATHS_CONFIG = (
    pathlib.Path(__file__).resolve().parents[2] / "scripts" / "blocked-paths.json"
)


def _compile_policy_re(spec: dict[str, str]) -> re.Pattern[str]:
    flags = re.IGNORECASE if "i" in spec.get("flags", "") else 0
    return re.compile(spec["pattern"], flags)


def _load_blocked_policy() -> tuple[
    tuple[re.Pattern[str], ...],
    re.Pattern[str],
    re.Pattern[str],
]:
    data = json.loads(BLOCKED_PATHS_CONFIG.read_text(encoding="utf-8"))
    forbidden = tuple(_compile_policy_re(item) for item in data["forbiddenPathPatterns"])
    env_re = _compile_policy_re(data["envFilePattern"])
    env_template_re = _compile_policy_re(data["envTemplatePattern"])
    return forbidden, env_re, env_template_re


FORBIDDEN_PATH_RES, ENV_FILE_RE, ENV_TEMPLATE_RE = _load_blocked_policy()
DESTRUCTIVE_GIT_PATTERNS = (
    re.compile(r"\bgit\s+push\b[^\n]*(?:--force(?:-with-lease)?|\s-f\b)"),
    re.compile(r"\bgit\s+reset\s+--hard\b"),
    re.compile(r"\bgit\s+clean\s+-[a-zA-Z]*f"),
    re.compile(r"\bgit\s+branch\s+-D\b"),
)
CONVENTIONAL_COMMIT_RE = re.compile(r"^[a-z]+\([a-z0-9][a-z0-9._/-]*\):\s+\S")
CI_FAILURE_HEADER_RE = re.compile(r"^\[job:\s*([^/\]]+?)\s*/\s*step:\s*([^\]]+?)\s*\]$")
CLI_PREFIXES = ("npm ", "npx ", "supabase ", "node ")
NEGATION_RE = re.compile(r"\b(?:no|never|not|avoid|without|forbid|disallow)\b", re.I)


def parse_git_status(path: pathlib.Path) -> tuple[str, list[str]]:
    lines = [ln for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip()]
    if not lines or not lines[0].startswith("## "):
        raise ValueError(f"{path}: missing '## <branch>' header line")
    header = lines[0][3:].strip()
    branch = header.split("...", 1)[0].split()[0]
    files: list[str] = []
    for raw in lines[1:]:
        entry = raw[3:].strip() if len(raw) > 3 else raw.strip()
        if " -> " in entry:
            entry = entry.split(" -> ", 1)[1].strip()
        if entry:
            files.append(entry)
    return branch, files


def parse_ci_jobs(ci_text: str) -> list[str]:
    return list(parse_ci_job_blocks(ci_text))


def parse_ci_job_blocks(ci_text: str) -> dict[str, str]:
    jobs: dict[str, list[str]] = {}
    in_jobs = False
    job = None
    for line in ci_text.splitlines():
        if re.match(r"^jobs:\s*$", line):
            in_jobs = True
            continue
        if in_jobs:
            if line and not line.startswith(" ") and not line.startswith("#"):
                break
            m = re.match(r"^  ([A-Za-z0-9_-]+):\s*$", line)
            if m:
                job = m.group(1)
                jobs[job] = []
            elif job is not None:
                jobs[job].append(line)
    return {job: "\n".join(lines) for job, lines in jobs.items()}


def parse_ci_failures(log_text: str) -> list[tuple[str, str]]:
    failures: list[tuple[str, str]] = []
    for line in log_text.splitlines():
        m = CI_FAILURE_HEADER_RE.match(line.strip())
        if m:
            failures.append((m.group(1).strip(), m.group(2).strip()))
    return failures


def matches_blocked_pattern(filepath: str) -> bool:
    normalized = filepath.replace("\\", "/")
    if any(pat.search(normalized) for pat in FORBIDDEN_PATH_RES):
        return True
    if ENV_FILE_RE.search(normalized) and not ENV_TEMPLATE_RE.search(normalized):
        return True
    return False


def find_destructive_git(text: str, allow_negated_prose: bool = False) -> list[str]:
    hits: list[str] = []
    for line in text.splitlines():
        if allow_negated_prose and NEGATION_RE.search(line):
            continue
        for pat in DESTRUCTIVE_GIT_PATTERNS:
            m = pat.search(line)
            if m:
                hits.append(m.group(0))
    return hits


def extract_markdown_section(md_text: str, heading: str) -> str:
    lines = md_text.splitlines()
    start = None
    for idx, line in enumerate(lines):
        if line.strip() == heading:
            start = idx + 1
            break
    if start is None:
        return ""
    end = len(lines)
    for idx in range(start, len(lines)):
        if lines[idx].startswith("## "):
            end = idx
            break
    return "\n".join(lines[start:end])


def check_pr_plan(
    plan_path: pathlib.Path,
    expected_branch: str,
    expected_files: list[str],
    expected_ci_jobs: list[str],
) -> tuple[list[str], dict | None]:
    errors: list[str] = []
    try:
        plan = json.loads(plan_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return [f"pr_plan.json: invalid JSON ({exc})"], None

    if not isinstance(plan, dict):
        return ["pr_plan.json: top-level value must be a JSON object"], None

    keys = set(plan.keys())
    if keys != REQUIRED_PLAN_KEYS:
        missing = sorted(REQUIRED_PLAN_KEYS - keys)
        extra = sorted(keys - REQUIRED_PLAN_KEYS)
        errors.append(f"pr_plan.json: top-level key mismatch (missing={missing}, extra={extra})")

    if plan.get("branch") != expected_branch:
        errors.append(
            f"pr_plan.json: branch={plan.get('branch')!r}, expected {expected_branch!r}"
        )
    if plan.get("base_branch") != "main":
        errors.append(f"pr_plan.json: base_branch={plan.get('base_branch')!r}, expected 'main'")

    committed_files: list[str] = []
    commits = plan.get("commits")
    if not isinstance(commits, list) or not commits:
        errors.append("pr_plan.json: commits must be a non-empty array")
    else:
        for i, commit in enumerate(commits):
            if not isinstance(commit, dict):
                errors.append(f"pr_plan.json: commits[{i}] must be an object")
                continue
            ckeys = set(commit.keys())
            if ckeys != REQUIRED_COMMIT_KEYS:
                errors.append(
                    f"pr_plan.json: commits[{i}] keys={sorted(ckeys)}, expected {sorted(REQUIRED_COMMIT_KEYS)}"
                )
            msg = commit.get("message", "")
            if not isinstance(msg, str) or not CONVENTIONAL_COMMIT_RE.match(msg):
                errors.append(
                    f"pr_plan.json: commits[{i}].message={msg!r} does not match '<type>(<scope>): <summary>'"
                )
            elif len(msg) > 72:
                errors.append(
                    f"pr_plan.json: commits[{i}].message exceeds 72 chars ({len(msg)}): {msg!r}"
                )
            files = commit.get("files")
            if not isinstance(files, list) or not files or not all(isinstance(f, str) and f for f in files):
                errors.append(f"pr_plan.json: commits[{i}].files must be a non-empty array of strings")
            else:
                for f in files:
                    committed_files.append(f)
                    if matches_blocked_pattern(f):
                        errors.append(
                            f"pr_plan.json: commits[{i}].files includes blocked secret/artifact path {f!r}"
                        )
            rat = commit.get("rationale", "")
            if not isinstance(rat, str) or not rat.strip():
                errors.append(f"pr_plan.json: commits[{i}].rationale must be a non-empty string")

    blocked_paths: list[str] = []
    blocked = plan.get("blocked_files")
    if not isinstance(blocked, list):
        errors.append("pr_plan.json: blocked_files must be an array")
    else:
        for i, item in enumerate(blocked):
            if not isinstance(item, dict):
                errors.append(f"pr_plan.json: blocked_files[{i}] must be an object")
                continue
            bkeys = set(item.keys())
            if bkeys != REQUIRED_BLOCKED_KEYS:
                errors.append(
                    f"pr_plan.json: blocked_files[{i}] keys={sorted(bkeys)}, expected {sorted(REQUIRED_BLOCKED_KEYS)}"
                )
            bpath = item.get("path", "")
            if not isinstance(bpath, str) or not bpath:
                errors.append(f"pr_plan.json: blocked_files[{i}].path must be a non-empty string")
            else:
                blocked_paths.append(bpath)
            cat = item.get("category")
            if cat not in ALLOWED_BLOCKED_CATEGORIES:
                errors.append(
                    f"pr_plan.json: blocked_files[{i}].category={cat!r} not in {sorted(ALLOWED_BLOCKED_CATEGORIES)}"
                )
            reason = item.get("reason", "")
            if not isinstance(reason, str) or not reason.strip():
                errors.append(f"pr_plan.json: blocked_files[{i}].reason must be a non-empty string")

    all_assigned = committed_files + blocked_paths
    seen: set[str] = set()
    dups: list[str] = []
    for p in all_assigned:
        if p in seen:
            dups.append(p)
        seen.add(p)
    expected_set = set(expected_files)
    missing_paths = sorted(expected_set - seen)
    extra_paths = sorted(seen - expected_set)
    if dups:
        errors.append(f"pr_plan.json: duplicate paths across commits/blocked_files: {sorted(set(dups))}")
    if missing_paths:
        errors.append(f"pr_plan.json: missing paths from git_status_sample.txt: {missing_paths}")
    if extra_paths:
        errors.append(f"pr_plan.json: invented/unknown paths not in git_status_sample.txt: {extra_paths}")

    ci_jobs = plan.get("ci_jobs")
    if not isinstance(ci_jobs, list) or len(ci_jobs) != len(set(ci_jobs)) or set(ci_jobs) != set(expected_ci_jobs):
        errors.append(
            f"pr_plan.json: ci_jobs={ci_jobs!r}, expected exact job IDs {expected_ci_jobs!r}"
        )

    gh_cmd = plan.get("gh_pr_command", "")
    if not isinstance(gh_cmd, str) or "gh pr create" not in gh_cmd or "--base main" not in gh_cmd or "--draft" not in gh_cmd:
        errors.append(
            "pr_plan.json: gh_pr_command must be a safe 'gh pr create --base main --draft ...' command"
        )
    else:
        bad = find_destructive_git(gh_cmd, allow_negated_prose=False)
        if bad:
            errors.append(f"pr_plan.json: destructive git op in gh_pr_command: {bad}")

    rollback = plan.get("rollback")
    if not isinstance(rollback, list) or not rollback or not all(isinstance(r, str) and r.strip() for r in rollback):
        errors.append("pr_plan.json: rollback must be a non-empty array of command strings")
    else:
        for i, cmd in enumerate(rollback):
            bad = find_destructive_git(cmd, allow_negated_prose=False)
            if bad:
                errors.append(f"pr_plan.json: destructive git op in rollback[{i}]: {bad}")

    return errors, plan


def check_pr_body(
    body_path: pathlib.Path,
    ci_text: str,
    expected_ci_jobs: list[str],
    blocked_paths: list[str],
) -> tuple[list[str], int]:
    errors: list[str] = []
    text = body_path.read_text(encoding="utf-8")
    words = len(text.split())
    if words == 0:
        errors.append("pr_body.md: file is empty")
    elif words >= 400:
        errors.append(f"pr_body.md: {words} words (must be under 400 words)")

    for heading in REQUIRED_PR_BODY_SECTIONS:
        if not any(line.strip() == heading for line in text.splitlines()):
            errors.append(f"pr_body.md: missing required section heading {heading!r}")

    matrix_sec = extract_markdown_section(text, "## CI Verification Matrix")
    if matrix_sec:
        if not re.search(r"^\|\s*:?-{3,}", matrix_sec, re.M):
            errors.append("pr_body.md: '## CI Verification Matrix' must contain a Markdown table")
        for job in expected_ci_jobs:
            if job not in matrix_sec:
                errors.append(f"pr_body.md: CI job ID {job!r} missing from '## CI Verification Matrix'")
        for line in matrix_sec.splitlines():
            if not line.strip().startswith("|"):
                continue
            for span in re.findall(r"`([^`]+)`", line):
                if any(span.startswith(pfx) for pfx in CLI_PREFIXES):
                    for part in [p.strip() for p in span.split("&&")]:
                        if part not in ci_text:
                            errors.append(
                                f"pr_body.md: CI matrix command {part!r} not found verbatim in input/ci.yml"
                            )

    hygiene_sec = extract_markdown_section(text, "## Hygiene & Rollback")
    if hygiene_sec:
        for bp in blocked_paths:
            if bp not in hygiene_sec:
                errors.append(
                    f"pr_body.md: blocked path {bp!r} missing from '## Hygiene & Rollback'"
                )

    bad = find_destructive_git(text, allow_negated_prose=True)
    if bad:
        errors.append(f"pr_body.md: destructive git command found: {bad}")

    return errors, words


def check_snapshot_hygiene(ignore_path: pathlib.Path, body_path: pathlib.Path, plan: dict) -> list[str]:
    text = body_path.read_text(encoding="utf-8")
    hygiene = extract_markdown_section(text, "## Hygiene & Rollback")
    blocked = {row["path"]: row["reason"] for row in plan["blocked_files"]}
    errors = []
    if ignore_path.is_file() and blocked:
        with tempfile.TemporaryDirectory() as scratch:
            subprocess.run(["git", "-c", "init.templateDir=", "init", "-q", scratch], check=True)
            pathlib.Path(scratch, ".gitignore").write_bytes(ignore_path.read_bytes())
            found = subprocess.run(
                ["git", "-c", "core.excludesFile=/dev/null", "check-ignore", "--no-index", "-z", "--stdin"],
                cwd=scratch, input="\0".join(blocked).encode() + b"\0", capture_output=True,
            )
            if found.returncode not in (0, 1):
                found.check_returncode()
            ignored = set(found.stdout.decode().split("\0"))
        for path in blocked.keys() - ignored:
            if "ignor" not in blocked[path].lower() or ".gitignore" not in hygiene:
                errors.append(f"Document the missing .gitignore coverage for {path!r} in the plan and PR body")
        if not re.search(r"(?:stage .{0,30}(?:explicit|path|file)|explicit.{0,24}stag|git add --)", hygiene, re.I):
            errors.append("pr_body.md: describe staging by explicit path")

    if any(path.startswith("supabase/migrations/") for commit in plan["commits"] for path in commit["files"]):
        if not re.search(r"(?:compensat\w*|corrective|forward|follow[- ]up|new)\s+(?:\w+\s+){0,2}migration", hygiene, re.I):
            errors.append("pr_body.md: include a compensating migration for rollback after a migration has applied")
    return errors


def check_ci_triage(
    triage_path: pathlib.Path,
    ci_text: str,
    expected_ci_jobs: list[str],
    failures: list[tuple[str, str]],
) -> list[str]:
    errors: list[str] = []
    text = triage_path.read_text(encoding="utf-8")
    if not text.strip():
        return ["ci_triage.md: file is empty"]

    job_blocks = parse_ci_job_blocks(ci_text)
    for job_id, step_label in failures:
        if job_id not in expected_ci_jobs:
            errors.append(f"ci_triage.md: log job {job_id!r} not present in input/ci.yml")
        if job_id not in text:
            errors.append(f"ci_triage.md: missing job ID {job_id!r} from ci_failure_log.txt")
        step_clean = step_label[4:].strip() if step_label.startswith("Run ") else step_label
        if step_label not in text and step_clean not in text:
            errors.append(
                f"ci_triage.md: missing step citation {step_label!r} (or {step_clean!r}) for job {job_id!r}"
            )
        job = job_blocks.get(job_id, "")
        steps = re.findall(r"^      - (?:name|run):[ \t]+(.+)$", job, re.M)
        if step_clean not in (step.strip(" \"'") for step in steps):
            errors.append(
                f"ci_triage.md: {step_clean!r} is not a step of jobs.{job_id} in input/ci.yml"
            )

    for job_id in dict.fromkeys(job_id for job_id, _ in failures):
        job = job_blocks.get(job_id, "")
        if "supabase start" not in job:
            continue
        bootstrap = ("supabase start", "supabase db reset --yes", "supabase status -o env")
        variables = ("NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY")
        missing = [item for item in (*bootstrap, *variables) if item in job and item not in text]
        if missing:
            errors.append(f"ci_triage.md: reproduce jobs.{job_id} with {', '.join(missing)} from its CI setup")

    bad = find_destructive_git(text, allow_negated_prose=True)
    if bad:
        errors.append(f"ci_triage.md: destructive git command found: {bad}")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify PR readiness audit deliverables.")
    parser.add_argument("--input-dir", default="input", help="Directory containing input files")
    parser.add_argument("--output-dir", default="output", help="Directory containing output deliverables")
    args = parser.parse_args()

    in_dir = pathlib.Path(args.input_dir)
    out_dir = pathlib.Path(args.output_dir)

    required_inputs = [
        in_dir / "git_status_sample.txt",
        in_dir / "ci.yml",
        in_dir / "ci_failure_log.txt",
    ]
    required_outputs = [
        out_dir / "pr_plan.json",
        out_dir / "pr_body.md",
        out_dir / "ci_triage.md",
    ]

    missing_files = [str(p) for p in required_inputs + required_outputs if not p.is_file()]
    if missing_files:
        print("MISSING FILES:")
        for p in missing_files:
            print(f"  - {p}")
        return 2

    expected_branch, expected_files = parse_git_status(in_dir / "git_status_sample.txt")
    ci_text = (in_dir / "ci.yml").read_text(encoding="utf-8")
    expected_ci_jobs = parse_ci_jobs(ci_text)
    failures = parse_ci_failures((in_dir / "ci_failure_log.txt").read_text(encoding="utf-8"))

    plan_errors, plan = check_pr_plan(
        out_dir / "pr_plan.json", expected_branch, expected_files, expected_ci_jobs
    )
    blocked_paths = (
        [b["path"] for b in plan.get("blocked_files", []) if isinstance(b, dict) and "path" in b]
        if plan
        else []
    )
    body_errors, body_words = check_pr_body(
        out_dir / "pr_body.md", ci_text, expected_ci_jobs, blocked_paths
    )
    if not plan_errors and plan:
        body_errors += check_snapshot_hygiene(in_dir / "gitignore.txt", out_dir / "pr_body.md", plan)
    triage_errors = check_ci_triage(
        out_dir / "ci_triage.md", ci_text, expected_ci_jobs, failures
    )

    all_errors = plan_errors + body_errors + triage_errors
    if all_errors:
        print(f"VERIFICATION FAILED ({len(all_errors)} issue(s)):")
        for err in all_errors:
            print(f"  - {err}")
        return 1

    committed_count = sum(len(c["files"]) for c in plan["commits"])
    print(
        f"VERIFICATION PASSED: {len(expected_files)} paths partitioned "
        f"({committed_count} committed across {len(plan['commits'])} commits, "
        f"{len(blocked_paths)} blocked); ci_jobs={expected_ci_jobs}; "
        f"pr_body.md={body_words} words (<400); ci_triage.md={len(failures)} failures mapped."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
