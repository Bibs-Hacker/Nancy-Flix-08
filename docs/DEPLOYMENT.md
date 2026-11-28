# NANCYFLIX 8.10.1 — Vercel deployment

## Important: clean the API folder before deploying

The GitHub repository must contain exactly one file inside `api/`:

- `api/index.js`

Delete old route files and folders from GitHub, including `api/lib/` and the
old individual `api/*.js` handlers. Do not recreate `api/lib/security.js`.
The private security module now lives at `lib/security.js`, outside `api/`.

This cleanup must be committed to GitHub before deployment. Vercel discovers
serverless functions before running the project's build command; deleting old
routes during the build is too late.

## Deploy

1. Keep the repository root as Vercel's Root Directory.
2. Framework Preset: Other.
3. Node.js version: 24.x.
4. Build Command: `npm run build`.
5. Output Directory: `public`.
6. Keep the default Install Command.
7. Preserve existing Vercel environment variables and redeploy the new commit.

The build checks that `api/` contains only `index.js`. If stale API files remain,
it stops and lists them rather than silently deleting them.

## Server environment variables

Keep secrets in Vercel Project Settings → Environment Variables, never in GitHub
or browser code. Existing supported variables include:

- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_KEY` (server only)
- `TMDB_V3_KEY`
- `API_FOOTBALL_KEY`
- `STRIPE_SECRET_KEY`
- `RESEND_API_KEY`
- `WELCOME_FROM`
- `APP_URL`

Only add variables for services you actually use. Do not overwrite or delete
existing values during this packaging repair.
