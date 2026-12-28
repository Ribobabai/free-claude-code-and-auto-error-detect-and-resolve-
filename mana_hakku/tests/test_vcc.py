from pathlib import Path

from fastapi.testclient import TestClient

from mana_hakku.app import create_mana_hakku_app


def test_vcc_overview_calendar_forms_and_integrations(tmp_path: Path) -> None:
    app = create_mana_hakku_app(f"sqlite:///{tmp_path / 'mana-hakku.db'}")
    client = TestClient(app)

    overview = client.get("/api/mana-hakku/vcc/overview")
    assert overview.status_code == 200
    assert overview.json()["village"] == "Brahmanatharla"
    assert overview.json()["mode"] == "live_api"

    calendar = client.get("/api/mana-hakku/vcc/calendar")
    assert calendar.status_code == 200
    assert len(calendar.json()["events"]) == 7

    form = client.post(
        "/api/mana-hakku/vcc/forms/resident_registration",
        json={
            "idempotency_key": "resident-form-1",
            "consent": True,
            "data": {
                "full_name": "Demo Resident",
                "phone": "+91 90000 00000",
                "village": "Brahmanatharla",
            },
        },
    )
    assert form.status_code == 201
    assert form.json()["status"] == "saved"

    duplicate = client.post(
        "/api/mana-hakku/vcc/forms/resident_registration",
        json={
            "idempotency_key": "resident-form-1",
            "consent": True,
            "data": {
                "full_name": "Demo Resident",
                "phone": "+91 90000 00000",
                "village": "Brahmanatharla",
            },
        },
    )
    assert duplicate.status_code == 200
    assert duplicate.json()["idempotent"] is True

    integrations = client.get("/api/mana-hakku/vcc/integrations")
    assert integrations.status_code == 200
    records = integrations.json()["integrations"]
    assert len(records) >= 7
    assert all(record["status"] != "live" for record in records)
    assert all(
        {
            "provider_name",
            "purpose",
            "status",
            "required_credentials",
            "approval_owner",
            "required_data_fields",
            "consent_required",
            "retention",
            "last_verified_at",
            "verification_note",
        }
        <= record.keys()
        for record in records
    )

    unauthorized_status = client.post(
        "/api/mana-hakku/vcc/integrations/otp_provider/status",
        json={"status": "configured", "note": "Test status"},
    )
    assert unauthorized_status.status_code == 401
