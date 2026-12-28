from pathlib import Path

from mana_hakku.auth import AuthService
from mana_hakku.database import Database


def test_register_login_logout_and_session_expiry(tmp_path: Path) -> None:
    database = Database(f"sqlite:///{tmp_path / 'mana-hakku.db'}")
    database.initialize()
    auth = AuthService(database)

    account = auth.register(
        identifier="resident@example.test",
        password="StrongPassword123!",
        full_name="Test Resident",
        phone="+91 90000 00000",
        village="Brahmanatharla",
    )
    assert account["identifier"] == "resident@example.test"

    session = auth.login(
        identifier="resident@example.test",
        password="StrongPassword123!",
        totp_code=None,
    )
    assert session["user_id"] == account["id"]
    assert auth.get_session(session["id"])["user_id"] == account["id"]

    auth.logout(session["id"])
    assert auth.get_session(session["id"]) is None


def test_invalid_password_and_duplicate_registration_fail(tmp_path: Path) -> None:
    database = Database(f"sqlite:///{tmp_path / 'mana-hakku.db'}")
    database.initialize()
    auth = AuthService(database)

    auth.register(
        identifier="resident@example.test",
        password="StrongPassword123!",
        full_name="Test Resident",
        phone="+91 90000 00000",
        village="Brahmanatharla",
    )

    try:
        auth.login(
            identifier="resident@example.test",
            password="wrong",
            totp_code=None,
        )
    except ValueError as error:
        assert "invalid credentials" in str(error)
    else:
        raise AssertionError("invalid password was accepted")

    try:
        auth.register(
            identifier="resident@example.test",
            password="AnotherStrongPassword123!",
            full_name="Duplicate Resident",
            phone="+91 90000 00001",
            village="Brahmanatharla",
        )
    except ValueError as error:
        assert "already exists" in str(error)
    else:
        raise AssertionError("duplicate registration was accepted")
