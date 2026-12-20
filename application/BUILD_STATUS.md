# DonasiKita Build Status - Stage 01

Date: 2026-12-20

## Completed foundation
- PHP native + PDO MySQL project skeleton.
- Mobile-first landing, login, campaign, wallet, top-up status, and admin views.
- Google OAuth authorization code flow with state and PKCE.
- Session cookie hardening and CSRF protection for forms.
- MySQL schema for users, wallets, campaigns, orders, donations, ledger, and webhook events.
- Wallet service with row locks, exact amount/currency checks for top-up settlement, and idempotency keys.
- Dipayuk adapter boundary intentionally disabled pending verified merchant protocol.

## Verification
- PHP syntax checks: passed for all PHP source files.
- Local HTTP smoke tests: Home, Login, and Health returned HTTP 200.
- Automated foundation checks: 16 passed.

## Remaining before production
- Dipayuk exact merchant API contract and credentials.
- Implement invoice creation, signature validation, webhook idempotency, and payment status query.
- Implement top-up user form and direct QRIS donation flow.
- Campaign approval and evidence workflow, admin/owner operations, reporting, and payout reconciliation.
- Configure Google OAuth, MySQL, HTTPS, and deployment environment.
- Security and legal review for stored user balances and public fundraising.
