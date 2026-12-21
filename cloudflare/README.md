# DonasiKita on Cloudflare + Neon

Frontend and edge API: Cloudflare Workers (JavaScript module Worker).
Database: Neon Free PostgreSQL.
Repository: aryaandrayugabali01-hue/don
Worker: `donasikita`
Temporary URL: https://donasikita.premiumdigital-id.workers.dev
Neon project: `delicate-morning-92906819`
Neon branch: `br-ancient-glitter-biatocg4` (main)
Neon database: `donasikita`
Region: `aws-ap-southeast-1` (Singapore)

The PHP-native prototype under `application/` remains preserved. Cloudflare Workers do not execute native PHP applications; the Worker source under `cloudflare/worker/` is the production edge application.

## Architecture

- Cloudflare Worker serves the application UI, Google OAuth callback, session checks and API routing.
- Neon Data API exposes the dedicated PostgreSQL database over HTTPS.
- The Worker signs short-lived RS256 service JWTs. The private signing key is created and stored by the SQLite-backed Durable Object `JwtSigningKeyStore`, not embedded in Worker source.
- Neon validates those JWTs against the Worker's public JWKS endpoint and switches to the least-privilege `donasikita_service` database role.
- Database-side routines preserve wallet and donation transaction boundaries.

The Worker currently binds `NEON_DATA_API_URL` and `JWT_KEY_STORE`. The Durable Object migration is `v1` and is declared in `wrangler.jsonc`.

## Neon database

The PostgreSQL schema is stored in `migrations-neon/0001_initial_postgres.sql` and applied to the dedicated Neon database.

Public application tables:
- `users`, `sessions`, `wallets`
- `campaigns`, `payment_orders`, `donations`
- `wallet_ledger`, `webhook_events`
- `admin_audit_logs`, `system_settings`

Database routines:
- `wallet_ledger_apply`: serializes wallet credits/debits and blocks negative balances.
- `donate_from_wallet`: locks the campaign and wallet, validates funds, writes donation/ledger, and accounts for campaign collection in one transaction.
- `settle_topup`: checks payment status, exact amount/currency and provider-event idempotency before crediting the wallet.
- `auth_google_sync`: provisions a verified Google user, zero-balance wallet and server session.
- `create_campaign_draft`: validates Admin role, creates the draft and logs the action.

## Integration status

The Worker has been ported from D1 to Neon Data API and deployed with its Durable Object signing store. Cloudflare confirms the Data API URL and Durable Object bindings. Neon confirms the Data API is active with the Worker JWKS URL and role claim path `$.role`.

The deployment/configuration is confirmed. Public HTTP smoke tests and full user-journey verification remain pending; the build status file records these boundaries.

## Account roles

- The application has only `member` and `admin` roles.
- The single Admin account is selected by the Cloudflare secret `ADMIN_EMAIL` after Google verifies the account email.
- Other verified Google accounts are provisioned as Member accounts for donor activity.
- There is no Owner account, Owner page, or in-app role-management screen.
- Migration `0005_admin_only_roles.sql` applies the role restriction and removes the former role-management database function.

## Google OAuth

The Worker uses its own Google OAuth code flow with state validation and PKCE. Google OAuth requires `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and the `ADMIN_EMAIL` allowlist. Production Google OAuth credentials must be supplied and configured before users can sign in.

## Simulation campaigns

Five public demonstration campaigns are seeded by `migrations-neon/0006_simulation_campaigns.sql`. Each is marked with `is_simulation=true`, uses fictional progress figures, and displays a SIMULASI label. The public campaign detail page disables donation for these entries, and the database donation routine independently rejects every simulated campaign.

## Dipayuk

Invoice creation and wallet settlement remain disabled. The exact merchant API base URL, authentication method, request/response contract, signature header/algorithm and sandbox credentials must be verified against the merchant account documentation. No provider endpoint or signature format is guessed.

## Launch sequence

1. Verify public JWKS and Worker health, then test the database-backed session, wallet and campaign routes.
2. Configure Google OAuth and `ADMIN_EMAIL`; test Member/Admin permissions.
3. Verify Dipayuk in sandbox, complete reconciliation and backup controls, then add the custom domain last.

Never accept real funds until payment reconciliation, fraud controls, wallet accounting, refunds, backups and production checks are complete.
