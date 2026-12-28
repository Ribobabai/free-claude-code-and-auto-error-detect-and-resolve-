# Mana Hakku Phase 2 Preview Architecture

This static preview is a safe, integration-ready foundation for the 23 VCC
requirements. It is merged into `#/home` and is not a live government,
healthcare, police, ambulance, identity, WhatsApp, or AI system.

## Static preview modules

- Centralized Telugu/English dictionary: `js/translations.js`
- Command centre statistics and weekly calendar: `js/command-center.js`
- 23-card VCC module dashboard and local demo flows: `js/phase2-preview.js`
- Required blank VCC forms: `js/vcc-forms.js`
- IndexedDB emergency queue: `js/offline-queue.js`
- PWA status and install registration: `js/pwa.js`
- Service Worker: `sw.js`
- Web App Manifest: `manifest.webmanifest`
- Original local logo and village scene: `assets/`

## Integration-ready boundaries

The preview demonstrates consent, routing, status and local form behavior.
Production integrations require:

- HTTPS and server-side authorization
- Secure authentication and MFA for privileged roles
- Approved identity/OTP provider
- Approved emergency dispatcher
- Verified healthcare centre records
- Verified safeguarding reviewer accounts
- Approved WhatsApp provider
- AI provider credentials and human approval
- Server-side database, audit logs, backups and retention controls
- Qualified Indian legal review

## Sensitive-data rule

Do not place real Aadhaar, OTP, biometric, medical, child-protection, women's
safety or private complaint data in localStorage or static frontend files.
The emergency preview queue uses IndexedDB only for a consented demo request.

## Launch

```powershell
cd C:\Users\LENOVO\Desktop\free-claude-code\palasa
python -m http.server 8080
```

Open `http://localhost:8080` and select `Phase 2 Preview` on the dashboard.
