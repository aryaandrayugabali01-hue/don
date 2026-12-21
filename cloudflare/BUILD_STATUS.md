# DonasiKita Cloudflare + Neon Build Status

Updated: 2026-12-21

## Hosting and preview
- Cloudflare account connected.
- Worker `donasikita` deployed successfully.
- workers.dev route is enabled: https://donasikita.premiumdigital-id.workers.dev
- Cloudflare Worker logs and traces are enabled.
- Custom domain intentionally deferred.

## Cloudflare D1 blocker
Creating a dedicated D1 database failed with error 7406 because the account already has 10 D1 databases. Existing project databases were left untouched.

## Free alternative provisioned
A dedicated Neon Free PostgreSQL project was created:
- Project: DonasiKita
- Project ID: delicate-morning-92906819
- Region: aws-ap-southeast-1 (Singapore)
- Branch: main (br-ancient-glitter-biatocg4)
- Database: donasikita
- PostgreSQL: 17
- Compute: 0.25 CU minimum and maximum
- Neon Managed Auth: enabled (Better Auth)
- Google OAuth provider: shared development credential present

The following application tables were created and verified:
- users
- sessions
- wallets
- campaigns
- payment_orders
- donations
- wallet_ledger
- webhook_events
- admin_audit_logs
- system_settings

The following database routines were also installed:
- wallet_ledger_apply: serializes credits/debits and blocks negative balances.
- donate_from_wallet: locks campaign/wallet, validates balance, inserts donation and ledger entry, then accounts the campaign in one database transaction.
- settle_topup: checks order status, amount/currency and unique provider event before crediting the wallet.

The Postgres migration source is stored at `cloudflare/migrations-neon/0001_initial_postgres.sql`.

## Important current boundary
The deployed Worker is not yet connected to Neon. Its current source still expects a D1 binding. The Neon database and schema are ready, but the request handlers still need to be ported to Neon Functions or the Neon serverless driver and then redeployed. Google OAuth is provisioned for development testing only; production requires the app's own Google OAuth credentials. Dipayuk invoice creation/webhook verification remain disabled pending verified merchant documentation and credentials.

## Free plan limits and operational notes
Neon Free currently includes 100 CU-hours/project/month, 1 GB Postgres storage/project, 5 GB public network transfer/project/month, 10 branches/project, and 6-hour instant restore history. Compute scales to zero after 5 minutes. No uptime SLA and no scheduled backups on Free.

This is suitable for development and low-volume testing. Evaluate capacity, backups, availability and regulatory requirements before processing real donations or holding user balances.

## Remaining before launch
1. Connect the Cloudflare frontend Worker to the Neon-backed API.
2. Finish and test Google sign-in, user sessions, member, admin and owner roles.
3. Complete campaign lifecycle, wallet credit/debit, refunds and reconciliation tests.
4. Verify Dipayuk merchant API, implement QRIS invoice creation and signed webhook, and test in sandbox.
5. Apply production Google OAuth credentials and the custom domain last.
