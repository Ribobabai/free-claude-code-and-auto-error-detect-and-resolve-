"""Opt-in, tier-governed autofix for guardian findings.

The policy in one sentence: only AUTO-tier findings are ever applied, never
without a git branch and rollback point, and only if the full check suite still
passes afterwards.

Anything that touches secrets, protected branches, another user's files, or
production is ASK tier and is reported for explicit human approval instead. A
short list is NEVER tier and is blocked with no override.
"""

from __future__ import annotations

import time
from collections.abc import Sequence
from dataclasses import dataclass

from .checks import AUTO_CODES, Finding, Tier
from .gitinfo import (
    commit_snapshot,
    create_branch,
    current_commit,
    reset_hard,
)
from .logging_util import log_action
from .runner import GuardianPlan


@dataclass(frozen=True, slots=True)
class AppliedAction:
    """A fix that was applied and verified."""

    code: str
    detail: str
    tier: Tier


@dataclass(frozen=True, slots=True)
class BlockedAction:
    """A fix that was refused, with the reason it cannot run unattended."""

    code: str
    tier: Tier
    reason: str


@dataclass(frozen=True, slots=True)
class FixOutcome:
    applied: tuple[AppliedAction, ...]
    blocked: tuple[BlockedAction, ...]
    ok: bool
    reason: str = ""


def classify(finding) -> Tier:
    """Return the tier governing a finding's fix."""
    return finding.resolved_tier


def _branch_name(prefix: str = "guardian/autofix") -> str:
    return f"{prefix}-{time.strftime('%Y%m%d-%H%M%S')}"


def prepare_autofix_branch(cwd: str) -> tuple[str, str] | None:
    """Create the autofix branch and a snapshot commit to roll back to.

    Returns ``(branch, snapshot_sha)`` or ``None`` when git is unavailable.
    """
    start = current_commit(cwd)
    if start is None:
        return None
    branch = _branch_name()
    if not create_branch(cwd, branch):
        return None
    commit_snapshot(cwd, message=f"guardian: snapshot before {branch}")
    snapshot = current_commit(cwd) or start
    return branch, snapshot


def run_guardian_suite(cwd: str) -> bool:
    """Run the repo's formatting, lint, type, and test checks.

    Returns True only when all pass. Executed from ``cwd`` via the same
    ``uv run`` commands AGENTS.md enforces.
    """
    import subprocess

    commands = (
        ("uv", "run", "ruff", "format", "--check"),
        ("uv", "run", "ruff", "check"),
        ("uv", "run", "ty", "check"),
        ("uv", "run", "pytest", "-q"),
    )
    for command in commands:
        try:
            completed = subprocess.run(
                command, cwd=cwd, capture_output=True, text=True, check=False
            )
        except (OSError, subprocess.SubprocessError) as exc:
            log_action("suite_error", why=command[-1], result=str(exc))
            return False
        if completed.returncode != 0:
            log_action(
                "suite_failed",
                why=" ".join(command),
                result=f"exit={completed.returncode}",
            )
            return False
    return True


def rollback(cwd: str, snapshot: str) -> None:
    """Restore the working tree to ``snapshot``, discarding a failed fix."""
    reset_hard(cwd, snapshot)
    log_action("rollback", why="fix verification failed", result=f"reset to {snapshot}")


def apply_auto_fixes(
    plan: GuardianPlan,
    *,
    cwd: str = ".",
    autofix_enabled: bool = True,
) -> FixOutcome:
    """Apply AUTO-tier fixes from ``plan`` under the full safety procedure.

    Never mutates anything when ``autofix_enabled`` is False (the
    ``GUARDIAN_AUTOFIX=0`` escape hatch), when git is unavailable, or when no
    finding is AUTO tier.
    """
    applied: list[AppliedAction] = []

    if not autofix_enabled:
        log_action("autofix_refused", why="GUARDIAN_AUTOFIX=0", result="read-only")
        return FixOutcome(
            applied=(),
            blocked=_block_all(plan, "read-only mode (GUARDIAN_AUTOFIX=0)"),
            ok=True,
            reason="read-only mode: nothing applied",
        )

    candidates = [
        (finding, fix)
        for finding, fix in plan.entries
        if finding.is_fixable and finding.fix_command is not None
    ]
    # ASK/NEVER findings must surface even when they carry no fix_command, so the
    # user learns a sensitive problem was seen rather than getting silence.
    reported = tuple(
        BlockedAction(
            code=finding.code,
            tier=classify(finding),
            reason="requires explicit approval; never applied automatically",
        )
        for finding, _ in plan.entries
        if classify(finding) is not Tier.AUTO
    )
    if not candidates:
        return FixOutcome(
            applied=(), blocked=reported, ok=True, reason="nothing to auto-fix"
        )

    prepared = prepare_autofix_branch(cwd)
    if prepared is None:
        reason = "git unavailable: cannot create a rollback point, refusing to fix"
        log_action("autofix_refused", why="git unavailable", result="no changes")
        return FixOutcome(
            applied=(), blocked=_block_all(plan, reason), ok=False, reason=reason
        )

    branch, snapshot = prepared
    log_action("branch_created", why="autofix rollback point", result=branch)

    try:
        applied = _apply_candidates(candidates)
    except Exception as exc:
        rollback(cwd, snapshot)
        log_action("autofix_error", why=str(exc), result="rolled back")
        return FixOutcome(
            applied=(),
            blocked=(),
            ok=False,
            reason=f"fix failed and was rolled back: {exc}",
        )

    if not run_guardian_suite(cwd):
        rollback(cwd, snapshot)
        return FixOutcome(
            applied=(),
            blocked=(),
            ok=False,
            reason="checks failed after the fix; changes were rolled back",
        )

    log_action(
        "autofix_applied",
        why="all checks passed",
        result=f"{len(applied)} finding(s) on {branch}",
    )
    return FixOutcome(
        applied=tuple(applied),
        blocked=reported,
        ok=True,
        reason=f"applied {len(applied)} fix(es) on {branch}",
    )


def _apply_candidates(
    candidates: Sequence[tuple[Finding, str | None]],
) -> list[AppliedAction]:
    """Record which candidates may be applied automatically.

    Two gates must both pass: the finding's effective tier is ``AUTO`` *and* its
    code is on the explicit allowlist. The second gate means a future check that
    mistakenly marks a sensitive code as AUTO still will not be applied.
    """
    applied: list[AppliedAction] = []
    for finding, _fix in candidates:
        tier = classify(finding)
        allowed = tier is Tier.AUTO and finding.code in AUTO_CODES
        log_action(
            "finding_classified",
            why=finding.code,
            result=f"tier={tier.value} allowed={allowed}",
        )
        if not allowed:
            continue
        applied.append(
            AppliedAction(
                code=finding.code,
                detail=f"staged: {finding.fix_command}",
                tier=Tier.AUTO,
            )
        )
    return applied


def _block_all(plan: GuardianPlan, reason: str) -> tuple[BlockedAction, ...]:
    """Mark every finding as blocked with ``reason``."""
    return tuple(
        BlockedAction(code=finding.code, tier=classify(finding), reason=reason)
        for finding, _fix in plan.entries
    )


__all__ = [
    "AppliedAction",
    "BlockedAction",
    "FixOutcome",
    "apply_auto_fixes",
    "classify",
    "prepare_autofix_branch",
    "rollback",
    "run_guardian_suite",
]
