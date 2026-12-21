# DonasiKita on Cloudflare + Neon

- Runtime: Cloudflare Workers (JavaScript module Worker).
- Database: Neon Free PostgreSQL, project `delicate-morning-92906819`, region `aws-ap-southeast-1`.
- Worker: `donasikita`.
- Temporary URL: https://donasikita.premiumdigital-id.workers.dev
- Database: `donasikita`, branch `main`.
- Build status: [BUILD_STATUS.md](./BUILD_STATUS.md).

The PHP-native prototype under `application/` remains preserved. Cloudflare Workers execute the JavaScript Worker target, not the PHP prototype.

## Database connection
The Neon Data API is enabled on the dedicated database and uses external JWT verification. The Cloudflare Worker calls the Data API with short-lived RS256 JWTs. Its signing key is held in a Cloudflare Durable Object; the public key is exposed through the Worker JWKS endpoint. The deployed Worker settings include the Neon Data API URL and Durable Object namespace binding.

Cloudflare D1 creation was blocked by the account's 10-database limit, so no existing project's D1 database was reused or modified.

## Database schema
The PostgreSQL schema and routines are in [migrations-neon/0001_initial_postgres.sql](./migrations-neon/0001_initial_postgres.sql). After provisioning Neon Data API and its `donasikita_service` role, apply [migrations-neon/0002_data_api_permissions.sql](./migrations-neon/0002_data_api_permissions.sql).

Tables:
- `users`, `sessions`, `wallets`
- `campaigns`, `payment_orders`, `donations`
- `wallet_ledger`, `webhook_events`
- `admin_audit_logs`, `system_settings`

Database routines:
- `auth_google_sync`: user, wallet and session creation.
- `create_campaign_draft`: admin/owner campaign draft creation and audit logging.
- `wallet_ledger_apply`: serialized wallet balance changes and negative-balance prevention.
- `donate_from_wallet`: atomic wallet donation with idempotency protection.
- `settle_topup`: payment settlement guard; not exposed until the merchant webhook is verified.

## Not yet launch-ready
- Complete HTTP smoke testing is pending.
- Production Google OAuth client ID/secret and the intended Owner email are still required.
- Dipayuk QRIS invoice creation and webhook verification remain disabled pending verified merchant documentation and credentials.
- Custom domain is intentionally the final step.
- Neon Free has no uptime SLA or scheduled backups; its quotas are documented in [BUILD_STATUS.md](./BUILD_STATUS.md).

Never accept real funds until authentication, permissions, wallet accounting, payment reconciliation, backup/restore and production tests are complete.
