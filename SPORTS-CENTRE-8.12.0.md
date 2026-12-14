# NancyFlix 8.12.0 — Sports Centre Upgrade

## What's new
- Added a dedicated, responsive Sports Centre workspace launched from the existing Football view.
- Live Match Centre: live scores, matchday fixtures, competition quick filters and EAT kick-off times.
- League Centre: standings for Premier League, La Liga, Bundesliga, Serie A, Ligue 1 and UEFA Champions League, where the connected API-Football plan provides them.
- Match Details: fixture events, lineups and team statistics, where supplied by the provider.
- Reuses the existing same-origin `/api/football` server-side proxy. No provider key is shipped to the browser.
- Added PWA precache entries for the new JS/CSS assets and bumped the service-worker cache version.

## Deploy
1. Upload the complete project source to the existing NancyFlix repository/hosting project.
2. Keep the existing Vercel environment variables and Firebase configuration. Do not replace secrets or database settings.
3. Ensure Vercel uses the existing `npm run build` command and `public` output directory.
4. Redeploy. If live scores are not configured, add `API_FOOTBALL_KEY` in Vercel Project Settings → Environment Variables, then redeploy.
5. Open the existing Football workspace and choose **Open Sports Centre**.

## Important provider notes
- Live fixtures and standings require an active API-Football key and a plan that exposes the requested endpoints.
- Events, lineups and statistics can be unavailable for some fixtures or plans; the interface displays availability rather than fabricating data.
- No live provider, Firebase, authentication or payment transaction was executed during the local build checks.

## Verification
- `node --check assets/sports-centre.js`
- `npm test`
- `npm run build`

The existing movie, account, MovieBox, M-Pesa and other application code is retained in this source package. This archive has not been deployed and does not modify the remote GitHub repository.
