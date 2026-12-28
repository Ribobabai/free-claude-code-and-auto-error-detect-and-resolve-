# Mana Hakku Security Review

## Implemented in the live foundation

- Argon2 password hashing.
- Server-side HTTP-only sessions.
- TOTP MFA support for privileged roles.
- Server-side role authorization.
- SQLite foreign keys and WAL mode.
- Safe frontend DOM APIs.
- Public/private data separation.
- Explicit integration status and fail-closed provider behavior.

## Required before production

- HTTPS and secure cookie configuration.
- CSRF protection for authenticated mutations.
- Rate limiting and abuse detection.
- Server-side encrypted storage and key management.
- MFA enrollment and recovery.
- Secure file uploads and malware scanning.
- Backups, restore testing and retention controls.
- Penetration testing and incident-response exercises.
- Qualified Indian legal review for Aadhaar, healthcare, child protection,
  women's safety, consent, retention and breach response.

No absolute security or leak-prevention claim is made.
