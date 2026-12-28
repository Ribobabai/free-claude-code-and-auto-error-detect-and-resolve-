"""SQLite database lifecycle for Mana Hakku."""

from __future__ import annotations

import os
import sqlite3
from pathlib import Path
from urllib.parse import unquote, urlparse


class Database:
    def __init__(self, url: str | None = None) -> None:
        default_path = Path(__file__).resolve().parent.parent / "mana_hakku.db"
        self.url = url or os.environ.get(
            "MANA_HAKKU_DATABASE_URL",
            f"sqlite:///{default_path}",
        )

    def _path(self) -> Path:
        parsed = urlparse(self.url)
        if parsed.scheme != "sqlite":
            raise ValueError("Local Mana Hakku database must use sqlite://")
        path = unquote(parsed.path)
        if parsed.netloc:
            path = f"//{parsed.netloc}{path}"
        if path.startswith("/./"):
            path = path[2:]
        elif os.name == "nt" and len(path) >= 3 and path[0] == "/" and path[2] == ":":
            path = path[1:]
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        return target

    def connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self._path())
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA journal_mode = WAL")
        connection.execute("PRAGMA busy_timeout = 5000")
        return connection

    def initialize(self) -> None:
        migration = Path(__file__).with_name("migrations") / "001_initial.sql"
        with self.connect() as connection:
            connection.executescript(migration.read_text(encoding="utf-8"))
            connection.commit()

    def fetch_one(self, sql: str, params: tuple[object, ...] = ()) -> sqlite3.Row | None:
        with self.connect() as connection:
            return connection.execute(sql, params).fetchone()

    def fetch_all(self, sql: str, params: tuple[object, ...] = ()) -> list[sqlite3.Row]:
        with self.connect() as connection:
            return connection.execute(sql, params).fetchall()

    def execute(self, sql: str, params: tuple[object, ...] = ()) -> int:
        with self.connect() as connection:
            cursor = connection.execute(sql, params)
            connection.commit()
            return cursor.lastrowid or cursor.rowcount
