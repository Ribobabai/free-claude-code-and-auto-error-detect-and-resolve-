"""Opt-in, tier-governed autofix for guardian findings.

The policy in one sentence: only AUTO-tier findings are ever applied, and an edit
is kept only if the full check suite still passes afterwards.

Anything that touches secrets, protected branches, another user's files, or
production is ASK tier and is reported for explicit human approval instead. A
short list is NEVER tier and is blocked with no override.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from .checks import AUTO_CODES, Tier
from .gitinfo import reset_hard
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


_BASE_URL_LINE = re.compile(
    r"""^(?P<head>[ \t]*(?:export[ \t]+)?ANTHROPIC_BASE_URL[ \t]*=[ \t]*)"""
    r"""(?P<quote>["']?)(?P<url>[^\s"'#]*?)/v1/?(?P=quote)"""
    r"""(?P<tail>[ \t]*(?:(?<=[ \t])#[^\r\n]*)?)(?=\r?$)""",
    re.MULTILINE,
)


def _fix_base_url(text: str, expected: str) -> str:
    """Drop ``/v1`` from the ``.env`` line whose URL matches ``expected``."""

    def replace(match: re.Match[str]) -> str:
        if match["url"].rstrip("/") != expected:
            return match[0]
        quote = match["quote"]
        return f"{match['head']}{quote}{expected}{quote}{match['tail']}"

    return _BASE_URL_LINE.sub(replace, text)


# Finding codes the guardian knows how to repair inside ``.env``.
_ENV_EDITORS: dict[str, Callable[[str, str], str]] = {
    "base_url_includes_v1": _fix_base_url,
}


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
    """Apply AUTO-tier fixes from ``plan`` to ``.env`` in ``cwd``.

    A fix counts as applied only when the file actually changed and the check
    suite then passed. If the suite fails, the original bytes are written back.
    No git command runs, so uncommitted work is never committed or moved.
    """
    if not autofix_enabled:
        log_action("autofix_refused", why="GUARDIAN_AUTOFIX=0", result="read-only")
        return FixOutcome(
            applied=(),
            blocked=_block_all(plan, "read-only mode (GUARDIAN_AUTOFIX=0)"),
            ok=True,
            reason="read-only mode: nothing applied",
        )

    env_file = Path(cwd) / ".env"
    original = env_file.read_bytes() if env_file.is_file() else None
    text = "" if original is None else original.decode("utf-8")

    applied: list[AppliedAction] = []
    blocked: list[BlockedAction] = []
    for finding, _destination in plan.entries:
        tier = classify(finding)
        if tier is not Tier.AUTO or finding.code not in AUTO_CODES:
            blocked.append(
                BlockedAction(
                    finding.code,
                    tier,
                    "requires explicit approval; never applied automatically",
                )
            )
            continue
        editor = _ENV_EDITORS.get(finding.code)
        updated = text
        if editor is not None and finding.fix_command is not None:
            updated = editor(text, finding.fix_command)
        if updated == text:
            hint = f"; suggested: {finding.fix_command}" if finding.fix_command else ""
            blocked.append(
                BlockedAction(finding.code, tier, f"no line in .env to change{hint}")
            )
            continue
        text = updated
        applied.append(
            AppliedAction(finding.code, f"edited {env_file.name}", Tier.AUTO)
        )

    if not applied:
        return FixOutcome((), tuple(blocked), ok=True, reason="nothing was changed")

    verified = False
    try:
        env_file.write_bytes(text.encode("utf-8"))
        verified = run_guardian_suite(cwd)
    finally:
        # Also runs on Ctrl+C, so an unverified edit is never left behind.
        if not verified and original is not None:
            env_file.write_bytes(original)
            log_action("rollback", why="fix not verified", result=".env restored")

    if not verified:
        return FixOutcome(
            (),
            tuple(blocked),
            ok=False,
            reason="checks failed after the fix; .env was restored",
        )

    log_action("autofix_applied", why="all checks passed", result=str(len(applied)))
    return FixOutcome(
        tuple(applied),
        tuple(blocked),
        ok=True,
        reason=f"applied {len(applied)} fix(es)",
    )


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
    "rollback",
    "run_guardian_suite",
]
