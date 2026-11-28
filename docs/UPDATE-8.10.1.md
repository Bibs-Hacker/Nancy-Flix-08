# NANCYFLIX 8.10.1 — access, update, language and football fixes

## Changes
- Login screen now presents Google sign-in and Browse as guest only. Legacy email/password/code forms remain hidden in the DOM because the current app boot code binds to those elements.
- A previously saved language now repairs the one-time language-choice marker, so the language sheet is not reopened on every visit. The language remains changeable through the language control/settings.
- Applying an update removes the current version's notification before reload, marks the installed version, refreshes the service worker and clears stale app-shell caches. Old unread update notifications are no longer retained across releases.
- Verified Firebase admin sessions accept either the configured four-email allowlist or the Firebase `admin` custom claim. Admins bypass the normal Premium entitlement check in the client.
- Football fixtures now filter by future kickoff time, exclude completed/postponed/cancelled matches, sort chronologically, and do not mix latest results into the Fixtures/Upcoming list.
- Kids catalogue adds official PBS KIDS, Numberblocks and Alphablocks channel destinations plus an official Numberblocks/Alphablocks video. Video embeds remain subject to the rights-holder's YouTube embed and regional settings.

## Important limitations
- NANCYFLIX currently downloads poster artwork, not full movies. TMDB trailer records in this project are YouTube video IDs; YouTube-hosted trailers do not expose a lawful direct media file for the app to download. No bypass or third-party video-ripping feature has been added. A real offline video-download feature requires a licensed provider that supplies download-authorized media URLs and terms.
- Admin status must be provisioned securely. The four addresses are already in `CONFIG.ADMIN_EMAILS`; for Firebase custom-claim enforcement, run `node scripts/set-admin.js <email>` for each account after those Google accounts exist, then sign out and back in. Example commands:
  - `node scripts/set-admin.js bridah888@gmail.com`
  - `node scripts/set-admin.js devbriannova@gmail.com`
  - `node scripts/set-admin.js achiengnancy65@gmail.com`
  - `node scripts/set-admin.js merabnoels@gmail.com` Keep the service-account JSON out of Git.
- Live football, Google sign-in, Firebase rules, and third-party kids content need a post-deployment smoke test because those external services cannot be validated in this offline build environment.
