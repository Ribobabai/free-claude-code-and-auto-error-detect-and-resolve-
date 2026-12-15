"""Guardian check bookkeeping: findings, severity, and result orchestration."""

from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from enum import Enum
from typing import Protocol


class Severity(Enum):
    """How loudly a finding should be escalated."""

    INFO = "info"
    WARNING = "warning"
    ERROR = "error"


class Tier(Enum):
    """Whether a fix may be applied automatically.

    - ``AUTO``: safe, mechanical, verifiable — may run under the tier policy.
    - ``ASK``: consequential or touches sensitive state — requires explicit
      human approval before anything is applied.
    - ``NEVER``: forbidden; no override exists.

    ``Tier`` governs *applying* a fix and is independent of ``Severity``, which
    governs *reporting* it.
    """

    AUTO = "auto"
    ASK = "ask"
    NEVER = "never"

    @property
    def blocks_autofix(self) -> bool:
        """Whether this tier must never be applied without a human decision."""
        return self is not Tier.AUTO


# Codes whose fixes are mechanical and safe to apply automatically. Adding a code
# here is the single, reviewable way to grant AUTO; everything else fails closed
# to ASK.
AUTO_CODES = frozenset(
    {
        "unquoted_path_with_space",
        "base_url_includes_v1",
        "model_missing_provider_prefix",
    }
)

# Codes whose fixes touch secrets, protected state, or another user's files.
# These are ASK tier regardless of what a specific check suggests, so a future
# check cannot accidentally classify one as AUTO.
_ASK_CODES = frozenset(
    {
        "secret_inlined",
        "secret_pattern_match",
        "allowed_dir_empty",
        "workspace_outside_allowed_dir",
        "unsafe_destination",
        "destination_wrong_profile",
        "destination_missing",
        "committing_on_protected_branch",
        "commit_bypasses_hooks",
        "check_failed",
        "cd_escapes_workspace",
        "unbalanced_quotes",
        "destructive_command",
    }
)

# Codes that are forbidden outright. These block with no override.
_NEVER_CODES = frozenset({"secret_display_command", "commit_bypasses_hooks"})


def tier_for_code(code: str) -> Tier:
    """Return the tier a finding code must be governed by.

    ``checks`` owns the fail-closed default (ASK); the set of codes that are safe
    to apply automatically lives in :mod:`cli.guardian.autofix` so that granting
    AUTO is a deliberate, reviewable edit in one place rather than a property
    every check can set for itself.
    """
    if code in _NEVER_CODES:
        return Tier.NEVER
    if code in _ASK_CODES:
        return Tier.ASK
    if code in AUTO_CODES:
        return Tier.AUTO
    return Tier.ASK


@dataclass(frozen=True, slots=True)
class Finding:
    """A single detected mistake, with an optional staged fix.

    ``fix_command`` is never executed by the guardian; it is surfaced to the user
    for review. ``destination`` names where the fix belongs (a directory, a
    branch, or a logical "area") so the report can express "put it over there".

    ``tier`` records whether the fix may be applied automatically and defaults to
    the fail-closed value for this finding's ``code``.
    """

    code: str
    message: str
    severity: Severity
    fix_command: str | None = None
    destination: str | None = None
    tier: Tier | None = None

    @property
    def is_fixable(self) -> bool:
        return bool(self.fix_command and self.fix_command.strip())

    @property
    def resolved_tier(self) -> Tier:
        """The effective tier, defaulting to the code's fail-closed tier."""
        return self.tier if self.tier is not None else tier_for_code(self.code)


@dataclass(frozen=True, slots=True)
class CheckResult:
    """Findings produced by one check."""

    check: str
    findings: tuple[Finding, ...] = ()


@dataclass(frozen=True, slots=True)
class CheckContext:
    """Read-only inputs a check may inspect.

    ``env`` is a plain mapping so checks never read process env directly, which
    keeps them deterministic under test.
    """

    cwd: str
    env: dict[str, str] = field(default_factory=dict)


class Check(Protocol):
    """A single deterministic rule: given a context, return findings.

    Declared as returning ``Sequence[Finding]`` because every implementation
    returns a tuple, and callers legitimately index and ``len`` the result.
    """

    name: str

    def run(self, context: CheckContext) -> Sequence[Finding]: ...


def run_checks(
    checks: Sequence[Check], context: CheckContext
) -> tuple[CheckResult, ...]:
    """Run every check, even if an earlier one raises."""
    results: list[CheckResult] = []
    for check in checks:
        try:
            findings = tuple(check.run(context))
        except Exception as exc:
            # A broken rule must not hide the other findings, so it is reported
            # as its own finding rather than raised.
            finding = Finding(
                code="check_failed",
                message=f"{check.name} failed to run: {exc}",
                severity=Severity.WARNING,
            )
            results.append(CheckResult(check=check.name, findings=(finding,)))
            continue
        results.append(CheckResult(check=check.name, findings=findings))
    return tuple(results)


def collect_findings(
    results: Sequence[CheckResult],
    min_severity: Severity = Severity.INFO,
) -> tuple[Finding, ...]:
    """Flatten results, keeping findings at or above ``min_severity``."""
    order = {Severity.INFO: 0, Severity.WARNING: 1, Severity.ERROR: 2}
    floor = order[min_severity]
    return tuple(
        finding
        for result in results
        for finding in result.findings
        if order[finding.severity] >= floor
    )


def count_by_severity(
    findings: Sequence[Finding],
) -> dict[Severity, int]:
    """Tally findings per severity, always returning all severities as keys."""
    tally = dict.fromkeys(Severity, 0)
    for finding in findings:
        tally[finding.severity] += 1
    return tally


CheckCallable = Callable[[CheckContext], Sequence[Finding]]
