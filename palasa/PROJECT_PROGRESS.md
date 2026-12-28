# Mana Hakku — Progress Checkpoint

## Current status

The Palasa Mandal Portal has been transformed into the Mana Hakku static
application for Brahmanatharla, while preserving the existing feature modules
and offline-first architecture.

The current Git branch is `mana-hakku`; the source folder is `palasa/`.
The complete Phase 1 source was restored from Git commit `1722250`.

## Completed

- Restored `index.html` and local script load order.
- Added Mana Hakku welcome and cascading location-selection flow.
- Added persisted location state; Brahmanatharla is the only supported village.
- Added Mana Hakku dashboard and village-specific routes.
- Added village information/map, schemes, development, announcements,
  education/healthcare, agriculture, ambulance fallback, and demo admin sign-in.
- Preserved token, chat, board, SOS, business/jobs, Telugu agent, assistant,
  crime routing, QR, cross-tab sync, and seven games.
- Updated bilingual identity and Brahmanatharla seed village.
- Expanded route tests to cover new routes.
- Updated README with current limitations and test commands.
- Applied the exact `MANA HAKKU – మన హక్కు | మన ఊరు` identity.
- Added a modern green village theme and local CSS/DOM ambient scene.
- Added a continuously wandering farmer character and flying birds.
- Added reduced-motion support and non-blocking pointer behavior.
- Added centralized Phase 2 Telugu/English dictionary.
- Added command-centre statistics, milestone policy and weekly calendar preview.
- Added a 23-card Phase 2 integration-ready preview.
- Added local demo flows for consent, discussion, AI guidance, emergency queue,
  healthcare, education, ratings, volunteer routing and performance scoring.
- Added IndexedDB emergency queue, PWA manifest, Service Worker and offline status.
- Added original local logo, favicon and village scene assets.
- Merged Phase 1 and Phase 2 into one frontend.
- Added `mana_hakku` FastAPI backend with SQLite persistence.
- Added server-side registration/login, sessions, Argon2 hashing and role authorization.
- Added API-first frontend synchronization with IndexedDB pending queue.
- Added live citizen, emergency, healthcare, education, ratings, volunteer,
  performance, assistant, audit and integration-status endpoints.
- Added shared footer Terms and Conditions and exact “Designed by RIBOBabAI”.
- Merged the 23 Phase 2 modules into the main `#/home` Village Command Centre.
- Removed the separate `#/phase2` route and Phase 2 dashboard button.
- Added required blank VCC forms and detailed integration requirement records.
- Added explicit live API status and server-unavailable behavior.
- Added one-server static frontend and API serving at `/palasa/` and
  `/api/mana-hakku/*`.

## Verification

All current suites pass:

```
node palasa/tests/verify.mjs
node palasa/tests/qr-playwright.mjs
node palasa/tests/routes-playwright.mjs
```

The route suite verifies the welcome/location flow, every existing and new
route, all seven games, cross-tab token sync, browser console/page errors,
exact identity, ambient scene, 320px/desktop layout, reduced motion,
command-centre calendar, merged 23-card VCC, required blank forms, and footer.

Backend tests cover database migrations, duplicate identifiers, authentication,
 public-state privacy, one-server static serving and API health.

## Known limitations

- The location database currently contains only the Brahmanatharla pilot.
- Village history, representatives, facilities, schemes and official links are
  editable sample content until verified.
- AI, admin authentication, ambulance dispatch, police/government notification,
  SMS/WhatsApp, and cross-device sync remain simulated or local fallbacks.
- `localStorage`/BroadcastChannel are demo storage, not secure backend security.
- No Aadhaar, biometric, healthcare, emergency dispatch, AI, police,
  government, or WhatsApp integration is live.
- Real identity, OTP, hospital, police, ambulance, WhatsApp, AI, analytics,
  audit, and backend integrations require credentials, approvals and server-side infrastructure.
- Aadhaar, OTP, ambulance dispatch, police, hospital, WhatsApp, government and
  AI providers remain integration-ready until credentials and approvals exist.
- Deployment requires explicit user approval.

## Next approved action

The Phase 1 + Phase 2 live-backend merge is ready for local preview. Production
deployment requires qualified legal review, HTTPS, MFA/recovery, backups,
penetration testing, and approved external provider credentials.
