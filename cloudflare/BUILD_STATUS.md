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
- Branch `integration/zip-ui-worker-20261221` now contains the ZIP-to-Worker integration; it is staged for review and has not been deployed.
- The asset build extracts all 25 HTML screens, 32 image/icon assets and both distinct compiled CSS files from the root ZIP. It excludes `node_modules` and adds the Worker UI adapter.
- Worker routing maps canonical and legacy page paths to the ZIP screens; the UI reads authentication, campaign and wallet data through same-origin Worker API routes.
- Donation POST is protected by the existing session, CSRF token and UUID idempotency key. Donation receipt lookup is scoped to the authenticated user.
- The historical PHP/MySQL prototype in `application/` is not the production runtime. Its former `owner` role is not authoritative for the Worker role model.
- Full page mapping and integration notes: [ZIP_REFERENCE_AUDIT.md](./ZIP_REFERENCE_AUDIT.md) and [worker README](./worker/README.md).

## Known launch dependencies
- `ADMIN_EMAIL` secret is configured in Cloudflare. Google OAuth Client ID and Client Secret are still missing, so Google sign-in cannot yet be tested.
- Dipayuk invoice creation and webhook settlement remain disabled until the merchant API base URL, authentication method, request/response contract, signature algorithm/header and sandbox credentials are verified.
- Five public evaluation campaigns have been seeded with explicit simulation flags and fictional progress values.
- Simulation campaign donations are disabled in the UI and rejected by the database transaction routine; the database guard was exercised with a temporary test user and passed.
- Custom domain remains the final step.

## Free plan and operating limits
Neon Free project allowance is limited. Use the console usage meter to watch compute-hours, database storage and public network transfer. The project currently uses a dedicated 0.25 CU compute configuration. Free plan does not provide an uptime SLA or scheduled automatic backups.

## Remaining before launch
1. Review/merge branch `integration/zip-ui-worker-20261221`, then run the documented asset build and Worker checks before deploying.
2. Verify JWKS, `/api/health`, session, wallet, campaign details, donation and receipt lookup against the public Worker.
3. Configure Google OAuth Client ID/Secret and exercise Member/Admin permissions. Google sign-in cannot be verified until credentials are present.
4. Complete campaign publication, Dipayuk sandbox/payment reconciliation, production backup strategy, and only then custom-domain setup.

## ZIP UI integration final verification — 21 December 2026
- The Worker adapter now updates the original ZIP page nodes and clones the ZIP campaign-card markup. It does not replace `document.body` or inject a replacement page shell.
- Five simulation campaign slugs are present in migration `0006_simulation_campaigns.sql`. The UI labels them as simulation and the `donate_from_wallet` routine rejects them. The original ZIP account page exposes the existing `/admin` route only when the authenticated role is `admin`.
- Donor names and prayer cards that were hard-coded in the ZIP are hidden because no verified donor-feed endpoint is available. The receipt screen displays success only after the authenticated user's receipt is returned as `CONFIRMED`.
- Top-up remains disabled; the static payment amount is replaced with an inactive status.
- GitHub Actions for PR #1 at commit `c9ca2a7b768727d5a3f705fdf22ec37b94206f4b`: **30/30 integration checks passed**, asset build output **25 HTML pages / 34 build asset files**, dependency audit **0 vulnerabilities**, and Wrangler `deploy --dry-run` bundle validation passed (50.48 KiB / 13.58 KiB gzip).
- PR #1 remains open and unmerged. This branch was not deployed; production Worker, Neon database, bindings, secrets, OAuth settings and domains were not changed by this integration work.
- Runtime login and end-to-end transaction smoke tests remain unverified because they require the production OAuth configuration and an authorized deployment. No claim of live login or live donation success is made.
