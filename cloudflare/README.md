# DonasiKita on Cloudflare + Neon

Frontend/runtime: Cloudflare Workers (JavaScript module Worker).
Database: Neon Free PostgreSQL.
Repository: aryaandrayugabali01-hue/don
Worker: donasikita
Temporary URL: https://donasikita.premiumdigital-id.workers.dev
Neon project: delicate-morning-92906819
Neon branch: br-ancient-glitter-biatocg4 (main)
Neon database: donasikita
Region: aws-ap-southeast-1

The PHP-native prototype under application/ remains preserved. Cloudflare Workers do not execute native PHP applications; the Cloudflare runtime is the frontend/API edge target.

## Why Neon is used
The Cloudflare account reached its limit of 10 D1 databases. A dedicated D1 database creation returned error 7406. No existing project's D1 database was reused or changed. The alternative is Neon Free PostgreSQL, leaving the already-deployed Worker in place.

Neon Free plan allowance currently includes 100 CU-hours/project/month, 1 GB Postgres storage/project, 5 GB public network transfer/project/month, 10 branches/project, 6-hour instant restore history, and scale-to-zero after five minutes of inactivity. The Free plan has no uptime SLA and no scheduled backup plan.

## Neon database
The PostgreSQL schema is stored in `migrations-neon/0001_initial_postgres.sql` and has already been applied to the dedicated Neon database.

Tables:
- users, sessions, wallets
- campaigns, payment_orders, donations
- wallet_ledger, webhook_events
- admin_audit_logs, system_settings

Database routines:
- `wallet_ledger_apply`: atomically serializes wallet credits/debits and blocks negative balances.
- `donate_from_wallet`: locks the campaign and wallet, validates funds, writes donation/ledger, and accounts for campaign collection in one database transaction.
- `settle_topup`: checks payment status, exact amount and currency, and provider-event idempotency before crediting the wallet.

Neon Managed Auth (Better Auth) has been provisioned. The Google provider is present with Neon's shared development credentials. Production must replace this with the application's own Google OAuth client ID and secret.

## Current integration boundary
The Cloudflare Worker is deployed and workers.dev is enabled, but its current source still expects a D1 binding. It is not yet connected to Neon. The next engineering stage is to port the Worker data/auth handlers to the Neon serverless driver or deploy a Neon Function API, then point the Cloudflare frontend at that API.

The D1 configuration template is retained for reference only; it is not the active database for this project.

## Dipayuk
Invoice creation and webhook crediting are disabled. The exact merchant API base URL, authentication method, request/response schema, signature header/algorithm and event lifecycle must be verified against the merchant account documentation for dipayuk.com. No provider endpoint or signature format is guessed.

## Launch order
1. Finish the Neon-backed API and connect it to the Cloudflare Worker.
2. Verify Google sign-in, user sessions, member/admin/owner permissions, wallet and campaign workflows.
3. Implement and sandbox-test Dipayuk invoices, signed webhooks and payment reconciliation.
4. Configure the production Google OAuth client and its exact redirect/callback origins.
5. Add the custom domain last.

Never accept real funds until payment reconciliation, fraud controls, wallet accounting, Indonesian fundraising/payment regulatory review, backups and production tests are complete.
