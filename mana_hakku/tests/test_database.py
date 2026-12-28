from pathlib import Path

from mana_hakku.database import Database


def test_migrations_create_core_tables(tmp_path: Path) -> None:
    database = Database(f"sqlite:///{tmp_path / 'mana-hakku.db'}")
    database.initialize()

    with database.connect() as connection:
        names = {
            row[0]
            for row in connection.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            )
        }

    assert {"users", "sessions", "requests", "audit_events", "app_state"} <= names


def test_duplicate_user_identifier_is_rejected(tmp_path: Path) -> None:
    database = Database(f"sqlite:///{tmp_path / 'mana-hakku.db'}")
    database.initialize()

    with database.connect() as connection:
        connection.execute(
            "INSERT INTO users (id, identifier, password_hash, status, created_at) "
            "VALUES (?, ?, ?, ?, ?)",
            ("u1", "resident@example.test", "hash", "active", "2026-12-25T00:00:00Z"),
        )
        connection.commit()

    try:
        with database.connect() as connection:
            connection.execute(
                "INSERT INTO users (id, identifier, password_hash, status, created_at) "
                "VALUES (?, ?, ?, ?, ?)",
                ("u2", "resident@example.test", "hash", "active", "2026-12-25T00:00:00Z"),
            )
            connection.commit()
    except Exception as error:
        assert "UNIQUE constraint failed" in str(error)
    else:
        raise AssertionError("duplicate identifier was accepted")
