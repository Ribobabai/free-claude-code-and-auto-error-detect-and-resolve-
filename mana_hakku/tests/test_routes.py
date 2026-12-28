from pathlib import Path

from fastapi.testclient import TestClient

from mana_hakku.app import create_mana_hakku_app


def test_auth_and_public_state_routes(tmp_path: Path) -> None:
    app = create_mana_hakku_app(f"sqlite:///{tmp_path / 'mana-hakku.db'}")
    client = TestClient(app)

    health = client.get("/api/mana-hakku/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"

    register = client.post(
        "/api/mana-hakku/auth/register",
        json={
            "identifier": "resident@example.test",
            "password": "StrongPassword123!",
            "full_name": "Test Resident",
            "phone": "+91 90000 00000",
            "village": "Brahmanatharla",
        },
    )
    assert register.status_code == 201

    login = client.post(
        "/api/mana-hakku/auth/login",
        json={
            "identifier": "resident@example.test",
            "password": "StrongPassword123!",
        },
    )
    assert login.status_code == 200
    assert login.json()["authenticated"] is True

    me = client.get("/api/mana-hakku/auth/me")
    assert me.status_code == 200
    assert me.json()["identifier"] == "resident@example.test"

    state = client.put(
        "/api/mana-hakku/state",
        json={"data": {"tickets": [], "chat": [], "sos": [{"private": "secret"}]}},
    )
    assert state.status_code == 200
    public_state = client.get("/api/mana-hakku/state").json()["data"]
    assert "sos" not in public_state
