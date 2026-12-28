from pathlib import Path

from fastapi.testclient import TestClient

from mana_hakku.app import create_mana_hakku_app


def test_one_server_serves_frontend_and_api(tmp_path: Path) -> None:
    app = create_mana_hakku_app(f"sqlite:///{tmp_path / 'mana-hakku.db'}")
    client = TestClient(app)

    index = client.get("/palasa/")
    assert index.status_code == 200
    assert "Mana Hakku" in index.text

    manifest = client.get("/palasa/manifest.webmanifest")
    assert manifest.status_code == 200
    assert manifest.json()["short_name"] == "Mana Hakku"

    health = client.get("/api/mana-hakku/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"
