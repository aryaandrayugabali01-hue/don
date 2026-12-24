# ZIP UI integration for DonasiKita Worker

## Build
The source archive `DonasiKita-main.zip` remains in the repository root and is the visual source of truth. From `cloudflare/worker`:

```sh
npm install
npm run build:assets
npm run check
```

The build extracts the 25 HTML screens, compiled Tailwind CSS, image assets and icons into `public/`. It intentionally excludes `node_modules`, source-build tooling and package-lock contents from the static deployment.

Deploy only after validating Worker routes, Neon connectivity, Google OAuth configuration and the campaign simulation guard:

```sh
npm run deploy
```

Wrangler configuration is `cloudflare/wrangler.jsonc`; static assets are bound to `ASSETS` and passed through the Worker first so page routes and API routes stay under Worker control.

## Connected backend flows
- Google OAuth remains the only authentication method. The UI does not emulate email/password login or password reset.
- Session state uses the existing HttpOnly `dk_session` cookie and CSRF token.
- Wallet balance/history comes from the existing Neon wallet and wallet ledger.
- Campaign data/detail comes from the existing public campaign queries.
- Donation POST uses the existing `donate_from_wallet` database routine, a CSRF header and a UUID idempotency key.
- `is_simulation=true` remains visibly marked in UI and rejected by the database routine. Never convert demo campaigns into real campaigns by altering the UI.
- Dipayuk top-up and webhook remain disabled until merchant documentation/signature verification is complete.

## ZIP page adapter
The adapter in `public/app.js` runs inside each original ZIP page and updates only the relevant content nodes. Campaign cards are cloned from the ZIP's own card markup; the adapter does not replace `document.body`, inject a replacement site shell, or rewrite the informational pages. FAQ, About and Terms remain static ZIP content.

The historical PHP application is not deployed by this package.

## Production deployment

The GitHub Actions workflow `.github/workflows/deploy-donasikita-worker.yml` builds the static pages from the root `DonasiKita-main.zip`, runs the integration contract checks, and deploys the Worker plus static assets to the existing `donasikita` script.

Configure the repository Actions secret `CLOUDFLARE_API_TOKEN` with a Cloudflare API token that can edit Workers scripts and upload Worker assets for the account. The workflow is also available through manual `workflow_dispatch`; it runs automatically when the ZIP, Worker source/assets, Wrangler config, or deployment workflow changes on `main`.

The workflow does not apply Neon migrations or change domain, database, or Worker bindings. Keep the current production Neon schema and simulation-campaign guard intact.
