# NANCYFLIX 8.12.3 — Authentication, Member Directory & Match Sharing Repair

This controlled update preserves the existing movie, sports, payment, PWA and account features while repairing three connected workflows.

## What changed

1. **Startup authentication:** the splash remains visible while Firebase/Supabase resolves its persisted session. The login/register panel is not rendered before that check completes. Existing local-session fallback remains available if the cloud session cannot be reached.
2. **Member directory:** the admin dashboard now calls the protected `/api/admin-users` endpoint when Firebase is the configured backend. The endpoint verifies a Firebase ID token, requires a verified email on the configured admin allowlist, paginates Firebase Authentication users, and creates only missing `users/{uid}` Firestore profiles. Existing profile fields are preserved. The dashboard displays cloud account totals, join date, last sign-in, email-verification state and disabled state.
3. **WhatsApp match previews:** `/api/share-card` now routes to the existing serverless share handler. Poster bytes and match metadata are persisted to Supabase Storage or Firebase Admin Storage; process-local memory is only a warm cache and is never treated as durable storage. `/s/{id}` returns server-rendered Open Graph/Twitter metadata with the correct match title, description and absolute image URL.

## Required Vercel environment

The following server-only Firebase Admin variables are required for member reconciliation and the Firebase Storage fallback:

- `FIREBASE_PROJECT_ID` — `nancy-flix-a9615`
- `FIREBASE_CLIENT_EMAIL` — service-account client email
- `FIREBASE_PRIVATE_KEY` — full service-account private key; preserve newlines or escaped `\n`
- `FIREBASE_STORAGE_BUCKET` — `nancy-flix-a9615.firebasestorage.app`
- `APP_URL` — `https://nancy-flix-08.vercel.app`

For durable match posters, configure **one** storage provider:

- Preferred existing setup: `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`), with the service key kept server-side only; the handler creates/uses the private `share-cards` bucket and proxies images through `/api/share`.
- Alternative: Firebase Admin Storage using the Firebase Admin variables above and a valid Firebase Storage bucket with billing/permissions enabled as required by the Firebase project.

Do not put service-account keys or Supabase service-role keys in `index.html`, public config, GitHub, or browser storage. After setting environment variables, redeploy the Vercel project.

## Firestore security

The existing `firestore.rules` remains in place. Browser users can create/read their own profiles; admins can list profiles only when their Firebase email is verified and is on the allowlist. The new admin endpoint performs Auth enumeration and missing-profile reconciliation with Firebase Admin SDK, so it does not weaken browser Firestore rules. The endpoint uses the same four administrator addresses already present in `CONFIG.ADMIN_EMAILS`; optional server-side additions can be supplied as comma-separated `NANCYFLIX_ADMIN_EMAILS`.

## Verification performed

- `npm test` — all existing mocked tests plus new share-flow and admin-endpoint tests passed.
- `npm run build` — passed; public output regenerated for 8.12.3.
- JavaScript syntax checks — server router, share handler, storage module, admin handler and build script passed.

These are source-level and mocked checks. They do **not** prove the production Firebase credentials, Firestore rules deployment, Supabase/Firebase Storage permissions, Vercel rewrites or WhatsApp crawler behavior. Verify those after deployment with a test account and a newly generated match link.
