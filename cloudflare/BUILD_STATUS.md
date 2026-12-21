# DonasiKita Cloudflare Build Status

Updated: 2026-12-21

## Connected account and deployment
- Cloudflare account connection: active (primary account associated with the repository owner).
- Worker: `donasikita`.
- Worker version uploaded: 100%.
- workers.dev subdomain: enabled.
- Temporary URL: https://donasikita.premiumdigital-id.workers.dev
- Logs and traces: enabled.
- Custom domain: not configured (intentionally deferred).

## Source of truth
- Worker source: `cloudflare/worker/src/index.js`
- D1 migration: `cloudflare/migrations/0001_initial.sql`
- Worker config template: `cloudflare/wrangler.jsonc`
- Architecture and deployment notes: `cloudflare/README.md`

## Database blocker
The Cloudflare account already contains 10 D1 databases. Creating `donasikita-db` returned API error 7406: system limit reached (databases per account 10). Existing databases were not modified or reused. As a result:
- No D1 binding is attached to the deployed Worker.
- No migration has been run.
- Google OAuth cannot complete because its user/session persistence requires D1.
- Wallet, donations, campaign administration and top-up are not live yet.

The code is prepared, but database-backed features remain disabled until D1 capacity is available.

## Payment gateway
Dipayuk invoice creation and webhook settlement are disabled. The merchant API contract and signature format for dipayuk.com have not been independently confirmed. Do not accept real payments until that is completed and tested in sandbox.

## Runtime verification
Cloudflare API confirms the Worker deployment and workers.dev route are enabled. The live HTTP URL could not be fetched by the available external browser tool during this check, so an end-to-end browser smoke test is still pending.

## User actions to collect at final handoff
1. Provide D1 capacity for a dedicated `donasikita-db` database (or explicitly authorize a suitable existing D1 to be reused after its ownership and contents are verified).
2. Configure Google OAuth credentials and the exact redirect URI once the D1-backed app is ready.
3. Provide official Dipayuk merchant API instructions and credentials for sandbox integration.
4. Connect the custom domain last.
