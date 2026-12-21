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

## Source of truth

- Visual and page-structure reference: [DonasiKita-main.zip](../DonasiKita-main.zip).
- Detailed comparison and page-to-route gap list: [ZIP_REFERENCE_AUDIT.md](./ZIP_REFERENCE_AUDIT.md).
- Production edge source: `worker/src/index.js`.
- Production database source: `migrations-neon/`.

The ZIP is a static UI prototype, not backend code. The Worker owns authentication, sessions, routes, database access, and transaction enforcement. The ZIP's demo form controls must be connected to real Worker handlers before being treated as functional.

The historical PHP/MySQL prototype under `application/` is preserved for reference only. It is not the production runtime and its former `owner` role is not part of the active role model.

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

## Account roles

- The active application has only `member` and `admin` roles.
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

1. Complete ZIP UI integration while keeping Worker routes and backend policy authoritative.
2. Verify public JWKS and Worker health, then test database-backed session, wallet, campaign routes, CSRF and simulation guards.
3. Configure Google OAuth and `ADMIN_EMAIL`; test Member/Admin permissions.
4. Verify Dipayuk in sandbox, complete reconciliation and backup controls, then add the custom domain last.

Never accept real funds until payment reconciliation, fraud controls, wallet accounting, refunds, backups and production checks are complete.
