# NANCYFLIX 8.11.1 — MovieBox Movies Foundation

This is the NancyFlix 8.11.1 source package. It preserves the existing movie, football, account, payment, admin and PWA architecture.

## Build and test

- Node.js: 24.x (the local verification environment may use a compatible Node release)
- Run `npm test` for the mocked regression suite.
- Run `npm run build` to generate the Vercel `public` output.
- Vercel Output Directory: `public`.

The build validates that `package.json`, `version.json`, `index.html` and `sw.js` share the same app version. Do not commit private API keys or payment credentials.

## M-Pesa checkout

This release includes Safaricom Daraja STK Push integration. See [docs/MPESA-SETUP.md](docs/MPESA-SETUP.md) before configuring the Sandbox environment variables in Vercel. Do not commit private Daraja credentials.
