"""Local error-guardian: detect terminal/git mistakes, then fix within a tier policy.

The package has two halves:

- Read-only inspection (:mod:`.checks`, :mod:`.detectors`, :mod:`.runner`,
  :mod:`.report`) that reports findings and staged fixes, and never executes
  anything.
- Opt-in autofix (:mod:`.autofix`) that applies **AUTO-tier** findings only, on a
  dedicated branch with a rollback point, and only when every check still passes.
  ASK and NEVER findings are never applied without explicit human approval.

Nothing here reads a real credential: config values reach the checks only when
passed explicitly with ``--set``.
"""

from .autofix import (
    AppliedAction,
    BlockedAction,
    FixOutcome,
    apply_auto_fixes,
    classify,
    prepare_autofix_branch,
    rollback,
    run_guardian_suite,
)
from .checks import (
    AUTO_CODES,
    Check,
    CheckContext,
    CheckResult,
    Finding,
    Severity,
    Tier,
    collect_findings,
    count_by_severity,
    run_checks,
    tier_for_code,
)
from .detectors import (
    CommandMistakeCheck,
    DestinationCheck,
    EnvConfigCheck,
    GitStateCheck,
    SecretLeakCheck,
    current_os_user,
)
from .gitinfo import GitState, read_git_state
from .json_output import plan_to_dict, render_json
from .logging_util import log_action, read_log
from .report import GuardianReport
from .runner import (
    GuardianPlan,
    build_plan,
    describe_plan,
    plan_for_command,
    plan_for_destination,
    run_checks_async,
)

__all__ = [
    "AUTO_CODES",
    "AppliedAction",
    "BlockedAction",
    "Check",
    "CheckContext",
    "CheckResult",
    "CommandMistakeCheck",
    "DestinationCheck",
    "EnvConfigCheck",
    "Finding",
    "FixOutcome",
    "GitState",
    "GitStateCheck",
    "GuardianPlan",
    "GuardianReport",
    "SecretLeakCheck",
    "Severity",
    "Tier",
    "apply_auto_fixes",
    "build_plan",
    "classify",
    "collect_findings",
    "count_by_severity",
    "current_os_user",
    "describe_plan",
    "log_action",
    "plan_for_command",
    "plan_for_destination",
    "plan_to_dict",
    "prepare_autofix_branch",
    "read_git_state",
    "read_log",
    "render_json",
    "rollback",
    "run_checks",
    "run_checks_async",
    "run_guardian_suite",
    "tier_for_code",
]
