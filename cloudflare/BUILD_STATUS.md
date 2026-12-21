# DonasiKita Cloudflare + Neon Build Status

Updated: 2026-12-21

## Hosting and database
- Cloudflare Worker: `donasikita`
- Temporary URL: https://donasikita.premiumdigital-id.workers.dev
- workers.dev route enabled; logs and traces enabled.
- Neon Free PostgreSQL project: `delicate-morning-92906819`
- Region: `aws-ap-southeast-1` (Singapore), PostgreSQL 17.
- Branch: `main`; database: `donasikita`.
- Neon Data API is active and configured for external JWT authentication using the Worker's JWKS endpoint.
- Worker configuration contains the Neon Data API URL and a Durable Object signing-key store. The deployed Worker settings confirm both bindings and the SQLite Durable Object namespace.
- Custom domain remains deferred.

## Database structure and safeguards
Tables: `users`, `sessions`, `wallets`, `campaigns`, `payment_orders`, `donations`, `wallet_ledger`, `webhook_events`, `admin_audit_logs`, and `system_settings`.

Installed routines:
- `auth_google_sync`: creates/updates a user, creates the zero-balance wallet and session.
- `create_campaign_draft`: enforces admin/owner role and records an audit entry.
- `wallet_ledger_apply`: locks the wallet, calculates balance changes and blocks negative balances.
- `donate_from_wallet`: validates active campaign and balance, uses an idempotency lock, and records donation, ledger debit and campaign collection atomically.
- `settle_topup`: validates pending order, amount, currency and provider-event uniqueness before wallet credit.

The live database has the service-role permissions required by the Worker, including ledger insert permission. The donation routine was corrected so retries return the original donation before checking the now-reduced wallet balance, and cross-user idempotency-key reuse is rejected.

## Current implementation boundary
- Worker-to-Neon configuration is deployed at the Cloudflare settings level. A full HTTP smoke test of `/api/health` and the Google sign-in flow remains to be confirmed.
- Google OAuth client credentials and the intended Owner email still need production values.
- Dipayuk invoice creation and webhook settlement remain disabled until the merchant API contract and signature verification are confirmed.
- No real payment acceptance is enabled.
- The PHP-native prototype under `application/` remains preserved.

## Neon Free operational limits
100 CU-hours/project/month, 1 GB PostgreSQL storage/project, 5 GB public network transfer/month, 10 branches, 6-hour restore history, scale-to-zero after inactivity, no uptime SLA and no scheduled backups. Treat this as a development/low-volume launch tier and add backup/monitoring plans before production funds are held.

## Remaining launch sequence
1. Complete HTTP smoke tests for database health, Google login, sessions, role gates, campaign creation and wallet donations.
2. Add production Google OAuth client ID/secret and confirm the Owner email.
3. Verify Dipayuk merchant documentation, then implement QRIS invoice creation, signed webhook validation and reconciliation.
4. Complete campaign review/publish workflow and security tests.
5. Configure the custom domain last.
