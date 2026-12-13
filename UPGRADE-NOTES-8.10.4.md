# NancyFlix 8.10.4 — sports upgrade foundation

## First safe code change

This release aligns the app version across `package.json`, `package-lock.json`, `version.json`, `index.html`, `sw.js`, and `scripts/build.js`.

The previous source had `index.html` at 8.10.3 while the service worker still used 8.10.2. Because the service worker cache name was not advancing with the app version, an installed PWA could retain an older cached app shell after an update. The service worker now uses the 8.10.4 version and a new `sports-foundation-1` cache namespace. On activation, its existing cleanup logic retires older app-shell caches.

The build now rejects mismatched app-version declarations instead of silently producing an inconsistent release. A regression test checks the version declarations before the existing application test suites run.

## Verification in the extracted working copy

- `npm test` — passed, including the new build-configuration regression test and the existing discovery, football, SportSRC, router and mocked M-Pesa suites.
- `npm run build` — passed; generated the `public` output and retained the single API gateway and all 16 API route mappings.

## Not verified by these checks

Live Firebase authentication, production Vercel behavior, live football-provider availability, external video playback, real Safaricom payments and payment callbacks were not tested. Do not treat mocked tests as live-service verification.

## Deployment safety

This is a source-package update only. It has not been pushed to GitHub or deployed to Vercel. Deploy through a separate feature branch and preview deployment first. Keep all existing Vercel environment variables and credentials unchanged.
