# NANCYFLIX 8.12.1 — Christmas 2026 & Sports Visual Refresh

## Included
- Seasonal splash treatment with festive lights and Merry Christmas greeting.
- Medium-density snowfall overlay, respecting reduced-motion preferences.
- User-triggered Christmas bell sound effect (no autoplay or background music).
- Subtle festive trim on the existing app header.
- Visual-only refresh of the existing Football section. Existing football endpoints, filters, match actions and fallback providers remain in place; no new paid provider features were introduced.
- Removed the non-working MovieBox Movies workspace, its server adapter and `/api/moviebox` route. Existing TMDB-powered movie discovery and the rest of the movie experience remain.
- Removed the passwordless email-link sign-in panel. Email/password login and registration, Google sign-in, guest browsing and password reset remain.

## Verification
- `npm test` — passed, including the new release-integrity test.
- `npm run build` — passed and generated `public/`.
- Inline JavaScript syntax check — 39 inline scripts checked, zero syntax errors.
- External Firebase, TMDB, football provider and live payment services were not contacted by the mocked test suite.

## Deploy
- Keep the Vercel project settings and existing environment variables.
- Use Node.js 24.x as declared in `package.json`.
- Build command: `npm run build`.
- Output directory: `public`.
- Deploy the repository root, not the generated `public` folder alone.
