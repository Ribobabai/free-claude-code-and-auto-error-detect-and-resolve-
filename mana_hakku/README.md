# Mana Hakku Live Backend

This package provides the server-backed foundation for the existing `palasa/`
frontend. It is mounted by `server:app` and is served from one FastAPI process.

## Run

```powershell
cd C:\Users\LENOVO\Desktop\free-claude-code
uv run uvicorn server:app --host 127.0.0.1 --port 8080
```

Open `http://127.0.0.1:8080/palasa/`.

## API

The API base is `/api/mana-hakku`.

- `GET /health`
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/logout`
- `GET /auth/me`
- `GET/PUT /state`
- `POST/GET /tokens`
- `POST/GET /chat/messages`
- `GET /board`
- `POST /board/{id}/me-too`
- `POST /sos`
- `POST /emergency`
- `GET /healthcare/centres`
- `POST /healthcare/appointments`
- `POST /education/cases`
- `POST /ratings`
- `POST /volunteer/assignments`
- `POST /performance/weekly`
- `GET /admin/overview`
- `GET /admin/audit`
- `GET /admin/integrations`
- `POST /ai/chat`

## Database

The default database is `mana_hakku.db` at the repository root. Set
`MANA_HAKKU_DATABASE_URL` to a SQLite URL for another local database.
The repository boundary is designed to move to PostgreSQL in production.

## Security and integrations

Authentication uses Argon2 password hashes and server-side HTTP-only sessions.
Privileged roles support TOTP MFA. Sensitive authorization is server-side.
The backend does not claim live Aadhaar, OTP, ambulance, police, hospital,
WhatsApp, government or AI integrations. Provider adapters remain
integration-ready until credentials and approvals are present.

## Tests

```powershell
uv run pytest mana_hakku/tests -q
```
