# DonasiKita on Cloudflare

Runtime: Cloudflare Workers (JavaScript module Worker) + D1 (SQLite semantics).
Repository: aryaandrayugabali01-hue/don
Worker name: donasikita
Intended temporary URL: https://donasikita.premiumdigital-id.workers.dev

The PHP-native prototype under application/ remains preserved. Cloudflare Workers do not execute native PHP applications; this is the Cloudflare runtime for the app.

## Stage 01
- Mobile-first public campaign landing page and campaign detail.
- Google OAuth authorization-code flow with PKCE, state validation and verified Google UserInfo.
- Secure HttpOnly session cookie, D1-backed sessions, logout and CSRF validation.
- Member wallet and immutable ledger.
- SQLite triggers prevent negative wallet balances and apply ledger entries.
- Wallet-funded donations use a D1 batch, unique idempotency keys and campaign accounting.
- Admin/owner draft campaign creation with audit log.
- Dipayuk payment boundary closed until merchant protocol is verified.

## Cloudflare resource status
The primary Cloudflare account is connected. It already has 10 D1 databases. Creating donasikita-db returned Cloudflare error 7406: system limit reached (databases per account 10). Existing databases belong to other projects and have not been modified or deleted. The D1 migration is ready but not applied. A new D1 database or deliberate plan/quota change is needed before persistent app features can be enabled.

## Secrets required later
- GOOGLE_CLIENT_ID
- GOOGLE_CLIENT_SECRET
- OWNER_EMAIL
- DIPAYUK_ENABLED (keep false until merchant protocol is verified)
- Dipayuk API credentials and webhook secret only after implementation is completed.

OAuth redirect URI after Worker deployment:
https://donasikita.premiumdigital-id.workers.dev/auth/google/callback

Add that exact URI to the Google OAuth web client after the app URL is confirmed.

## Dipayuk
Invoice creation and webhook crediting are not enabled. The exact provider domain, API base URL, access-token method, required request fields, response fields, signature algorithm/header and event lifecycle must be verified against the merchant account docs. Search results for the distinct docs.dipay.id service must not be assumed to describe dipayuk.com.

## Deployment order
1. Resolve D1 account capacity and create donasikita-db.
2. Apply migrations/0001_initial.sql.
3. Bind D1 as DB to the Worker.
4. Deploy Worker and enable its workers.dev subdomain.
5. Set Google OAuth secrets and owner email.
6. Test Google login, session expiration, wallet ledger and donations.
7. Implement and sandbox-test Dipayuk.
8. Add custom domain last.

Do not accept real user funds until payment reconciliation, fraud controls, ledger accounting, Indonesian fundraising/payment regulatory review and production tests are complete.
