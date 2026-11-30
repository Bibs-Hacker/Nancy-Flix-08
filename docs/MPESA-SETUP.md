# NancyFlix M-Pesa STK Push setup (v8.10.3)

This integration adds Daraja Lipa na M-Pesa Online STK Push while keeping the existing Stripe checkout and Firebase sign-in/membership model.

## Confirmed M-Pesa prices

| Tier | Monthly | Annual |
|---|---:|---:|
| Plus | KSh 99 | KSh 990 |
| Premium | KSh 199 | KSh 1,990 |
| Super | KSh 399 | KSh 3,990 |

Annual is a one-time 12-month payment (366-day entitlement). Monthly is a one-time 31-day entitlement. STK Push does not automatically charge future renewals; members must initiate another payment when they want to renew.

## Vercel environment variables

Add these in Vercel → Project → Settings → Environment Variables, for **Preview** and **Production** as appropriate. For the first test, use Daraja Sandbox credentials and set `MPESA_ENV` to `sandbox`.

```env
MPESA_ENV=sandbox
MPESA_CONSUMER_KEY=your_sandbox_consumer_key
MPESA_CONSUMER_SECRET=your_sandbox_consumer_secret
MPESA_SHORTCODE=your_sandbox_shortcode
MPESA_PASSKEY=your_sandbox_lipa_na_mpesa_passkey
MPESA_CALLBACK_URL=https://nancy-flix-08.vercel.app/api/mpesa/callback
```

Never put these values in `index.html`, a public `.env` file, GitHub, screenshots, or chat. The app does not need the Consumer Secret or Passkey in browser code.

The server also needs the existing Firebase Admin service-account environment variables used by the other protected Vercel endpoints:

- `FIREBASE_PROJECT_ID` (optional if the existing default project ID is correct)
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY` (store the full private key; Vercel supports multiline values, or use `\\n` line breaks)

Do not replace existing Firebase values if they are already configured. The M-Pesa transaction collection is `mpesaTransactions`; confirmed memberships are written to the existing `entitlements/{uid}` document.

## Routes

- `POST /api/mpesa/stkpush` — requires a signed-in Firebase user; accepts `{ "plan": "plus|premium|super", "cycle": "monthly|annual", "phone": "07..." }`.
- `GET /api/mpesa/status?checkoutRequestId=...` — requires the same signed-in user and only returns that user's payment status.
- `POST /api/mpesa/callback` — public Safaricom callback. The callback is cross-checked with Daraja STK Query before membership is granted.

The callback URL above is correct for the deployed NancyFlix hostname once this version has been deployed. Do not register it in Daraja or test the live site until the updated code is deployed.

## Test sequence

1. Deploy this code to Vercel with the sandbox environment variables.
2. In Daraja, use the sandbox app's Lipa na M-Pesa Online product and sandbox shortcode/passkey.
3. Ensure the deployed callback URL is reachable over HTTPS.
4. Sign in to NancyFlix using a verified Firebase account.
5. Open Membership, choose Monthly or Annual, enter a sandbox test phone number, and choose a tier's **Pay with M-Pesa** button.
6. Approve the sandbox prompt as directed by Daraja. Verify that the server only activates membership after the callback and STK Query both confirm `ResultCode: 0`.
7. Check the Firestore `mpesaTransactions` and `entitlements` collections for the test transaction.

## Safety notes

- The server calculates the KES amount from a fixed allowlist; the browser cannot choose an amount.
- The callback does not grant access on its own. The server performs an STK Query and checks the callback amount/phone against the stored request.
- A user cannot poll another user's transaction.
- Failed, cancelled, pending, or unverifiable transactions do not grant membership.
- Refunds, reversals, subscription auto-renewal, and production reconciliation are not included in this first integration.
- Switch `MPESA_ENV=production` only after Safaricom has approved production access and issued production credentials/shortcode/passkey. Recheck the production callback and transaction type before accepting real payments.
