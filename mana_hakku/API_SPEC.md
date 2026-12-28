# Mana Hakku API Specification

Base path: `/api/mana-hakku`

All mutations use JSON. Session cookies are HTTP-only. Privileged mutations
require server-side role authorization.

## Authentication

- `POST /auth/register` — create a resident account with consent.
- `POST /auth/login` — create a server-side session.
- `POST /auth/logout` — revoke the current session.
- `GET /auth/me` — return the current identity and roles.

## Citizen services

- `POST /tokens` — create a token and public board record.
- `GET /tokens/{id}` — retrieve public token data.
- `POST /chat/messages` — post a real problem or emoji celebration.
- `GET /chat/messages` — retrieve public chat.
- `GET /board` — retrieve public complaints.
- `POST /board/{id}/me-too` — increment a public me-too count.
- `POST /sos` — create a confidential SOS case.
- `POST /emergency` — create an emergency request with consent.

## Healthcare and education

- `GET /healthcare/centres` — verified centres only.
- `POST /healthcare/appointments` — create an appointment for a verified centre.
- `POST /education/cases` — create a confidential safeguarding case.

## Governance

- `POST /ratings` — record a verified-transaction rating.
- `POST /volunteer/assignments` — role-protected assignment.
- `POST /performance/weekly` — role-protected 49% calculation.
- `GET /admin/overview` — role-protected overview.
- `GET /admin/audit` — role-protected audit events.
- `GET /admin/integrations` — provider integration status.

## Status semantics

- `saved_local` — browser-only pending request.
- `submitted` — server received the request.
- `acknowledged` — authorized provider acknowledged it.
- `dispatched` — provider confirmed dispatch.
- `arrival_confirmed` — provider confirmed arrival.

The frontend must never display `dispatched` or `arrival_confirmed` without
provider confirmation.
