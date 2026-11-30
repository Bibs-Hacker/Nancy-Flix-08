# NancyFlix 8.10.3 — M-Pesa, Football placement and Kids library update

This update is based on the NancyFlix 8.10.2 M-Pesa source package supplied in this conversation.

## What's changed

- M-Pesa callback configuration is clarified and validated. The only expected callback URL for this deployment is:
  `https://nancy-flix-08.vercel.app/api/mpesa/callback`
- The M-Pesa phone field is now revealed inside the selected plan only after the customer taps **Pay with M-Pesa**.
- Checkout errors now show safe, actionable diagnostics. Secrets are never returned to the browser.
- `Trending Football` and `Matches you may like` are removed from Home and mounted in the Football workspace.
- Kids catalogue expanded with official multi-episode collections from WB Kids, Masha and the Bear, Peppa Pig and Bluey.
- Tom & Jerry is presented as one official playlist collection configured to autoplay and loop through its playlist, rather than several duplicate cards.
- Existing Stripe, Firebase authentication, Firestore entitlements, football providers and live Kids channels are retained.

## Important: preserve your configuration

- Do not overwrite your Vercel environment variables with placeholders.
- Do not commit `.env`, service-account JSON, Consumer Secret, Passkey or other credentials.
- Keep the existing Firebase Admin values and Stripe settings.
- `api/` must contain ONLY `index.js`; the private handlers remain under root `lib/handlers/`.

## Correct Vercel M-Pesa environment

For Sandbox testing:

```env
MPESA_ENV=sandbox
MPESA_CALLBACK_URL=https://nancy-flix-08.vercel.app/api/mpesa/callback
```

Keep the four Daraja credentials as Vercel Environment Variables:

- `MPESA_CONSUMER_KEY`
- `MPESA_CONSUMER_SECRET`
- `MPESA_SHORTCODE`
- `MPESA_PASSKEY`

Use the Sandbox Consumer Key/Secret, M-Pesa Express product, sandbox shortcode and matching sandbox passkey together. Do not mix Sandbox and Production credentials.

## Deploy

1. Back up the current GitHub repository.
2. Extract this ZIP.
3. Replace the repository source with the extracted folder contents, preserving the root structure.
4. Keep your existing Vercel environment variables; update only `MPESA_CALLBACK_URL` if it contains the earlier incorrect path.
5. Commit and push to `main`.
6. Wait for Vercel deployment to complete.
7. Confirm the production environment has the corrected callback URL and redeploy if you changed it.
8. Test with a Daraja Sandbox test number. No real payment has been tested by this build.

## Verification performed

- `node --check` passed for the changed server and discovery scripts.
- All 38 inline JavaScript blocks in `index.html` passed syntax checks.
- `npm test` passed, including mocked M-Pesa flow tests.
- `npm run build` passed.
- External Safaricom Sandbox payments, real callbacks and production payment activation have NOT been tested in this environment.
