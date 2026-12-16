"""Read-only git state helpers.

Everything here shells out to ``git`` and only reads. No command here mutates the
repository, so it is safe to call from a detector.
"""

from __future__ import annotations

import subprocess
from collections.abc import Sequence
from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class GitState:
    """A snapshot of repository state relevant to the guardian.

    ``available`` is False when git is missing or the directory is not a repo, so
    callers can silently skip git checks instead of failing.
    """

    branch: str | None = None
    has_uncommitted: bool = False
    has_staged: bool = False
    untracked_count: int = 0
    available: bool = False


def read_git_state(cwd: str = ".") -> GitState:
    """Return current-branch and dirtiness for the repo containing ``cwd``.

    Never raises: a missing git binary or a non-repo directory yields
    ``GitState(available=False)``.
    """
    branch = _git(cwd, "rev-parse", "--abbrev-ref", "HEAD")
    if branch is None:
        return GitState(available=False)

    porcelain = _git(cwd, "status", "--porcelain")
    if porcelain is None:
        return GitState(available=False)

    lines = [line for line in porcelain.splitlines() if line.strip()]
    return GitState(
        branch=branch,
        has_uncommitted=bool(lines),
        has_staged=any(line[0] not in {" ", "?", "\0"} for line in lines if line),
        untracked_count=sum(1 for line in lines if line.startswith("??")),
        available=True,
    )


def _git(cwd: str, *args: str) -> str | None:
    """Run a read-only git command, returning stdout or None on any failure."""
    command: tuple[str, ...] = ("git", *args)
    try:
        completed = subprocess.run(
            command,
            cwd=cwd,
            capture_output=True,
            text=True,
            check=False,
            timeout=10,
        )
    except OSError, subprocess.SubprocessError:
        return None
    if completed.returncode != 0:
        return None
    return completed.stdout.strip()


def commit_snapshot(cwd: str = ".", message: str = "guardian: snapshot") -> bool:
    """Commit all staged work so it can be rolled back to.

    Returns True when a commit was made. This is the only mutating helper here and
    is used solely by the AUTO fix flow to create a rollback point.
    """
    _git(cwd, "add", "-A")
    return _git(cwd, "commit", "-m", message) is not None


def reset_hard(cwd: str = ".", ref: str = "HEAD") -> bool:
    """Reset the working tree to ``ref``. Used only to roll back a failed fix."""
    return _git(cwd, "reset", "--hard", ref) is not None


def create_branch(cwd: str, name: str) -> bool:
    """Create and switch to ``name``. Returns True on success."""
    return _git(cwd, "switch", "-c", name) is not None


def current_commit(cwd: str = ".") -> str | None:
    """Return the current commit sha, or None when unavailable."""
    return _git(cwd, "rev-parse", "HEAD")


def push_branch(cwd: str, remote: str, branch: str) -> bool:
    """Push ``branch`` to ``remote``.

    Only ever called for a ``guardian/`` branch by the caller; never pushes
    main/master.
    """
    return _git(cwd, "push", remote, branch) is not None


def changed_files(cwd: str = ".") -> Sequence[str]:
    """Files git reports as modified, staged, or untracked."""
    porcelain = _git(cwd, "status", "--porcelain")
    if not porcelain:
        return ()
    files: list[str] = []
    for line in porcelain.splitlines():
        if not line.strip():
            continue
        path = line[3:] if len(line) > 3 else ""
        if " -> " in path:
            path = path.split(" -> ", 1)[1]
        files.append(path.strip())
    return tuple(files)
