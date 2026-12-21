# DonasiKita Application Foundation (Legacy Prototype)

> **Status: LEGACY / NOT DEPLOYED.** This folder is an earlier PHP native + PDO MySQL experiment. It is not the active DonasiKita runtime and must not be used as the production deployment target.

The active application is the Cloudflare Worker in `cloudflare/worker/`, connected to Neon PostgreSQL. The approved role model for the active application is only `member` and `admin`; this historical prototype still contains an older `owner` role and MySQL schema, so its role, database, and payment code are not authoritative.

The original UI reference remains `DonasiKita-main.zip` at the repository root. The reconciliation audit is available at [cloudflare/ZIP_REFERENCE_AUDIT.md](../cloudflare/ZIP_REFERENCE_AUDIT.md).

## Historical contents

- PHP native + PDO MySQL foundation.
- Earlier Google OAuth and session experiments.
- Earlier MySQL user, wallet, campaign, payment, donation, and webhook schema.
- Earlier wallet and Dipayuk adapter experiments.

## Compatibility warning

Do not copy the MySQL schema, `owner` role, or PHP route handlers into the active Cloudflare + Neon implementation. They belong to this archived prototype only.

Dipayuk was not enabled in this prototype or in the active Worker. The active payment launch gate is documented in [cloudflare/README.md](../cloudflare/README.md).
