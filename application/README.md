# DonasiKita Application Foundation

PHP native + PDO MySQL foundation for the DonasiKita project. This folder is separate from the original ZIP reference archive in the repository root.

## Included
- Mobile-first public campaign landing page.
- Google OpenID Connect authorization-code flow with state, PKCE, server-side token exchange, and verified Google UserInfo.
- Session hardening and CSRF validation for POST forms.
- User, wallet, campaign, payment order, donation, wallet transaction, and webhook-event schema.
- Wallet balance reads and transactional wallet donations with row locks and idempotency keys.
- Admin/owner-protected draft campaign creation.
- Dipayuk adapter boundary that fails closed until the merchant API contract is verified.

## Not production-enabled
Dipayuk invoice creation and webhook verification are not yet implemented. The exact merchant API URL, request/response schema, authorization method, signature algorithm/header, retry semantics, and credentials have not been verified for the merchant account. No endpoint or signature format is guessed.

Direct QRIS donations, top-up settlement from real provider events, bank payout/disbursement, campaign approval workflow, evidence/KYC, admin management, and automated reconciliation remain to be built. Production deployment and real-money testing have not been performed.

## Requirements
- PHP 8.1+ with pdo_mysql, curl, json, openssl.
- MySQL 8.0+ or MariaDB with InnoDB and JSON support.
- HTTPS for production OAuth callback and session cookies.

## Local setup
1. Copy .env.example to .env and configure DB values, APP_URL, and Google OAuth client settings.
2. Create a database in cPanel/MySQL, then import database/schema.sql into that selected database.
3. Set the web document root to application/public.
4. Configure the Google OAuth web client with the exact callback URL from GOOGLE_REDIRECT_URI.
5. Run locally with PHP built-in server from this directory: php -S 127.0.0.1:8000 -t public public/index.php.

## First owner account
Sign in once with the Google account that should own the application, then assign the owner role directly in the database using an explicitly verified email:
UPDATE users SET role = 'owner' WHERE email = 'verified-owner@example.com';

Never store passwords, OAuth secrets, or gateway credentials in Git.

## Balance model
Wallet amounts are stored as integer rupiah values. The service layer contains a guarded top-up settlement operation and donations from an existing wallet balance. Cash withdrawal, peer-to-peer transfer, and wallet redemption are not implemented. Review applicable Indonesian payment and fundraising requirements before accepting or holding real user funds.

## Payment gateway activation gate
The Dipayuk adapter is disabled by default. Before implementation, obtain from the merchant dashboard/support:
- Exact base URL for sandbox and production.
- Invoice creation endpoint and required JSON fields.
- Authentication headers and request-signature calculation.
- A sample successful invoice response (QR payload/checkout URL and expiry fields).
- Webhook URL, raw-body signature rules, event ID, payment status, amount, currency, and transaction reference fields.
- Status-query endpoint and retry/timeout rules.

Only after this mapping is implemented and sandbox tests pass should DIPAYUK_PROTOCOL_CONFIRMED=yes and DIPAYUK_ENABLED=true be considered. The current adapter deliberately fails closed and does not send provider requests.

## Deployment
This is PHP source for a PHP-capable host such as cPanel/shared hosting. Static-only hosting such as GitHub Pages cannot execute PHP. Keep source outside the public document root where possible and point the domain document root to application/public.
