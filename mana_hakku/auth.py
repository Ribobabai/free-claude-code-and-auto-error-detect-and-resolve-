"""Server-side authentication, sessions, MFA and role authorization."""

from __future__ import annotations

import secrets
from datetime import UTC, datetime, timedelta

import pyotp
import sqlite3
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import HTTPException, Request

from .database import Database


SESSION_COOKIE = "mana_hakku_session"
SESSION_HOURS = 8


class MfaService:
    def __init__(self, database: Database) -> None:
        self.database = database

    def enroll(self, user_id: str) -> str:
        secret = pyotp.random_base32()
        self.database.execute(
            "UPDATE users SET mfa_secret = ? WHERE id = ?",
            (secret, user_id),
        )
        return secret

    def verify(self, secret: str, code: str | None) -> bool:
        if not code:
            return False
        return pyotp.TOTP(secret).verify(code, valid_window=1)


class AuthService:
    def __init__(self, database: Database) -> None:
        self.database = database
        self.passwords = PasswordHasher()
        self.mfa = MfaService(database)

    def register(
        self,
        *,
        identifier: str,
        password: str,
        full_name: str,
        phone: str,
        village: str,
    ) -> dict[str, object]:
        identifier = identifier.strip().lower()
        full_name = full_name.strip()
        phone = phone.strip()
        if len(identifier) < 3 or len(password) < 12:
            raise ValueError("identifier or password is too short")
        if len(full_name) < 2 or len(phone) < 10:
            raise ValueError("name or phone is invalid")

        location = self.database.fetch_one(
            "SELECT id FROM locations WHERE village = ? AND supported = 1",
            (village,),
        )
        if location is None:
            raise ValueError("unsupported village")

        user_id = f"user-{secrets.token_urlsafe(12)}"
        resident_id = f"resident-{secrets.token_urlsafe(12)}"
        consent_id = f"consent-{secrets.token_urlsafe(12)}"
        now = datetime.now(UTC).isoformat()

        try:
            with self.database.connect() as connection:
                connection.execute(
                    "INSERT INTO users (id, identifier, password_hash, status, created_at) "
                    "VALUES (?, ?, ?, 'active', ?)",
                    (
                        user_id,
                        identifier,
                        self.passwords.hash(password),
                        now,
                    ),
                )
                connection.execute(
                    "INSERT INTO residents "
                    "(id, user_id, full_name, phone_private, village_id, consent_version, created_at) "
                    "VALUES (?, ?, ?, ?, ?, '2026-12-25', ?)",
                    (
                        resident_id,
                        user_id,
                        full_name,
                        phone,
                        location["id"],
                        now,
                    ),
                )
                connection.execute(
                    "INSERT INTO user_roles (user_id, role_id, scope_village_id) "
                    "VALUES (?, 'role-citizen', ?)",
                    (user_id, location["id"]),
                )
                connection.execute(
                    "INSERT INTO consents "
                    "(id, user_id, consent_type, version, accepted_at) "
                    "VALUES (?, ?, 'resident_registration', '2026-12-25', ?)",
                    (consent_id, user_id, now),
                )
                connection.commit()
        except sqlite3.IntegrityError as error:
            if "UNIQUE constraint failed" in str(error):
                raise ValueError("identifier already exists") from error
            raise

        return {
            "id": user_id,
            "identifier": identifier,
            "full_name": full_name,
            "village": village,
            "status": "active",
        }

    def login(
        self,
        *,
        identifier: str,
        password: str,
        totp_code: str | None,
    ) -> dict[str, object]:
        user = self.database.fetch_one(
            "SELECT id, identifier, password_hash, mfa_secret, status "
            "FROM users WHERE identifier = ?",
            (identifier.strip().lower(),),
        )
        if user is None or user["status"] != "active":
            raise ValueError("invalid credentials")

        try:
            valid = self.passwords.verify(user["password_hash"], password)
        except VerifyMismatchError:
            valid = False
        if not valid:
            raise ValueError("invalid credentials")

        if user["mfa_secret"]:
            if not self.mfa.verify(user["mfa_secret"], totp_code):
                raise ValueError("mfa required")

        session_id = secrets.token_urlsafe(32)
        csrf_token = secrets.token_urlsafe(24)
        now = datetime.now(UTC)
        expires = now + timedelta(hours=SESSION_HOURS)
        self.database.execute(
            "INSERT INTO sessions (id, user_id, csrf_token, expires_at, created_at) "
            "VALUES (?, ?, ?, ?, ?)",
            (
                session_id,
                user["id"],
                csrf_token,
                expires.isoformat(),
                now.isoformat(),
            ),
        )
        return {
            "id": session_id,
            "user_id": user["id"],
            "csrf_token": csrf_token,
            "expires_at": expires.isoformat(),
        }

    def get_session(self, session_id: str) -> dict[str, object] | None:
        session = self.database.fetch_one(
            "SELECT id, user_id, csrf_token, expires_at FROM sessions WHERE id = ?",
            (session_id,),
        )
        if session is None:
            return None
        if datetime.fromisoformat(session["expires_at"]) <= datetime.now(UTC):
            self.database.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
            return None
        return dict(session)

    def logout(self, session_id: str) -> None:
        self.database.execute("DELETE FROM sessions WHERE id = ?", (session_id,))

    def roles_for(self, user_id: str) -> list[str]:
        rows = self.database.fetch_all(
            "SELECT r.name FROM roles r "
            "JOIN user_roles ur ON ur.role_id = r.id "
            "WHERE ur.user_id = ?",
            (user_id,),
        )
        return [row["name"] for row in rows]

    def user_for_session(self, session_id: str) -> dict[str, object] | None:
        session = self.get_session(session_id)
        if session is None:
            return None
        user = self.database.fetch_one(
            "SELECT u.id, u.identifier, u.status, r.full_name, r.phone_private, "
            "r.village_id FROM users u "
            "JOIN residents r ON r.user_id = u.id WHERE u.id = ?",
            (session["user_id"],),
        )
        if user is None:
            return None
        result = dict(user)
        result["roles"] = self.roles_for(user["id"])
        result["csrf_token"] = session["csrf_token"]
        return result


def get_current_user(request: Request) -> dict[str, object]:
    auth: AuthService = request.app.state.mana_hakku_auth
    session_id = request.cookies.get(SESSION_COOKIE)
    if not session_id:
        raise HTTPException(status_code=401, detail="authentication required")
    user = auth.user_for_session(session_id)
    if user is None:
        raise HTTPException(status_code=401, detail="session expired")
    return user


def require_roles(*roles: str):
    def dependency(request: Request) -> dict[str, object]:
        user = get_current_user(request)
        if not set(roles).intersection(user.get("roles", [])):
            raise HTTPException(status_code=403, detail="insufficient role")
        return user

    return dependency
