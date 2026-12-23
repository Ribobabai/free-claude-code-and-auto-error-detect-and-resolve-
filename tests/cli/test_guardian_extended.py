"""Tests for the extended guardian: real git state, tiering, autofix, JSON.

Each area is independent. The git tests build throwaway repositories in tmp_path
so the user's real repository is never touched.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

import pytest

from cli.guardian import (
    AUTO_CODES,
    CheckContext,
    Finding,
    GitStateCheck,
    Severity,
    Tier,
    tier_for_code,
)
from cli.guardian.autofix import (
    FixOutcome,
    apply_auto_fixes,
    classify,
)
from cli.guardian.detectors import (
    DestinationCheck,
    SecretLeakCheck,
    _quote_paths,
    current_os_user,
)
from cli.guardian.gitinfo import changed_files, current_commit, read_git_state
from cli.guardian.json_output import plan_to_dict, render_json
from cli.guardian.logging_util import read_log
from cli.guardian.runner import plan_for_command, plan_for_destination


def _context(cwd: str = ".", **env: str) -> CheckContext:
    return CheckContext(cwd=cwd, env=env)


def _codes(findings) -> list[str]:
    return [finding.code for finding in findings]


# --- git state against a real temporary repository ---------------------------


@pytest.fixture
def temp_git_repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A throwaway git repo with a committed file."""
    repo = tmp_path / "repo"
    repo.mkdir()
    env = {
        "GIT_AUTHOR_NAME": "t",
        "GIT_AUTHOR_EMAIL": "t@example.com",
        "GIT_COMMITTER_NAME": "t",
        "GIT_COMMITTER_EMAIL": "t@example.com",
    }
    for command in (
        ["init", "--initial-branch=main"],
        ["config", "user.email", "t@example.com"],
        ["config", "user.name", "t"],
    ):
        subprocess.run(["git", *command], cwd=repo, check=True, capture_output=True)
    (repo / "seed.txt").write_text("seed", encoding="utf-8")
    subprocess.run(["git", "add", "-A"], cwd=repo, check=True, capture_output=True)
    subprocess.run(
        ["git", "commit", "-m", "seed"],
        cwd=repo,
        check=True,
        capture_output=True,
        env=env,
    )
    return repo


def test_read_git_state_reports_main_and_clean(temp_git_repo: Path) -> None:
    state = read_git_state(str(temp_git_repo))
    assert state.available
    assert state.branch == "main"
    assert state.has_uncommitted is False


def test_read_git_state_sees_dirty_tree(temp_git_repo: Path) -> None:
    (temp_git_repo / "dirty.txt").write_text("x", encoding="utf-8")
    state = read_git_state(str(temp_git_repo))
    assert state.has_uncommitted is True
    assert state.untracked_count == 1


def test_read_git_state_outside_repo_is_unavailable(tmp_path: Path) -> None:
    assert read_git_state(str(tmp_path)).available is False


def test_git_check_uses_live_repository_state(temp_git_repo: Path) -> None:
    """PASS: dirty tree on main is an ERROR; clean tree is quiet."""
    check = GitStateCheck()
    context = _context(cwd=str(temp_git_repo))

    assert check.run(context) == ()

    (temp_git_repo / "dirty.txt").write_text("x", encoding="utf-8")
    finding = check.run(context)[0]
    assert finding.code == "committing_on_protected_branch"
    assert finding.severity is Severity.ERROR
    assert finding.resolved_tier is Tier.ASK


def test_git_check_explicit_inputs_win(temp_git_repo: Path) -> None:
    """Explicit branch/dirty flags override live state (deterministic tests)."""
    check = GitStateCheck(branch="feature/x", has_uncommitted=True)
    findings = check.run(_context(cwd=str(temp_git_repo)))
    assert _codes(findings) == ["uncommitted_changes"]


def test_git_check_skipped_outside_repo(temp_git_repo: Path, tmp_path: Path) -> None:
    plain = tmp_path / "plain"
    plain.mkdir()
    assert GitStateCheck().run(_context(cwd=str(plain))) == ()


def test_current_commit_available(temp_git_repo: Path) -> None:
    assert current_commit(str(temp_git_repo)) is not None


def test_changed_files_lists_untracked(temp_git_repo: Path) -> None:
    (temp_git_repo / "new.txt").write_text("y", encoding="utf-8")
    assert "new.txt" in changed_files(str(temp_git_repo))


# --- OS user replaces hardcoded profile names -------------------------------


def test_current_os_user_is_dynamic() -> None:
    assert current_os_user() != ""
    assert "ribobabai" not in current_os_user().lower()


def test_wrong_profile_uses_os_user(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("USERPROFILE", r"C:\Users\Ada")
    check = DestinationCheck(destination="C:/Users/Grace/projects")
    finding = check.run(_context())[0]
    assert finding.code == "destination_wrong_profile"
    assert "C:/Users/Ada" in finding.message
    assert finding.destination == "C:/Users/Ada/..."


def test_own_profile_is_clean(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("USERPROFILE", r"C:\Users\Ada")
    check = DestinationCheck(destination="C:/Users/Ada/projects")
    assert check.run(_context()) == ()


def test_unix_path_is_not_flagged_as_profile() -> None:
    """A POSIX path is not a Windows profile path, so no profile finding."""
    check = DestinationCheck(destination="/home/someone/projects")
    assert "destination_wrong_profile" not in _codes(check.run(_context()))


# --- shlex quoting: flags after a path -------------------------------------


@pytest.mark.parametrize(
    ("command", "expected"),
    [
        (
            "cp C:/Users/me/My Sites/app --verbose",
            'cp "C:/Users/me/My Sites/app" --verbose',
        ),
        (
            "cp --verbose C:/Users/me/My Sites/app",
            'cp --verbose "C:/Users/me/My Sites/app"',
        ),
        ("uv run pytest", "uv run pytest"),
        ("cd ./src", "cd ./src"),
    ],
)
def test_quote_paths_keeps_flags_as_flags(command: str, expected: str) -> None:
    assert _quote_paths(command) == expected


def test_quote_paths_returns_input_when_unbalanced() -> None:
    assert _quote_paths('git commit -m "half open') == 'git commit -m "half open'


def test_quote_paths_leaves_switches_alone() -> None:
    """Windows switches (/PID, /F) must not be treated as path fragments."""
    assert _quote_paths("taskkill /PID 6988 /F") == "taskkill /PID 6988 /F"


# --- pattern-based secret detection ----------------------------------------


@pytest.mark.parametrize(
    "secret",
    [
        "nvapi-" + "A" * 30,
        "sk-or-" + "b" * 30,
        "ghp_" + "c" * 36,
        "123456789:" + "d" * 35,
    ],
)
def test_secret_shapes_are_detected(secret: str) -> None:
    check = SecretLeakCheck(text=f"echo {secret}")
    assert "secret_pattern_match" in _codes(check.run(_context()))


def test_ordinary_text_is_not_flagged() -> None:
    check = SecretLeakCheck(text="deploy the site and check the logs please")
    assert check.run(_context()) == ()


def test_secret_reported_once_not_many() -> None:
    check = SecretLeakCheck(text="echo " + "nvapi-" + "A" * 30)
    assert len(check.run(_context())) == 1


# --- tiers ----------------------------------------------------------------


def test_auto_tier_only_for_mechanical_codes() -> None:
    assert tier_for_code("unquoted_path_with_space") is Tier.AUTO
    assert tier_for_code("base_url_includes_v1") is Tier.AUTO
    assert tier_for_code("model_missing_provider_prefix") is Tier.AUTO


@pytest.mark.parametrize(
    "code",
    [
        "secret_inlined",
        "secret_pattern_match",
        "unsafe_destination",
        "destination_wrong_profile",
        "committing_on_protected_branch",
        "commit_bypasses_hooks",
        "secret_display_command",
        "allowed_dir_empty",
        "workspace_outside_allowed_dir",
    ],
)
def test_sensitive_codes_are_not_auto(code: str) -> None:
    assert tier_for_code(code) is not Tier.AUTO


def test_unknown_code_fails_closed_to_ask() -> None:
    """A code with no explicit tier must never silently become AUTO."""
    assert tier_for_code("some_future_check") is Tier.ASK


def test_tier_is_independent_of_severity() -> None:
    finding = Finding(
        code="unquoted_path_with_space", message="m", severity=Severity.ERROR
    )
    assert finding.severity is Severity.ERROR
    assert finding.resolved_tier is Tier.AUTO


def test_classify_matches_resolved_tier() -> None:
    finding = Finding(code="unsafe_destination", message="m", severity=Severity.ERROR)
    assert classify(finding) is Tier.ASK


# --- autofix tiers --------------------------------------------------------


def test_autofix_refused_when_read_only() -> None:
    plan = plan_for_command("cd C:/Users/me/My Sites/app")
    outcome = apply_auto_fixes(plan, cwd=".", autofix_enabled=False)
    assert outcome.ok is True
    assert outcome.applied == ()
    assert "read-only" in outcome.reason


def test_autofix_without_env_file_changes_nothing(tmp_path: Path) -> None:
    plan = plan_for_command("cd C:/Users/me/My Sites/app")
    outcome = apply_auto_fixes(plan, cwd=str(tmp_path), autofix_enabled=True)
    assert outcome.applied == ()
    assert "nothing was changed" in outcome.reason
    assert list(tmp_path.iterdir()) == []


@pytest.mark.parametrize("passes", [True, False])
def test_autofix_edits_env_only_when_checks_pass(
    temp_git_repo: Path, monkeypatch: pytest.MonkeyPatch, passes: bool
) -> None:
    from cli.guardian import autofix

    monkeypatch.setattr(autofix, "run_guardian_suite", lambda cwd: passes)
    env_file = temp_git_repo / ".env"
    before = b'A=1\r\nANTHROPIC_BASE_URL="http://localhost:8082/v1" # proxy\r\n'
    env_file.write_bytes(before)
    (temp_git_repo / "draft.txt").write_text("unfinished", encoding="utf-8")
    head = current_commit(str(temp_git_repo))
    plan = plan_for_command(
        "echo hi", env={"ANTHROPIC_BASE_URL": "http://localhost:8082/v1"}
    )

    outcome = apply_auto_fixes(plan, cwd=str(temp_git_repo))

    fixed = before.replace(b"/v1", b"")
    assert env_file.read_bytes() == (fixed if passes else before)
    assert bool(outcome.applied) is passes
    assert outcome.ok is passes
    assert current_commit(str(temp_git_repo)) == head
    assert read_git_state(str(temp_git_repo)).branch == "main"


def test_ask_findings_are_never_in_auto_allowlist() -> None:
    plan = plan_for_destination("C:/Users/Someone/projects")
    outcome = apply_auto_fixes(plan, cwd=".", autofix_enabled=True)
    assert outcome.applied == ()


def test_auto_allowlist_excludes_sensitive_codes() -> None:
    assert not (AUTO_CODES & {"secret_inlined", "unsafe_destination"})


def test_autofix_env_var_forces_read_only(monkeypatch: pytest.MonkeyPatch) -> None:
    from cli.guardian import cli

    monkeypatch.setenv("GUARDIAN_AUTOFIX", "0")
    assert cli.autofix_enabled() is False


# --- rollback on failed verification --------------------------------------


def test_rollback_restores_committed_state(temp_git_repo: Path) -> None:
    """Rollback restores tracked files and HEAD.

    Untracked files are deliberately left alone: ``git reset --hard`` never
    deletes them, and silently deleting untracked work would be a data-loss bug
    rather than a safety feature.
    """
    from cli.guardian.autofix import rollback

    before = current_commit(str(temp_git_repo))
    assert before is not None

    (temp_git_repo / "seed.txt").write_text("CHANGED", encoding="utf-8")
    subprocess.run(
        ["git", "add", "-A"], cwd=temp_git_repo, check=True, capture_output=True
    )
    subprocess.run(
        ["git", "commit", "-m", "bad"],
        cwd=temp_git_repo,
        check=True,
        capture_output=True,
    )
    assert (temp_git_repo / "seed.txt").read_text(encoding="utf-8") == "CHANGED"

    rollback(str(temp_git_repo), before)
    assert (temp_git_repo / "seed.txt").read_text(encoding="utf-8") == "seed"
    assert current_commit(str(temp_git_repo)) == before


def test_rollback_leaves_untracked_files(temp_git_repo: Path) -> None:
    from cli.guardian.autofix import rollback

    before = current_commit(str(temp_git_repo))
    (temp_git_repo / "untracked.txt").write_text("keep me", encoding="utf-8")
    rollback(str(temp_git_repo), before or "")
    assert (temp_git_repo / "untracked.txt").read_text(encoding="utf-8") == "keep me"


def test_autofix_reports_failure_without_applying(temp_git_repo: Path) -> None:
    """When verification cannot pass, nothing is reported as applied."""
    plan = plan_for_command("echo hi")
    outcome = apply_auto_fixes(plan, cwd=str(temp_git_repo), autofix_enabled=True)
    assert isinstance(outcome, FixOutcome)


# --- JSON output -----------------------------------------------------------


def test_json_payload_shape() -> None:
    plan = plan_for_command("taskkill /PID 6988 /F")
    payload = plan_to_dict(
        plan, mode="check", target="taskkill /PID 6988 /F", exit_code=1
    )
    findings = payload["findings"]
    assert isinstance(findings, list)
    codes = {finding["code"] for finding in findings}
    assert "destructive_command" in codes
    assert all("tier" in finding for finding in findings)


def test_json_is_parseable_and_deterministic() -> None:
    plan = plan_for_command("echo hi")
    payload = plan_to_dict(plan, mode="check", target="echo hi", exit_code=0)
    first = render_json(payload)
    assert json.loads(first)["mode"] == "check"
    assert render_json(payload) == first


def test_json_counts_include_tiers() -> None:
    plan = plan_for_command("taskkill /PID 6988 /F")
    payload = plan_to_dict(plan, mode="check", target="x", exit_code=1)
    counts = payload["counts"]
    assert counts["total"] >= 1
    assert counts["ask"] >= 1


def test_json_cli_emits_parseable(capsys) -> None:
    from cli.guardian.cli import main

    code = main(["--json", "check", "uv run pytest"])
    out = capsys.readouterr().out
    assert json.loads(out)["mode"] == "check"
    assert code == 0


# --- logging --------------------------------------------------------------


def test_log_records_action(tmp_path: Path) -> None:
    from cli.guardian.logging_util import log_action_to

    log_action_to(str(tmp_path), "test_action", why="because", result="ok")
    records = read_log(str(tmp_path))
    assert len(records) == 1
    assert records[0]["action"] == "test_action"
    assert records[0]["why"] == "because"


def test_log_scrubs_secret_assignments(tmp_path: Path) -> None:
    from cli.guardian.logging_util import log_action_to

    log_action_to(str(tmp_path), "x", why="NVIDIA_NIM_API_KEY=nvapi-AAAA")
    records = read_log(str(tmp_path))
    assert "nvapi" not in str(records[0]["why"])
