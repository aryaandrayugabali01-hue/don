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
- Current Cloudflare settings confirm `JWT_KEY_STORE` and `NEON_DATA_API_URL` bindings and the `ADMIN_EMAIL` secret binding.
- **Current live Worker version:** `b98bf659-f868-4165-8982-7f854ed7eb95` (version 8).
- **Current deployment:** `82b2b364-ce91-4402-8951-8a51e03b5f85`; 100% traffic points to the current version.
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

## UI reference reconciliation
- The uploaded ZIP matches the archive already committed at repository root; SHA-256: `5c5a15b0da365a17fa3d631623e50f7e38e6d3e476a1b2b3ed2407d05826c97f`.
- The ZIP contains 25 static HTML pages and 32 image/icon assets. It does not contain application API, database, session, or production payment logic.
- The live Worker currently serves its own inline HTML/CSS templates. Its home, campaign detail, login, wallet and Admin views are partial functional counterparts, not a full integration of every ZIP screen.
- Category, profile, story, donation confirmation, payment status, FAQ, terms and About routes remain to be integrated.
- Full details and route mapping: [ZIP_REFERENCE_AUDIT.md](./ZIP_REFERENCE_AUDIT.md).
- The historical PHP/MySQL prototype in `application/` is not the production runtime. Its former `owner` role is not authoritative for the Worker role model.

## Known launch dependencies
- `ADMIN_EMAIL` secret is configured in Cloudflare. Google OAuth Client ID and Client Secret are still missing, so Google sign-in cannot yet be tested.
- Dipayuk invoice creation and webhook settlement remain disabled until the merchant API base URL, authentication method, request/response contract, signature algorithm/header and sandbox credentials are verified.
- Five public evaluation campaigns have been seeded with explicit simulation flags and fictional progress values.
- Simulation campaign donations are disabled in the UI and rejected by the database transaction routine; the database guard was exercised with a temporary test user and passed.
- Custom domain remains the final step.

## Free plan and operating limits
Neon Free project allowance is limited. Use the console usage meter to watch compute-hours, database storage and public network transfer. The project currently uses a dedicated 0.25 CU compute configuration. Free plan does not provide an uptime SLA or scheduled automatic backups.

## Remaining before launch
1. Complete the ZIP UI integration while preserving Worker routes, session security, campaign policies and payment controls.
2. Verify JWKS and `/api/health` over the public Worker URL, then run session, wallet and campaign integration tests.
3. Configure production Google OAuth and `ADMIN_EMAIL`, then exercise Member/Admin permissions.
4. Complete campaign publication, Dipayuk sandbox/payment reconciliation, production backup strategy, and only then custom-domain setup.
