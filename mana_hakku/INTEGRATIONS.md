# Mana Hakku Integration Configuration

No external provider credential is stored in frontend JavaScript.

## Integration-ready providers

- Aadhaar/approved identity provider
- OTP provider
- Ambulance dispatcher
- Police/legal escalation
- Hospital management
- WhatsApp provider
- AI provider
- Privacy-respecting analytics

Each provider must expose:

- `status` — not_configured, configured, unavailable, live
- `submit` — provider-specific request
- `acknowledge` — provider confirmation
- `health` — connectivity check

The application must fail closed and display an explicit integration status.
