# Deploying the staff console

The console is a Next.js app with **server-side API routes** — the read proxies
(`/api/core`, `/api/blnk`, `/api/book`), the sign-in routes (`/api/auth/*`) and
the write routes (`/api/compliance/flag`, `/api/staff/*`) run on the server so
API keys and staff tokens never reach the browser. That rules out a static
host (GitHub Pages, plain S3): it needs a Node/serverless runtime. **Vercel** is
the zero-config fit; any Node host works too.

## Posture

**Open for demos, since 2026-12-09.** While the core holds only synthetic
data, nobody has to sign in: every page opens as a "Demo viewer" who can read
everything and take no staff action (`src/lib/signInMode.js`). Anyone who signs
in can still act. Set `CONSOLE_SIGN_IN=required` on the host to close it again,
and the following applies.

**Staff sign-in, since 2026-12-08 (with `CONSOLE_SIGN_IN=required`).** Every page and every API route needs a
signed-in person (`src/middleware.js`); an anonymous browser gets the sign-in
page or a 401. Each person has a seat (TFE analyst, TFE compliance, bank
reviewer, bank BSA officer, `src/lib/seats.js`) and their own core API token,
so a staff action (recommending or deciding a held wire)
reaches the core as that person and the core records who acted. Reads still use
the server's `CORE_API_KEY`. The core behind it holds **synthetic demo data**.

Add and remove people with `node ui/scripts/staff.mjs` (top of that file). It
mints the token, hashes a generated password and writes `CONSOLE_STAFF` (and a
`CONSOLE_SESSION_SECRET` if missing) into `ui/.env.local`. Copy both values to
the host after every change: a person removed from the roster loses access at
their next request.

## Environment

Six variables, all server-side (no `NEXT_PUBLIC_` prefix — see
`.env.local.example`). Set them in the host, not in a committed file:

| var | value |
|---|---|
| `CORE_API_URL` | `https://jynsipdvrgqdkeqrlzcv.functions.supabase.co/api` |
| `CORE_API_KEY` | the `DEMO_API_KEY` from the repo-root `.env.local` |
| `BLNK_API_URL` | the Blnk ledger base, from the repo-root `.env.local` |
| `BLNK_API_KEY` | the Blnk key, from the repo-root `.env.local` |
| `CONSOLE_STAFF` | the staff roster (JSON) that `scripts/staff.mjs` writes to `ui/.env.local` |
| `CONSOLE_SESSION_SECRET` | 32+ random characters that sign the session cookie; `scripts/staff.mjs` makes one |

Without `CONSOLE_SESSION_SECRET` nobody can sign in and every page is closed.

## Vercel (recommended)

Vercel's Git integration auto-deploys on every push to `main` — no workflow file
or CI secrets needed.

1. In the Vercel dashboard: **New Project → import this repo**.
2. Set **Root Directory** to `ui` (the app is not at the repo root). Framework
   preset auto-detects as Next.js; build command `next build`, output handled by
   the preset.
3. Add the six environment variables above (Production, Preview, Development).
4. **Deploy.** Vercel builds `ui/` and serves the API routes as functions.
5. (If it ever holds real data) **Settings → Deployment Protection →** enable
   password or SSO.

The core's `GET /compliance/dashboard` already 302s to this deployment's
`/compliance/dashboard` (the `DEFAULT_SHELL_URL` default in
`core/supabase/functions/api/dashboard.ts`). Set `DASHBOARD_SHELL_URL` on the
core to override it — e.g. a preview deploy or a custom domain.

## Any Node host (Fly, Render, Railway, a container)

```bash
cd ui
npm ci
npm run build
npm run start   # serves on $PORT (default 3000)
```

Set the same six environment variables in the host, and route the port. The
build is a standard `next build`; there is no custom server.
