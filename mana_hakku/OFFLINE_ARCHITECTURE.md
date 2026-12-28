# Mana Hakku Offline Architecture

The frontend remains useful offline:

- Core static assets are pre-cached by the Service Worker.
- The location, welcome, village information and preview screens remain local.
- Local drafts and emergency requests use IndexedDB.
- Browser localStorage remains only for non-sensitive demo cache.
- API mutations queue only when the server is unavailable.
- The UI displays `Offline`, `Saved locally`, `Submitted`, `Acknowledged`,
  and `Server unavailable` states.

The browser cannot guarantee ambulance dispatch without connectivity or an
authorized offline communication channel. The UI must always show the official
calling alternative and never claim dispatch without provider confirmation.
