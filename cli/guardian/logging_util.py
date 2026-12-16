"""Guardian action logging.

Every guardian action is appended to ``guardian.log`` as one JSON object per line
(what happened, why, tier, result). Secrets are never logged: callers pass
``why``/``result`` describing the action, never a credential.
"""

from __future__ import annotations

import json
import time
from collections.abc import Mapping
from pathlib import Path

DEFAULT_LOG_NAME = "guardian.log"

# Keys whose values must never reach the log, even if a caller passes one along.
_FORBIDDEN_MARKERS = ("key", "token", "secret", "password", "passwd", "auth")


def log_path(cwd: str = ".") -> Path:
    """The log file for a working directory."""
    return Path(cwd) / DEFAULT_LOG_NAME


def log_action(action: str, *, why: str = "", result: str = "") -> None:
    """Append one action record to ``guardian.log`` in the current directory."""
    _write(Path.cwd(), action, why=why, result=result)


def log_action_to(cwd: str, action: str, *, why: str = "", result: str = "") -> None:
    """Append one action record to ``guardian.log`` inside ``cwd``."""
    _write(Path(cwd), action, why=why, result=result)


def _write(root: Path, action: str, *, why: str, result: str) -> None:
    record: Mapping[str, object] = {
        "time": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "action": action,
        "why": _scrub(why),
        "result": _scrub(result),
    }
    try:
        with (root / DEFAULT_LOG_NAME).open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(dict(record), sort_keys=True) + "\n")
    except OSError:
        # Logging must never break a fix; a missing log is a degraded audit trail
        # but not a reason to stop.
        return


def _scrub(text: str) -> str:
    """Redact anything that looks like an assignment of a sensitive value."""
    if not text:
        return text
    lowered = text.lower()
    for marker in _FORBIDDEN_MARKERS:
        if f"{marker}=" in lowered:
            return f"[redacted: contains a {marker} assignment]"
    return text


def read_log(cwd: str = ".") -> tuple[dict[str, object], ...]:
    """Return the log records, oldest first (used by tests)."""
    path = log_path(cwd)
    if not path.is_file():
        return ()
    records: list[dict[str, object]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        try:
            parsed = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(parsed, dict):
            records.append(parsed)
    return tuple(records)
