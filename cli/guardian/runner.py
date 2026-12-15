"""Guardian orchestration: assemble checks, build a reviewable fix plan.

The runner is intentionally synchronous and does no I/O beyond what a check
itself is handed. Routing a fix somewhere is expressed as data
(:class:`GuardianPlan`) rather than performed, so the caller decides whether to
execute it.
"""

from __future__ import annotations

import asyncio
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from .checks import Check, CheckContext, CheckResult, Finding, run_checks
from .detectors import CommandMistakeCheck, DestinationCheck, default_checks


@dataclass(frozen=True, slots=True)
class GuardianPlan:
    """A reviewable plan: findings plus where each fix belongs.

    ``entries`` pairs a finding with the destination it should land in. An empty
    ``destination`` means the fix stays in the current context.
    """

    entries: tuple[tuple[Finding, str | None], ...]

    @property
    def findings(self) -> tuple[Finding, ...]:
        return tuple(finding for finding, _ in self.entries)

    @property
    def commands(self) -> tuple[str, ...]:
        """Deduplicated fix commands, in first-seen order."""
        seen: dict[str, None] = {}
        for finding, _ in self.entries:
            if finding.is_fixable and finding.fix_command is not None:
                seen.setdefault(finding.fix_command, None)
        return tuple(seen)

    def is_empty(self) -> bool:
        return not self.entries


def run_checks_async(
    checks: Sequence[Check], context: CheckContext
) -> Sequence[CheckResult]:
    """Async facade so callers already in an event loop need not block on it."""
    return run_checks(checks, context)


async def run_checks_async_awaitable(
    checks: Sequence[Check], context: CheckContext
) -> Sequence[CheckResult]:
    """Awaitable variant for callers that must stay off the event loop."""
    return await asyncio.to_thread(run_checks, checks, context)


def build_plan(
    results: Sequence[CheckResult],
    *,
    destination_override: str | None = None,
) -> GuardianPlan:
    """Convert check results into an explicit, reviewable fix plan."""
    entries: list[tuple[Finding, str | None]] = []
    for result in results:
        for finding in result.findings:
            destination = destination_override or finding.destination
            entries.append((finding, destination))
    return GuardianPlan(entries=tuple(entries))


def describe_plan(plan: GuardianPlan) -> str:
    """One-line-per-action summary for showing a human before acting."""
    if plan.is_empty():
        return "Nothing to fix."
    lines: list[str] = []
    for finding, destination in plan.entries:
        where = f" @ {destination}" if destination else ""
        action = finding.fix_command or "(manual decision required)"
        lines.append(f"- {finding.code}: {finding.message} -> {action}{where}")
    return "\n".join(lines)


def plan_for_command(
    command: str,
    env: Mapping[str, str] | None = None,
    cwd: str = ".",
) -> GuardianPlan:
    """Convenience: guard a single proposed terminal command."""
    checks: list[Check] = [*default_checks(env), CommandMistakeCheck(command=command)]
    context = CheckContext(cwd=str(cwd), env=dict(env or {}))
    return build_plan(run_checks(checks, context))


def plan_for_destination(
    destination: str,
    env: Mapping[str, str] | None = None,
    cwd: str = ".",
) -> GuardianPlan:
    """Convenience: validate a destination before placing anything there."""
    checks: list[Check] = [
        *default_checks(env),
        DestinationCheck(destination=destination),
    ]
    context = CheckContext(cwd=str(cwd), env=dict(env or {}))
    return build_plan(run_checks(checks, context))


__all__ = [
    "GuardianPlan",
    "build_plan",
    "describe_plan",
    "plan_for_command",
    "plan_for_destination",
    "run_checks_async",
    "run_checks_async_awaitable",
]
