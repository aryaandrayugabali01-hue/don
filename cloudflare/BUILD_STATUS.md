# DonasiKita Cloudflare + Neon Build Status

Updated: 2026-12-21

## Hosting and database
- Cloudflare Worker `donasikita` is deployed on workers.dev:
  https://donasikita.premiumdigital-id.workers.dev
- Worker logs and traces are enabled.
- Custom domain intentionally deferred.
- Neon Free PostgreSQL project: `DonasiKita`
- Project: `delicate-morning-92906819`
- Region: `aws-ap-southeast-1` (Singapore)
- Branch: `main` (`br-ancient-glitter-biatocg4`)
- Database: `donasikita`; PostgreSQL 17.
- Neon Data API is active at the branch REST endpoint and uses an external JWKS provider at the Worker `/.well-known/jwks.json` route.

## Worker-to-Neon integration
- The Worker has been ported from the unavailable D1 binding to Neon Data API requests.
- Cloudflare Durable Object class `JwtSigningKeyStore` was deployed with SQLite storage migration tag `v1`.
- The Durable Object creates and stores its RS256 signing pair internally; the Worker signs short-lived service JWTs without embedding a private key in source code or a plain-text variable.
- Cloudflare settings confirm `JWT_KEY_STORE` and `NEON_DATA_API_URL` bindings.
- Latest Admin-only Worker version `79b402b1-bb30-49f3-b3f6-2e7f445d39d0` is deployed at 100% traffic.
- JWT role: `donasikita_service`; Neon Data API role claim path: `$.role`.
- Runtime HTTP smoke test against JWKS and `/api/health` is still pending external endpoint verification. Deployment/configuration success is confirmed; end-to-end request success is not yet claimed.

## Database schema and routines
The ten public application tables are present:
- `users`, `sessions`, `wallets`
- `campaigns`, `payment_orders`, `donations`
- `wallet_ledger`, `webhook_events`
- `admin_audit_logs`, `system_settings`

Database routines present:
- `wallet_ledger_apply`: serializes wallet credits/debits and blocks negative balances.
- `donate_from_wallet`: locks campaign and wallet, validates balance, writes donation and ledger, and accounts for campaign collection in one database transaction.
- `settle_topup`: checks payment order state, exact amount/currency and provider-event idempotency before wallet credit.
- `auth_google_sync`: creates or updates a verified Google user, provisions an empty wallet, and opens a server session.
- `create_campaign_draft`: validates Admin role, creates a draft, and writes an audit entry.
- Migration `0005_admin_only_roles.sql` is applied: the `users.role` constraint accepts only `member` and `admin`; former role-management function is removed. Current user count is zero.

Postgres schema source: `cloudflare/migrations-neon/0001_initial_postgres.sql`; Admin-only role migration: `cloudflare/migrations-neon/0005_admin_only_roles.sql`; simulation data and protection: `cloudflare/migrations-neon/0006_simulation_campaigns.sql`.

## Full implementation roadmap
See [ROADMAP.md](./ROADMAP.md) for the complete staged delivery plan and acceptance criteria.

## Known launch dependencies
- `ADMIN_EMAIL` secret is configured in Cloudflare. Google OAuth Client ID and Client Secret are still missing, so Google sign-in cannot yet be tested.
- Dipayuk invoice creation and webhook settlement remain disabled until the merchant API base URL, authentication method, request/response contract, signature algorithm/header and sandbox credentials are verified.
- Five public evaluation campaigns have been seeded with explicit simulation flags and fictional progress values.
- Simulation campaign donations are disabled in the UI and rejected by the database transaction routine; the database guard was exercised with a temporary test user and passed.
- Custom domain remains the final step.

## Free plan and operating limits
Neon Free project allowance is limited. Use the console usage meter to watch compute-hours, database storage and public network transfer. The project currently uses a dedicated 0.25 CU compute configuration. Free plan does not provide an uptime SLA or scheduled automatic backups.

## Remaining before launch
1. Verify JWKS and `/api/health` over the public Worker URL, then run session, wallet and campaign integration tests.
2. Configure production Google OAuth and `ADMIN_EMAIL`, then exercise Member/Admin login and permissions.
3. Complete campaign publication, Dipayuk sandbox/payment reconciliation, production backup strategy, and only then custom-domain setup.
