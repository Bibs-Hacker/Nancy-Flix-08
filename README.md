# NANCYFLIX 8.10.4 — sports upgrade foundation

NANCYFLIX is a static web app with serverless API handlers for discovery, football, streaming metadata, authentication, Kids, and payments. The production build is generated into `public` by `npm run build`; Vercel deploys the single `api/index.js` gateway while private handlers remain in `lib/handlers`.

- App version: **8.10.4**
- Deployment revision: **sports-foundation-1**
- Node runtime: **24.x** (local verification may use a compatible Node release)
- Build: `npm run build`
- Tests: `npm test`

## Upgrade safety

Work on a feature branch, preserve existing Vercel environment variables, and never commit `.env`, Firebase service-account JSON, Stripe secrets, or Safaricom Daraja credentials. Do not replace the production deployment until the build, automated tests, and a staging smoke test pass.

See `START-HERE-8.10.3.md`, `DEPLOYMENT.md`, `CONFIGURATION.md`, and `SECURITY.md` for existing setup and operational details.
