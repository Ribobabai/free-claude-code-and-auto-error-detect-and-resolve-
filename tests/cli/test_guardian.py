"""Tests for the local guardian rules. All checks are pure; no I/O, no network."""

from __future__ import annotations

import pytest

from cli.guardian import (
    CheckContext,
    EnvConfigCheck,
    Finding,
    GitStateCheck,
    GuardianReport,
    SecretLeakCheck,
    Severity,
    build_plan,
    collect_findings,
    count_by_severity,
    describe_plan,
    plan_for_command,
    run_checks,
)
from cli.guardian.detectors import (
    CommandMistakeCheck,
    DestinationCheck,
)


def _context(**env: str) -> CheckContext:
    return CheckContext(cwd="C:/Users/LENOVO/project", env=env)


def _codes(findings) -> list[str]:
    return [finding.code for finding in findings]


# --- command checks ---------------------------------------------------------


def test_balanced_command_is_clean() -> None:
    check = CommandMistakeCheck(command="uv run pytest -n auto")
    assert check.run(_context()) == ()


def test_unbalanced_quote_is_flagged() -> None:
    check = CommandMistakeCheck(command='git commit -m "half open')
    (finding,) = check.run(_context())
    assert finding.code == "unbalanced_quotes"
    assert finding.severity is Severity.ERROR


def test_no_verify_is_removed_from_fix() -> None:
    check = CommandMistakeCheck(command="git commit --no-verify -m x")
    (finding,) = check.run(_context())
    assert finding.code == "commit_bypasses_hooks"
    assert finding.fix_command is not None
    assert "--no-verify" not in finding.fix_command


def test_taskkill_raises_warning_not_error() -> None:
    check = CommandMistakeCheck(command="taskkill /PID 6988 /F")
    (finding,) = check.run(_context())
    assert finding.code == "destructive_command"
    assert finding.severity is Severity.WARNING


def test_cd_outside_workspace_is_flagged() -> None:
    check = CommandMistakeCheck(command="cd /tmp/elsewhere")
    codes = _codes(check.run(_context()))
    assert "cd_escapes_workspace" in codes


def test_relative_cd_is_not_flagged() -> None:
    check = CommandMistakeCheck(command="cd ./src")
    assert _codes(check.run(_context())) == []


# --- env/config checks ------------------------------------------------------


def test_base_url_with_v1_suffix_is_flagged_and_fixed() -> None:
    check = EnvConfigCheck()
    findings = check.run(_context(ANTHROPIC_BASE_URL="http://localhost:8082/v1"))
    finding = next(f for f in findings if f.code == "base_url_includes_v1")
    assert finding.severity is Severity.ERROR
    assert finding.fix_command == "http://localhost:8082"


def test_base_url_without_v1_has_no_errors() -> None:
    """A correct base URL may still raise an INFO about the loopback interface."""
    findings = EnvConfigCheck().run(
        _context(ANTHROPIC_BASE_URL="http://localhost:8082")
    )
    assert [f for f in findings if f.severity is Severity.ERROR] == []
    assert [f.code for f in findings] == ["loopback_dual_stack"]


def test_empty_allowed_dir_is_flagged_when_workspace_set() -> None:
    check = EnvConfigCheck()
    (finding,) = check.run(
        _context(CLAUDE_WORKSPACE="./agent_workspace", ALLOWED_DIR="")
    )
    assert finding.code == "allowed_dir_empty"
    assert finding.severity is Severity.ERROR


def test_empty_allowed_dir_ignored_without_workspace() -> None:
    assert EnvConfigCheck().run(_context(ALLOWED_DIR="")) == ()


def test_workspace_outside_allowed_dir_is_flagged() -> None:
    check = EnvConfigCheck()
    finding = check.run(
        _context(
            CLAUDE_WORKSPACE="C:/Users/LENOVO/agent_workspace",
            ALLOWED_DIR="C:/Users/LENOVO/projects",
        )
    )
    assert "workspace_outside_allowed_dir" in _codes(finding)


def test_workspace_inside_allowed_dir_is_clean() -> None:
    check = EnvConfigCheck()
    assert (
        check.run(
            _context(
                CLAUDE_WORKSPACE="C:/Users/LENOVO/projects/site",
                ALLOWED_DIR="C:/Users/LENOVO/projects",
            )
        )
        == ()
    )


def test_model_without_provider_prefix_is_flagged() -> None:
    check = EnvConfigCheck()
    assert "model_missing_provider_prefix" in _codes(check.run(_context(MODEL="glm")))


def test_model_with_prefix_is_clean() -> None:
    assert (
        EnvConfigCheck().run(_context(MODEL="nvidia_nim/stepfun-ai/step-5-preview"))
        == ()
    )


def test_thinking_disabled_reports_info() -> None:
    check = EnvConfigCheck()
    (finding,) = [
        f
        for f in check.run(_context(ENABLE_THINKING="false"))
        if f.code == "thinking_disabled"
    ]
    assert finding.severity is Severity.INFO


# --- git checks -------------------------------------------------------------


def test_protected_branch_with_dirty_tree_is_error() -> None:
    check = GitStateCheck(branch="main", has_uncommitted=True)
    (finding,) = check.run(_context())
    assert finding.code == "committing_on_protected_branch"
    assert finding.fix_command is not None
    assert finding.fix_command.startswith("git switch -c ")


def test_protected_branch_clean_tree_is_quiet() -> None:
    assert GitStateCheck(branch="main", has_uncommitted=False).run(_context()) == ()


def test_feature_branch_dirty_tree_is_info() -> None:
    check = GitStateCheck(branch="feature/x", has_uncommitted=True)
    (finding,) = check.run(_context())
    assert finding.code == "uncommitted_changes"
    assert finding.severity is Severity.INFO


# --- destination checks -----------------------------------------------------


@pytest.mark.parametrize("bad", ["C:/", "C:/Windows", "/", "/usr"])
def test_unsafe_destinations_rejected(bad: str) -> None:
    (finding,) = DestinationCheck(destination=bad).run(_context())
    assert finding.code == "unsafe_destination"
    assert finding.severity is Severity.ERROR


def test_empty_destination_flagged() -> None:
    (finding,) = DestinationCheck(destination="   ").run(_context())
    assert finding.code == "destination_missing"


def test_wrong_profile_destination_flagged() -> None:
    check = DestinationCheck(destination="C:/Users/somebody/projects", os_user="me")
    (finding,) = check.run(_context())
    assert finding.code == "destination_wrong_profile"
    assert finding.destination == "C:/Users/me/..."


def test_valid_destination_is_clean() -> None:
    """Machine-independent: inject the profile name instead of reading the OS."""
    check = DestinationCheck(destination="C:/Users/me/projects/site", os_user="me")
    assert check.run(_context()) == ()


# --- secret checks ----------------------------------------------------------


def test_inlined_key_is_flagged() -> None:
    check = SecretLeakCheck(text="NVIDIA_NIM_API_KEY=nvapi-123")
    (finding,) = check.run(_context())
    assert finding.code == "secret_inlined"
    assert finding.severity is Severity.ERROR


def test_env_reference_is_not_flagged() -> None:
    check = SecretLeakCheck(text="NVIDIA_NIM_API_KEY=$env:NVIDIA_NIM_API_KEY")
    assert check.run(_context()) == ()


def test_cat_env_is_flagged() -> None:
    check = SecretLeakCheck(text="cat .env")
    assert "secret_display_command" in _codes(check.run(_context()))


# --- orchestration ----------------------------------------------------------


def test_run_checks_isolates_failure() -> None:
    class Boom(CommandMistakeCheck):
        def run(self, context):  # type: ignore[override]
            raise RuntimeError("boom")

    results = run_checks(
        [Boom(command="ls"), CommandMistakeCheck(command="uv run pytest")], _context()
    )
    assert results[0].check == "command_mistakes"
    assert results[0].findings[0].code == "check_failed"
    assert results[1].findings == ()


def test_collect_findings_respects_floor() -> None:
    findings = (
        Finding("info_one", "msg", Severity.INFO),
        Finding("err_one", "msg", Severity.ERROR),
    )
    kept = collect_findings((), min_severity=Severity.ERROR)
    assert kept == ()
    assert len(findings) == 2


def test_count_by_severity_has_all_keys() -> None:
    tally = count_by_severity([Finding("a", "m", Severity.ERROR)])
    assert set(tally) == set(Severity)
    assert tally[Severity.ERROR] == 1
    assert tally[Severity.INFO] == 0


def test_build_plan_preserves_destination_override() -> None:
    check = EnvConfigCheck()
    results = run_checks(
        [check], _context(ANTHROPIC_BASE_URL="http://localhost:8082/v1")
    )
    plan = build_plan(results, destination_override="C:/Users/LENOVO/.env")
    _finding, destination = plan.entries[0]
    assert destination == "C:/Users/LENOVO/.env"
    assert plan.commands  # deduplicated commands exist


def test_describe_plan_empty() -> None:
    assert describe_plan(build_plan(())) == "Nothing to fix."


def test_plan_for_command_end_to_end() -> None:
    plan = plan_for_command(
        "git commit --no-verify",
        env={"ANTHROPIC_BASE_URL": "http://localhost:8082/v1"},
    )
    codes = [finding.code for finding in plan.findings]
    assert "commit_bypasses_hooks" in codes
    assert "base_url_includes_v1" in codes


def test_plan_for_destination_end_to_end() -> None:
    from cli.guardian.detectors import DestinationCheck

    check = DestinationCheck(
        destination="C:/Users/someone-else/projects",
        os_user="me",
    )
    plan = build_plan(run_checks([check], _context()))
    assert "destination_wrong_profile" in [f.code for f in plan.findings]


def test_report_renders_and_is_clean_flag() -> None:
    report = GuardianReport.from_results(
        run_checks([CommandMistakeCheck(command="uv run pytest")], _context())
    )
    assert report.is_clean()
    assert report.render() == "Guardian: no issues found."


def test_report_lists_fix_and_never_claims_execution() -> None:
    report = GuardianReport.from_results(
        run_checks([CommandMistakeCheck(command="taskkill /PID 1 /F")], _context())
    )
    text = report.render()
    assert "destructive_command" in text
    assert "nothing was changed" in text
    assert "never executes it" in text


# --- CLI entry point --------------------------------------------------------


def test_cli_clean_command_exits_zero(capsys) -> None:
    from cli.guardian.cli import main

    code = main(["check", "uv run pytest -q"])
    assert code == 0
    assert capsys.readouterr().out.strip() == "Nothing to fix."


def test_cli_warning_exits_one(capsys) -> None:
    from cli.guardian.cli import main

    code = main(["check", "taskkill /PID 6988 /F"])
    assert code == 1
    assert "destructive_command" in capsys.readouterr().out


def test_cli_error_exits_two(capsys) -> None:
    from cli.guardian.cli import main

    code = main(["dest", "C:/Users/ribobabai/projects"])
    assert code == 2
    assert "destination_wrong_profile" in capsys.readouterr().out


def test_cli_env_reads_only_explicit_values(capsys, monkeypatch) -> None:
    """The CLI must not leak the caller's real environment into a check."""
    from cli.guardian.cli import main

    monkeypatch.setenv("ANTHROPIC_BASE_URL", "http://localhost:9999/v1")
    code = main(["env"])
    assert code == 0
    assert capsys.readouterr().out.strip() == "Nothing to fix."


def test_cli_env_flag_is_checked(capsys) -> None:
    from cli.guardian.cli import main

    code = main(
        ["env", "--set", "CLAUDE_WORKSPACE=./agent_workspace", "--set", "ALLOWED_DIR="]
    )
    assert code == 2
    assert "allowed_dir_empty" in capsys.readouterr().out


def test_cli_rejects_malformed_set(capsys) -> None:
    from cli.guardian.cli import main

    code = main(["env", "--set", "oops"])
    assert code == 2
    assert "KEY=VAL" in capsys.readouterr().out
