# Mana Hakku Database Schema

The current local database is SQLite. The repository interface is designed so
production can move to PostgreSQL without changing route contracts.

Core tables:

- `locations` — supported village hierarchy.
- `users`, `residents`, `roles`, `user_roles` — identity and RBAC.
- `sessions`, `consents` — secure session and consent records.
- `audit_events` — append-only administrative trace.
- `requests`, `request_events` — token, complaint and routing lifecycle.
- `chat_messages`, `board_posts` — public discussion and complaint board.
- `sos_cases`, `emergency_requests` — private safety records.
- `healthcare_centres`, `appointments` — healthcare workflow.
- `education_cases` — confidential child safeguarding.
- `ratings` — transaction-linked official reviews.
- `volunteer_assignments` — department routing.
- `announcements` — approved public notices.
- `performance_periods` — human-reviewed performance score.
- `integration_status` — provider readiness.
- `app_state` — public frontend synchronization only.

Sensitive fields are never placed in `app_state`. Private phone, SOS, medical,
child-protection and emergency details remain in their dedicated server tables.
