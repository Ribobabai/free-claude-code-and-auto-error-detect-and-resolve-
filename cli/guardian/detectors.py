"""Deterministic guardian rules for terminal, git, and config mistakes.

Every rule is pure: it reads only :class:`CheckContext` and returns findings. No
rule executes a command, reads the network, or writes to disk.
"""

from __future__ import annotations

import getpass
import os
import re
import shlex
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import PureWindowsPath

from .checks import Check, CheckContext, Finding, Severity, Tier
from .gitinfo import read_git_state

# Credential shapes recognised by prefix + minimum length. Kept deliberately
# narrow so ordinary text is not flagged; each entry is (label, regex).
_SECRET_PATTERNS = re.compile(
    r"""
    nvapi-[A-Za-z0-9_\-]{20,}      |  # NVIDIA NIM
    sk-or-[A-Za-z0-9_\-]{20,}      |  # OpenRouter
    sk-[A-Za-z0-9]{32,}            |  # OpenAI / Anthropic style
    ghp_[A-Za-z0-9]{36}            |  # GitHub personal access token
    github_pat_[A-Za-z0-9_]{60,}   |  # GitHub fine-grained token
    xox[baprs]-[A-Za-z0-9\-]{10,}  |  # Slack
    AIza[A-Za-z0-9_\-]{35}         |  # Google API key
    [0-9]{9,10}:[A-Za-z0-9_\-]{35}    # Telegram bot token
    """,
    re.VERBOSE,
)
_MIN_SECRET_LENGTH = 24

# Directories that look writable but should never be chosen as a deploy target.
_UNSAFE_DESTINATIONS = frozenset(
    {
        "/",
        "C:/",
        "C:\\",
        "C:/Windows",
        "C:/Program Files",
        "C:/Program Files (x86)",
        "/usr",
        "/bin",
        "/etc",
        "/System",
    }
)


@dataclass(frozen=True, slots=True)
class CommandMistakeCheck:
    """Catches common CLI slips in a proposed command string."""

    command: str
    name: str = "command_mistakes"

    def run(self, context: CheckContext) -> Sequence[Finding]:
        cmd = self.command.strip()
        if not cmd:
            return ()

        findings: list[Finding] = []
        lowered = cmd.lower()

        if "taskkill" in lowered and ("/f" in lowered or "--force" in lowered):
            findings.append(
                Finding(
                    code="destructive_command",
                    message=(
                        "taskkill /F forcibly ends a process, which can drop the "
                        "proxy mid-request. Prefer stopping it with Ctrl+C in its "
                        "own terminal, or use POST /stop."
                    ),
                    severity=Severity.WARNING,
                )
            )

        if _has_unbalanced_quote(cmd):
            findings.append(
                Finding(
                    code="unbalanced_quotes",
                    message="Command has an unbalanced quote; it will fail in the shell.",
                    severity=Severity.ERROR,
                )
            )

        if _has_space_in_unquoted_path(cmd):
            findings.append(
                Finding(
                    code="unquoted_path_with_space",
                    message=(
                        "A path containing spaces is not quoted. Wrap it in double "
                        "quotes so the shell treats it as one argument."
                    ),
                    severity=Severity.ERROR,
                    tier=Tier.AUTO,
                    fix_command=_quote_paths(cmd),
                )
            )

        if lowered.startswith(("cd ", "cd/")) and not _target_within_cwd(
            cmd, context.cwd
        ):
            findings.append(
                Finding(
                    code="cd_escapes_workspace",
                    message=(
                        "This cd leaves the current workspace. Use an absolute path "
                        "or cd back to the project root."
                    ),
                    severity=Severity.WARNING,
                )
            )

        if "git commit" in lowered and "--no-verify" in lowered:
            findings.append(
                Finding(
                    code="commit_bypasses_hooks",
                    message=(
                        "--no-verify skips hooks and required checks. AGENTS.md "
                        "requires all checks to pass."
                    ),
                    severity=Severity.ERROR,
                    fix_command=cmd.replace(" --no-verify", "").replace("  ", " "),
                )
            )

        return tuple(findings)


@dataclass(frozen=True, slots=True)
class EnvConfigCheck:
    """Checks proxy-relevant environment/config values for obvious mistakes."""

    name: str = "env_config"

    def run(self, context: CheckContext) -> Sequence[Finding]:
        env = context.env
        findings: list[Finding] = []

        base_url = env.get("ANTHROPIC_BASE_URL", "").strip()
        if base_url:
            if base_url.rstrip("/").endswith("/v1"):
                findings.append(
                    Finding(
                        code="base_url_includes_v1",
                        message=(
                            "ANTHROPIC_BASE_URL points at /v1. Point it at the "
                            "proxy root (e.g. http://localhost:8082); the client "
                            "appends /v1 itself."
                        ),
                        severity=Severity.ERROR,
                        tier=Tier.AUTO,
                        fix_command=base_url.rstrip("/").removesuffix("/v1"),
                        destination="shell environment",
                    )
                )
            if "localhost" in base_url and "127.0.0.1" not in base_url:
                findings.append(
                    Finding(
                        code="loopback_dual_stack",
                        message=(
                            "localhost may resolve to ::1 where the proxy is not "
                            "listening. If connections fail, retry with 127.0.0.1."
                        ),
                        severity=Severity.INFO,
                    )
                )

        workspace = env.get("CLAUDE_WORKSPACE", "").strip()
        allowed = env.get("ALLOWED_DIR", "").strip()
        if allowed == "" and workspace:
            findings.append(
                Finding(
                    code="allowed_dir_empty",
                    message=(
                        "ALLOWED_DIR is empty, so no directory is permitted and "
                        "agent sessions will refuse to act."
                    ),
                    severity=Severity.ERROR,
                )
            )
        if (
            workspace
            and allowed
            and workspace != allowed
            and not _is_within(allowed, workspace)
        ):
            findings.append(
                Finding(
                    code="workspace_outside_allowed_dir",
                    message=(
                        "CLAUDE_WORKSPACE sits outside ALLOWED_DIR. The agent "
                        "cannot read its own workspace."
                    ),
                    severity=Severity.ERROR,
                    tier=Tier.ASK,
                    destination="config: align CLAUDE_WORKSPACE or ALLOWED_DIR",
                )
            )

        thinking = env.get("ENABLE_THINKING", "").strip().lower()
        if thinking in {"0", "false", "no", "off"}:
            findings.append(
                Finding(
                    code="thinking_disabled",
                    message=(
                        "ENABLE_THINKING is false, so reasoning output and Claude "
                        "thinking blocks are suppressed."
                    ),
                    severity=Severity.INFO,
                )
            )

        model = env.get("MODEL", "").strip()
        if model and "/" not in model:
            findings.append(
                Finding(
                    code="model_missing_provider_prefix",
                    message=(
                        "MODEL has no provider prefix (e.g. nvidia_nim/...). The "
                        "router cannot resolve it."
                    ),
                    severity=Severity.ERROR,
                    tier=Tier.AUTO,
                    destination="MODEL_OPUS / MODEL_SONNET / MODEL_HAIKU in .env",
                )
            )

        return tuple(findings)


@dataclass(frozen=True, slots=True)
class GitStateCheck:
    """Flags git states that commonly cost time (wrong branch, dirty tree).

    When ``branch``/``has_uncommitted`` are given they win, so callers and tests
    stay deterministic. Otherwise the live repository state at ``context.cwd`` is
    read, and the check is skipped when ``cwd`` is not a git repo.
    """

    branch: str | None = None
    protected_branches: tuple[str, ...] = ("main", "master")
    has_uncommitted: bool | None = None
    name: str = "git_state"

    def run(self, context: CheckContext) -> Sequence[Finding]:
        branch = self.branch
        has_uncommitted = self.has_uncommitted

        if branch is None or has_uncommitted is None:
            state = read_git_state(context.cwd)
            if not state.available:
                return ()
            branch = branch if branch is not None else state.branch
            has_uncommitted = (
                has_uncommitted
                if has_uncommitted is not None
                else state.has_uncommitted
            )

        findings: list[Finding] = []

        if branch and branch in self.protected_branches and has_uncommitted:
            findings.append(
                Finding(
                    code="committing_on_protected_branch",
                    message=(
                        f"You are on '{branch}' with uncommitted changes. "
                        "Create a feature branch before committing."
                    ),
                    severity=Severity.ERROR,
                    tier=Tier.ASK,
                    fix_command="git switch -c feature/<short-name>",
                    destination=f"a new branch off {branch}",
                )
            )

        if has_uncommitted and not findings:
            findings.append(
                Finding(
                    code="uncommitted_changes",
                    message="Working tree has uncommitted changes.",
                    severity=Severity.INFO,
                    tier=Tier.ASK,
                )
            )

        return tuple(findings)


def current_os_user() -> str:
    """Return the OS profile name for this machine, e.g. ``LENOVO``.

    Uses ``USERPROFILE`` so it follows the real Windows profile, and falls back to
    ``USERNAME``/``getpass`` on other platforms.
    """
    profile = os.environ.get("USERPROFILE") or ""
    if profile:
        name = PureWindowsPath(profile).name
        if name:
            return name
    return os.environ.get("USERNAME") or getpass.getuser()


_HOME_PROFILE_PATTERN = re.compile(
    r"^[A-Za-z]:/Users/(?P<user>[^/]+)(?P<rest>/.*)?$", re.IGNORECASE
)


@dataclass(frozen=True, slots=True)
class DestinationCheck:
    """Validates a proposed deploy destination before anything is placed there."""

    destination: str
    os_user: str | None = None
    name: str = "destination"

    def run(self, context: CheckContext) -> Sequence[Finding]:
        dest = self.destination.strip()
        if not dest:
            return (
                Finding(
                    code="destination_missing",
                    message="No destination given; the fix has nowhere to land.",
                    severity=Severity.ERROR,
                    tier=Tier.ASK,
                ),
            )

        normalized = dest.replace("\\", "/")
        with_slash = normalized if normalized.endswith("/") else f"{normalized}/"
        unsafe = {item.lower() for item in _UNSAFE_DESTINATIONS}
        findings: list[Finding] = []

        if with_slash.lower() in unsafe or normalized.rstrip("/").lower() in unsafe:
            findings.append(
                Finding(
                    code="unsafe_destination",
                    message=(
                        f"'{dest}' is a system location. Never deploy project files "
                        "there. Use a dedicated projects directory."
                    ),
                    severity=Severity.ERROR,
                    tier=Tier.ASK,
                )
            )

        match = _HOME_PROFILE_PATTERN.match(normalized)
        os_user = self.os_user or current_os_user()
        if match and match.group("user") != os_user:
            findings.append(
                Finding(
                    code="destination_wrong_profile",
                    message=(
                        f"'{dest}' is under a different Windows profile. This "
                        f"machine's profile is C:/Users/{os_user}."
                    ),
                    severity=Severity.ERROR,
                    destination=f"C:/Users/{os_user}/...",
                    tier=Tier.ASK,
                )
            )

        return tuple(findings)


@dataclass(frozen=True, slots=True)
class SecretLeakCheck:
    """Blocks commands or content that would expose a secret in plaintext.

    Detection is both name-based (``KEY=value`` assignments) and pattern-based
    (recognisable key shapes such as ``nvapi-``), so a secret pasted without its
    variable name is still caught.
    """

    text: str
    name: str = "secret_leak"

    def run(self, context: CheckContext) -> Sequence[Finding]:
        text = self.text

        inlined = [
            Finding(
                code="secret_inlined",
                message=(
                    f"{var} appears to be written inline. Reference it via "
                    "the shell ($env:VAR) or keep it in .env instead."
                ),
                severity=Severity.ERROR,
                tier=Tier.ASK,
            )
            for var in (
                "NVIDIA_NIM_API_KEY",
                "OPENROUTER_API_KEY",
                "DEEPSEEK_API_KEY",
                "ANTHROPIC_AUTH_TOKEN",
            )
            if f"{var}=" in text and not _is_reference(text, var)
        ]

        lowered = text.lower()
        inlined.extend(
            Finding(
                code="secret_display_command",
                message=(
                    f"'{command}' would print secrets to the terminal. "
                    "Grep for the key name instead of the value."
                ),
                severity=Severity.WARNING,
                tier=Tier.NEVER,
            )
            for command in ("cat .env", "type .env", "printenv", "get-content .env")
            if command in lowered
        )

        for match in _SECRET_PATTERNS.finditer(text):
            shape = match.group(0)
            if len(shape.strip()) >= _MIN_SECRET_LENGTH:
                inlined.append(
                    Finding(
                        code="secret_pattern_match",
                        message=(
                            "This looks like a live credential "
                            f"({shape[:9]}..., {len(shape)} chars). "
                            "Never paste it into a command, file, or commit."
                        ),
                        severity=Severity.ERROR,
                        tier=Tier.ASK,
                    )
                )

        return tuple(inlined)


def _is_reference(text: str, var: str) -> bool:
    """True when text refers to ``var`` rather than inlining its value.

    Recognises ``$VAR`` (sh), ``$env:VAR`` (PowerShell), ``%VAR%`` (cmd) and
    ``${VAR}`` (sh braces).
    """
    if f"${var}" in text:
        return True
    if f"$env:{var}" in text:
        return True
    return f"%{var}%" in text or f"${{{var}}}" in text


def _has_unbalanced_quote(cmd: str) -> bool:
    return cmd.count('"') % 2 == 1 or cmd.count("'") % 2 == 1


def _unquoted_segments(cmd: str) -> list[str]:
    """Split a command into whitespace-separated tokens, ignoring quoted spans.

    Quoted regions are dropped so a quoted path with spaces is not misread.
    """
    segments: list[str] = []
    current: list[str] = []
    inside = False
    quote_char = ""
    for char in cmd:
        if inside:
            if char == quote_char:
                inside = False
            continue
        if char in "\"'":
            inside = True
            quote_char = char
            current.append(" ")
            continue
        if char == " ":
            if current:
                segments.append("".join(current))
                current = []
            continue
        current.append(char)
    if current:
        segments.append("".join(current))
    return segments


def _is_path_fragment(token: str) -> bool:
    """Whether a token looks like part of a filesystem path.

    Requires an *internal* slash so Windows switches (``/PID``, ``/F``) and
    options (``-n``) are not mistaken for paths.
    """
    if not token or token.startswith("-"):
        return False
    return "/" in token[1:] or "\\" in token[1:]


def _has_space_in_unquoted_path(cmd: str) -> bool:
    """Detect a run of path-like tokens that a shell would split apart."""
    return sum(1 for token in _unquoted_segments(cmd) if _is_path_fragment(token)) >= 2


def _split_command(cmd: str) -> list[str] | None:
    """Tokenise a command shell-style, or None when quoting is unbalanced.

    Using shlex (rather than a trailing-run heuristic) keeps flags that appear
    *after* a path attached to the command instead of being swallowed into it.
    """
    try:
        lexer = shlex.shlex(cmd, posix=True, punctuation_chars=True)
        lexer.whitespace_split = True
        return list(lexer)
    except ValueError:
        return None


def _command_runs(tokens: list[str]) -> list[list[str]]:
    """Group tokens into maximal alternating runs of path fragments / others."""
    groups: list[list[str]] = []
    current: list[str] = []
    current_is_path = False
    for token in tokens:
        is_path = _is_path_fragment(token)
        if current and is_path != current_is_path:
            groups.append(current)
            current = []
        current_is_path = is_path
        current.append(token)
    if current:
        groups.append(current)
    return groups


def _quote_paths(cmd: str) -> str:
    """Quote only the split path fragments, leaving flags and other tokens intact.

    A run of two or more path fragments is one path the shell split (e.g.
    ``cd C:/Users/me/My Sites/app``). Those fragments are rejoined and quoted as a
    single argument. The leading group is left alone because it usually holds the
    command itself, and flags keep their position so ``--verbose`` stays a flag.
    """
    tokens = _split_command(cmd)
    if tokens is None:
        return cmd

    rebuilt: list[str] = []
    for position, group in enumerate(_command_runs(tokens)):
        is_path_run = _is_path_fragment(group[0])
        if is_path_run and position > 0 and len(group) >= 2:
            rebuilt.append(f'"{" ".join(group)}"')
        else:
            rebuilt.extend(group)
    return " ".join(rebuilt)


def _target_within_cwd(cmd: str, cwd: str) -> bool:
    """Whether a bare ``cd <dir>`` stays inside the current working directory.

    Relative targets (``./src``, ``../lib``, ``src``) stay local; absolute paths
    and drive-letter paths (``C:/...``) leave the workspace.
    """
    target = cmd.strip()[3:].strip().strip("\"'")
    if not target:
        return True
    if target.startswith(("/", "\\")):
        return False
    if ":" in target[:2]:
        return False
    if target in (".", ".."):
        return target == "."
    # PurePosixPath drops "./", so test the raw string for the relative marker.
    return not target.startswith("../")


def _is_within(parent: str, child: str) -> bool:
    """Whether ``child`` is the same as, or inside, ``parent``."""
    parent_norm = parent.replace("\\", "/").rstrip("/").lower()
    child_norm = child.replace("\\", "/").rstrip("/").lower()
    return child_norm == parent_norm or child_norm.startswith(f"{parent_norm}/")


def default_checks(env: Mapping[str, str] | None = None) -> tuple[Check, ...]:
    """Return the standard rule set for a given environment snapshot.

    Only the destination check takes the environment; secrets are not scanned
    here, because values that legitimately live in ``.env`` are not the mistake
    this guard is for. :class:`SecretLeakCheck` is applied to a specific command
    or file the user proposes writing instead.
    """
    environ = dict(env or {})
    allowed_dir = environ.get("ALLOWED_DIR", "")
    checks: list[Check] = [EnvConfigCheck()]
    if allowed_dir.strip():
        checks.append(DestinationCheck(destination=allowed_dir))
    return tuple(checks)
