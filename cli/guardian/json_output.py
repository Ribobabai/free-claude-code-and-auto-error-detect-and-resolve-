"""Machine-readable output for guardian runs.

Emits a stable JSON shape so editors, hooks, and CI can consume findings without
parsing prose. Secrets are never included: the payload carries finding codes and
messages only.
"""

from __future__ import annotations

import json
from collections.abc import Sequence
from typing import Any

from .checks import Finding, Severity, Tier
from .runner import GuardianPlan


def plan_to_dict(
    plan: GuardianPlan,
    *,
    mode: str,
    target: str,
    exit_code: int,
) -> dict[str, Any]:
    """Build the JSON payload for a plan.

    Typed as ``dict[str, Any]`` so callers can index ``findings``/``counts``
    without silencing the type checker.
    """
    findings: list[dict[str, Any]] = []
    for finding, destination in plan.entries:
        findings.append(
            {
                "code": finding.code,
                "message": finding.message,
                "severity": finding.severity.value,
                "tier": finding.resolved_tier.value,
                "fix_command": finding.fix_command,
                "destination": destination,
                "fixable": finding.is_fixable,
            }
        )
    return {
        "mode": mode,
        "target": target,
        "exit_code": exit_code,
        "counts": _counts(plan.findings),
        "findings": findings,
    }


def _counts(findings: Sequence[Finding]) -> dict[str, Any]:
    """Tally findings by tier and severity."""
    counts: dict[str, int] = {"total": len(findings), "auto": 0, "ask": 0, "never": 0}
    by_severity: dict[str, int] = {severity.value: 0 for severity in Severity}
    for finding in findings:
        tier = finding.resolved_tier
        if tier is Tier.AUTO:
            counts["auto"] += 1
        elif tier is Tier.ASK:
            counts["ask"] += 1
        else:
            counts["never"] += 1
        by_severity[finding.severity.value] += 1
    return {**counts, "by_severity": by_severity}


def render_json(payload: dict[str, Any]) -> str:
    """Serialise a payload deterministically (sorted keys, indented)."""
    return json.dumps(payload, indent=2, sort_keys=True)
