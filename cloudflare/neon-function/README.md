# DonasiKita Neon API

Neon Function slug: `donasikitaapi`
Runtime: Node.js 24
Region: inherited from the Neon `main` branch in Singapore.

## Routes

- `GET /health` – PostgreSQL connectivity check.
- `GET /public/campaigns` and `GET /public/campaigns/:slug` – public active campaigns.
- `POST /internal/auth/google-sync` – validated Google profile, wallet bootstrap, and session creation.
- `POST /internal/sessions/resolve` and `POST /internal/sessions/revoke` – session handling.
- `POST /internal/wallet` – signed-in user's balance and ledger.
- `POST /internal/admin/campaigns/list` and `POST /internal/admin/campaigns/create` – campaign management with role checks.
- `POST /internal/donations` – calls the transactional `donate_from_wallet` Postgres routine.

All routes require the server-only `X-Secret` header. The Cloudflare Worker holds this value as a secret binding; it is never sent to the browser. The Function receives Neon-injected `DATABASE_URL`.

## Build and deploy

GitHub Actions builds and uploads the ZIP artifact on changes to this directory. The artifact entrypoint is `index.mjs`. Deploy to the dedicated Neon project using runtime `nodejs24`, slug `donasikitaapi`, and the secret environment variable `ORIGIN_SECRET`.

Do not store Neon database credentials or `ORIGIN_SECRET` in this repository.

## Boundaries

Dipayuk invoice creation and webhook settlement remain disabled until merchant endpoint/authentication/signature details are verified. Google OAuth is still performed by the Cloudflare Worker; its client ID and secret are separate Cloudflare secrets.
