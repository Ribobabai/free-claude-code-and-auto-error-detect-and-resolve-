"""Terminal entry point for the guardian.

Usage:
    The ``check``/``env``/``dest`` modes are read-only: they print findings and a
fix plan without executing anything. Exit codes are 0 (clean), 1 (warning), and
2 (error).

``fix`` applies AUTO-tier findings only when ``GUARDIAN_AUTOFIX`` is not ``0``.
It edits ``.env`` only, runs no git commands, and restores the file if checks
fail. It never applies ASK or NEVER findings. ASK/Never findings are reported for you to
act on yourself; this command will not apply them on your behalf.
"""

from __future__ import annotations

import argparse
import os
import sys

from .checks import CheckContext, Severity, run_checks
from .detectors import CommandMistakeCheck, DestinationCheck, default_checks
from .json_output import plan_to_dict, render_json
from .runner import (
    GuardianPlan,
    build_plan,
    describe_plan,
    plan_for_command,
    plan_for_destination,
)

AUTOFIX_ENV_VAR = "GUARDIAN_AUTOFIX"


def _parse_assignments(items: list[str]) -> dict[str, str]:
    """Turn ``--set KEY=VAL`` flags into a mapping, rejecting malformed input."""
    overrides: dict[str, str] = {}
    for item in items:
        key, separator, value = item.partition("=")
        if not separator or not key.strip():
            raise SystemExit(f"error: --set expects KEY=VAL, got {item!r}")
        overrides[key.strip()] = value
    return overrides


def autofix_enabled() -> bool:
    """Whether applying fixes is permitted at all.

    ``GUARDIAN_AUTOFIX=0`` forces read-only mode regardless of anything else.
    """
    return os.environ.get(AUTOFIX_ENV_VAR, "1").strip() not in {
        "0",
        "false",
        "no",
        "off",
    }


def exit_code_for(plan: GuardianPlan) -> int:
    """Exit code reflecting the worst finding in the plan."""
    if plan.is_empty():
        return 0
    if any(finding.severity is Severity.ERROR for finding in plan.findings):
        return 2
    if any(finding.severity is Severity.WARNING for finding in plan.findings):
        return 1
    return 0


def _emit(plan: GuardianPlan, *, mode: str, target: str, as_json: bool) -> int:
    """Print the plan in the requested format and return the exit code."""
    code = exit_code_for(plan)
    if as_json:
        print(render_json(plan_to_dict(plan, mode=mode, target=target, exit_code=code)))
    else:
        print(describe_plan(plan))
    return code


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="guardian", description=__doc__)
    parser.add_argument(
        "--json", action="store_true", help="emit machine-readable JSON"
    )
    subparsers = parser.add_subparsers(dest="mode", required=True)

    common = argparse.ArgumentParser(add_help=False)
    common.add_argument(
        "--set",
        action="append",
        default=[],
        metavar="KEY=VAL",
        help="provide a config value explicitly (never read from your real env)",
    )
    common.add_argument(
        "--json",
        action="store_true",
        default=argparse.SUPPRESS,
        help="emit machine-readable JSON (also accepted before the subcommand)",
    )

    check = subparsers.add_parser(
        "check", parents=[common], help="guard a proposed terminal command"
    )
    check.add_argument("command", help="the command string to inspect")

    subparsers.add_parser(
        "env", parents=[common], help="check environment/config values"
    )

    dest = subparsers.add_parser(
        "dest", parents=[common], help="validate a deploy destination"
    )
    dest.add_argument("path", help="directory the fix should land in")

    fix = subparsers.add_parser(
        "fix",
        parents=[common],
        help="apply AUTO-tier fixes only; ASK/NEVER findings are reported, not applied",
    )
    fix.add_argument("target_kind", choices=("command", "dest"))
    fix.add_argument("target", help="the command string or destination path")

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)

    try:
        overrides = _parse_assignments(args.set)
    except SystemExit as exc:
        print(exc)
        return 2

    context = CheckContext(cwd=os.getcwd(), env=overrides)
    # --json is accepted either before or after the subcommand.
    as_json = bool(args.json)

    if args.mode == "check":
        return _emit(
            plan_for_command(args.command, env=overrides),
            mode="check",
            target=args.command,
            as_json=as_json,
        )

    if args.mode == "env":
        plan = build_plan(run_checks(default_checks(overrides), context))
        return _emit(plan, mode="env", target="env", as_json=as_json)

    if args.mode == "dest":
        return _emit(
            plan_for_destination(args.path, env=overrides),
            mode="dest",
            target=args.path,
            as_json=as_json,
        )

    return _fix(args, overrides, context, as_json=as_json)


def _fix(
    args: argparse.Namespace,
    overrides: dict[str, str],
    context: CheckContext,
    *,
    as_json: bool = False,
) -> int:
    """Handle the ``fix`` subcommand."""
    from .autofix import apply_auto_fixes

    if args.target_kind == "command":
        checks = [*default_checks(overrides), CommandMistakeCheck(command=args.target)]
    else:
        checks = [*default_checks(overrides), DestinationCheck(destination=args.target)]
    plan = build_plan(run_checks(checks, context))

    outcome = apply_auto_fixes(plan, cwd=context.cwd, autofix_enabled=autofix_enabled())
    if as_json:
        print(
            render_json(
                {
                    "mode": "fix",
                    "target": args.target,
                    "exit_code": 0 if outcome.ok else 2,
                    "applied": [action.code for action in outcome.applied],
                    "blocked": [action.code for action in outcome.blocked],
                    "reason": outcome.reason,
                }
            )
        )
    else:
        for action in outcome.applied:
            print(f"applied: {action.detail}")
        for action in outcome.blocked:
            print(f"not applied ({action.tier.value}): {action.code} - {action.reason}")
        if outcome.reason:
            print(outcome.reason)
    return 0 if outcome.ok else 2


if __name__ == "__main__":  # pragma: no cover - manual invocation
    sys.exit(main())
