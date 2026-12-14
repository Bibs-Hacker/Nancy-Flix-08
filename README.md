# NANCYFLIX 8.12.0

NancyFlix by Dev Brian + Dev Nancy. Existing movie, TV, account and payment workspaces are retained, with a new responsive Sports Centre workspace.

## Build and test
- `npm test`
- `npm run build`

## Sports Centre
See [SPORTS-CENTRE-8.12.0.md](SPORTS-CENTRE-8.12.0.md) for features, provider requirements and deployment steps.

The Vercel build outputs the static app to `public`; server-side API handlers remain under `lib/handlers` and are routed through `api/index.js`.
