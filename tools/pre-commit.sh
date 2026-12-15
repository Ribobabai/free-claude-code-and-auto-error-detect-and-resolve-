#!/usr/bin/env sh
# Pre-commit hook: run the repo's required checks before allowing a commit.
#
# Install by symlinking or copying into .git/hooks/pre-commit:
#     cp tools/pre-commit.sh .git/hooks/pre-commit
#     chmod +x .git/hooks/pre-commit
#
# Checks, in the order AGENTS.md requires:
#   1. ruff format (as a check)
#   2. ruff check (lint)
#   3. ty check (types)
#   4. pytest
#   5. guardian (read-only report of any finding that would block CI)
#
# Any failure aborts the commit. To bypass, the user must pass --no-verify, which
# guardian flags as a finding in its own log.

set -eu

REPO_ROOT=$(git rev-parse --show-toplevel)
cd "$REPO_ROOT"

echo "pre-commit: ruff format" >&2
uv run ruff format --check . >&2

echo "pre-commit: ruff check" >&2
uv run ruff check . >&2

echo "pre-commit: ty check" >&2
uv run ty check >&2

echo "pre-commit: pytest" >&2
uv run pytest -q >&2

echo "pre-commit: guardian" >&2
if ! uv run python -m cli.guardian.cli env --set CLAUDE_WORKSPACE=./agent_workspace --set ALLOWED_DIR="${PWD}"; then
    echo "pre-commit: guardian reported findings (see above)" >&2
    exit 1
fi

echo "pre-commit: all checks passed" >&2