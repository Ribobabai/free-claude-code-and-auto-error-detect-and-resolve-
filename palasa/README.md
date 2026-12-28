# MANA HAKKU – మన హక్కు | మన ఊరు

**Brahmanatharla Village Digital People's Portal**

Palasa Mandal, Srikakulam District, Andhra Pradesh.

English tagline: **Our Right. Our Village. Our Responsibility. Our Future.**

Mana Hakku is a static, offline-first digital home for Brahmanatharla residents.
It preserves the existing Palasa Mandal Portal functionality and adapts it to
the village level.

## Phase 2 Implementation 1

The current Git branch is `mana-hakku`, and the source folder is `palasa/`.
The complete Phase 1 source was restored from Git commit `1722250`.

Implementation 1 adds the exact Mana Hakku identity, a modern green village
theme, and a local animated village scene. The scene uses a CSS/DOM farmer
character and flying birds; it has no external asset or network dependency.

No Aadhaar, biometric, healthcare, emergency dispatch, AI, police, government,
or WhatsApp integration is claimed by this implementation.

## Run the one-server live preview

No build or install is required:

```
cd C:\Users\LENOVO\Desktop\free-claude-code
uv run uvicorn server:app --host 127.0.0.1 --port 8080
```

Open `http://127.0.0.1:8080/palasa/`.

The FastAPI process serves both the frontend and `/api/mana-hakku/*`.
Opening `index.html` directly remains available for the offline static demo,
but API persistence and authentication require the one-server URL.

The main `#/home` screen is the merged Village Command Centre. It contains
the 23 module cards, required blank forms, integration status, live API state,
and the weekly calendar. There is no separate Phase 2 page.

## Supported location

- State: Andhra Pradesh
- District: Srikakulam
- Mandal: Palasa
- Village: Brahmanatharla

Brahmanatharla is the first fully implemented village. Other selections show a
friendly “coming soon” state and do not create fake village portals.

## Features

- Welcome and location selection
- Exact Mana Hakku identity and tagline
- Local green village theme with a non-blocking animated farmer and birds
- Mana Hakku village dashboard
- Token booking, representative appointments, QR receipts and 58mm printing
- Village chat, public problem board, and cross-tab sync
- Private SOS demo and public women's safety team
- Business directory, youth jobs and career guidance
- Telugu agent demo and call-and-record fallback
- Location-scoped demo administrator sign-in and assistant console
- Crime/legal escalation composer
- Village information, Gram Panchayat sample content, schemes, development,
  announcements, education/healthcare, agriculture and village map fallback
- Ambulance fallback and seven children's games
- Live server-backed foundation for auth, state, tokens, chat, board, SOS,
  emergency, healthcare, education, ratings, volunteers, performance,
  assistant dashboard, audit and integration status
- Phase 2 integration-ready preview: command centre, statistics, weekly calendar,
  resident consent demo, discussion, Telugu AI demo, emergency IndexedDB queue,
  healthcare, education, official ratings, volunteer routing, performance,
  administration, legal drafts, and PWA/offline status

Open `#/home` to use the merged Village Command Centre. Its 23 module cards,
required blank forms, integration status and live API state are all on the
main dashboard. Backend-dependent integrations remain explicit: Aadhaar/OTP,
ambulance dispatch, police, hospital, WhatsApp, government and AI providers
require credentials, approval and tested adapters.

## Demo and real integrations

The portal now uses a server-backed API first. `localStorage`, BroadcastChannel,
and IndexedDB remain explicit offline fallbacks. The backend is SQLite-backed
for local/live preview and uses a PostgreSQL-ready repository boundary.

The following are simulated or local fallbacks:

- AI agent replies
- Administrator authentication
- Phone buzz and assistant inbox
- Police/president mail composition
- Ambulance dispatch
- Government scheme links and real village/representative data

No real AI, police, government, SMS, WhatsApp, ambulance, or backend integration
is claimed. Replace the demo seams with a real backend when approved.

## Tests

```
node palasa/tests/verify.mjs
node palasa/tests/qr-playwright.mjs
node palasa/tests/routes-playwright.mjs
pytest mana_hakku/tests -q
```

The verification suite checks parsing, chat rules, token behavior, crime routing,
private SOS storage, security, QR truth, and existing feature regressions.
The Playwright suite walks the welcome, location, dashboard, feature routes,
all seven games, cross-tab sync, browser console errors, 320px/desktop layout,
and reduced-motion behavior. The route suite also checks the command-centre
calendar and the 23-card Phase 2 preview.

## Offline and security

All core assets are local. The app does not need a CDN or build step. Dynamic
user strings use the safe `PalasaUI.el`/`textContent` path; user input never
enters `innerHTML`. Phone numbers and SOS reports stay out of public board/chat
and QR payloads. The app clearly labels sample data and demo integrations.

The PWA shell caches core assets when served over HTTP(S). `file://` previews
continue to work without a Service Worker. Sensitive records must not be stored
in localStorage; the emergency preview queue uses IndexedDB only for a
consented demo request. Real sensitive data requires server-side storage,
authentication, authorization, encryption, audit logs, and legal review.

The shared footer contains Terms and Conditions and “Designed by RIBOBabAI”.
