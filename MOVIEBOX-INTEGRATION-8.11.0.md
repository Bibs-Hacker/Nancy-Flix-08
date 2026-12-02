# NancyFlix 8.11.0 — Movies workspace foundation

## What changed
- Added a separate **Movies** navigation item and workspace. The existing TMDB official-trailer player and trailer queue were not replaced.
- Added a server-side `/api/moviebox` adapter that forwards only the supplied `MovieBox-pro?action=download` request.
- Validates subject IDs, detail paths, and optional season/episode values before contacting the provider.
- The Movies workspace displays returned title/description/quality metadata and exposes a download link only when the provider returns a valid HTTP(S) URL.
- It starts browser playback only if the response actually includes a valid `streamUrl` or `bestQualityUrl`. It does not mistake a download URL for a stream.
- Added mocked tests for the adapter and updated the single-function Vercel router.

## Important current limitations
The supplied response sample documents a download action and `data.download.url`; it does not document provider catalogue search, title lookup, or a distinct streaming endpoint. Consequently, the initial Movies workspace requires a provider `subjectId` and `detailPath` to be entered manually. Automatic movie browsing/search and a reliable streaming player require the provider's actual catalogue and stream endpoint contracts. The UI will not invent these endpoints or fabricate stream links.

The sample download URL was redacted. The adapter and browser player have not been tested against a real media URL. Browser playback depends on the provider's actual media format, MIME type, CORS policy, and byte-range support. A successful JSON response does not prove that a file can be streamed or downloaded successfully.

## Deployment
- Keep `api/` containing only `index.js`.
- Keep `lib/handlers/moviebox.js` private and outside `public/`.
- No `.env`, Firebase credentials, Daraja secrets, Stripe secrets, or other private credentials are included in this ZIP.
- Existing Vercel environment variables and Firebase/payment configuration should remain unchanged.
- Run `npm test` and `npm run build` before deployment.
