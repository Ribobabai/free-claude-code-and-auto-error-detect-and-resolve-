"""Render a guardian run as a human-readable, terminal-safe report."""

from __future__ import annotations

from collections.abc import Sequence

from .checks import CheckResult, Finding, Severity

_ICONS = {
    Severity.ERROR: "[!]",
    Severity.WARNING: "[~]",
    Severity.INFO: "[i]",
}


class GuardianReport:
    """A finished check run, rendered on demand.

    The report is intentionally plain text with no ANSI codes so it stays legible
    when piped, copied into an issue, or read in a dumb terminal.
    """

    def __init__(self, results: Sequence[CheckResult]) -> None:
        self._results = tuple(results)

    @classmethod
    def from_results(cls, results: Sequence[CheckResult]) -> GuardianReport:
        return cls(results)

    @property
    def findings(self) -> tuple[Finding, ...]:
        return tuple(finding for result in self._results for finding in result.findings)

    @property
    def actionable(self) -> tuple[Finding, ...]:
        """Findings that carry a staged fix command or destination."""
        return tuple(
            finding
            for finding in self.findings
            if finding.is_fixable or finding.destination
        )

    def is_clean(self) -> bool:
        return not self.findings

    def render(self) -> str:
        if self.is_clean():
            return "Guardian: no issues found."

        lines: list[str] = ["Guardian findings (nothing was changed):"]
        lines.append("")
        for finding in self.findings:
            icon = _ICONS[finding.severity]
            lines.append(f"{icon} {finding.code}: {finding.message}")
            if finding.destination:
                lines.append(f"    -> place fix: {finding.destination}")
            if finding.fix_command:
                lines.append(f"    -> run: {finding.fix_command}")
            lines.append("")

        errors = sum(1 for f in self.findings if f.severity is Severity.ERROR)
        warnings = sum(1 for f in self.findings if f.severity is Severity.WARNING)
        infos = len(self.findings) - errors - warnings
        lines.append(f"Totals: {errors} error(s), {warnings} warning(s), {infos} info.")
        lines.append(
            "Review each fix and run it yourself; the guardian never executes it."
        )
        return "\n".join(lines)
