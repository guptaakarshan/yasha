# Yasha

Single-brand storefront: React/Vite/Tailwind in `storefront-react`, Express/Mongoose in `server`. Existing authentication uses short-lived in-memory JWTs and rotating, hashed opaque refresh sessions in HttpOnly cookies. Supports server-priced checkout and Cash on Delivery order placement.

## Requirements

Node 22.12+ (see `.nvmrc`), npm, MongoDB 8 running as a replica set for order placement and the full test suite. On Windows use `npm.cmd` if PowerShell blocks `npm.ps1`. Run commands inside the indicated package directory.

## Install and configure

1. In `server`, run `npm ci`, copy `.env.example` to `.env`.
2. Generate a secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` and assign it to `ACCESS_TOKEN_SECRET`.
3. Start MongoDB on localhost:27017 or configure a disposable replica set using [ORDER_API.md](ORDER_API.md). Development defaults to `yasha_development`; existing explicit database names remain supported. Never copy production connection settings into development.
4. In `storefront-react`, run `npm ci`, copy `.env.example` to `.env`.
5. In `server`, optionally run `npm run seed` to insert missing sample products without replacing existing products. This command refuses production mode. Run `npm run create-admin` only against your development database when an admin account is needed.
6. Start backend: `cd server`, `npm run dev` (port 5000).
7. In another terminal: `cd storefront-react`, `npm run dev` (port 5173). Backend CORS defaults permit 5173 and 5174. If Vite chooses another port, update `CLIENT_ORIGIN` and `CLIENT_URL`.

Environment files are ignored by Git. Keep credentials private. Never put secrets in browser `VITE_` variables. Optional Google sign-in requires the same public OAuth client ID on both sides and registered frontend origins. Resend delivery requires an API key and an authorized sender. Blank integrations are not real delivery; development email previews are for local use only.

## Tests and checks

- Backend: `npm test` runs existing auth regressions and stability tests. `npm run test:unit` runs stability tests without MongoDB.
- Frontend: `npm test`, `npm run lint -- --deny-warnings`, `npm run build`.
- Tests use only `TEST_MONGODB_URI` (default local port 27017), never the application URI. The runner creates a unique `yasha_test_<random UUID>` database and test-only secrets, disables email delivery, and removes its own database after integration tests. Remote hosts, credentials, database paths and URI queries are rejected. Direct execution of database tests without the runner fails closed. For a separate local instance use `TEST_MONGODB_URI=mongodb://127.0.0.1:27019` in your shell.
- CI starts a disposable MongoDB replica set and runs the same checks. Interrupted test runs may leave uniquely named test databases; do not delete other databases.

## API and diagnostics

`GET /api/health` reports process liveness without needing MongoDB. `GET /api/ready` pings MongoDB and returns 200 when ready or 503 when unavailable. Server startup validates configuration before connecting. Existing API fields remain compatible: success uses `success: true` and resource `data` where applicable; errors use `success: false`, `error` and `message`. Auth-specific error codes are preserved. Internal failures never return stacks or duplicate values.

Frontend `services/client.js` handles credentials, bearer headers, one refresh retry, JSON and network errors; AuthContext owns session state and serializes refreshes. `authFetch` retains Response compatibility for account screens. Service functions parse failures consistently. Legacy catalog fallback behavior remains until the catalog phase.

## Production configuration

Set `NODE_ENV=production`, an explicit `MONGODB_URI` and `MONGODB_DB_NAME`, a strong token secret, HTTPS `CLIENT_URL` and exact comma-separated `CLIENT_ORIGIN` values. Use separate database credentials scoped to that database. Production cookies are Secure and HttpOnly; default SameSite is lax, path `/api/auth`, seven-day lifetime. Refresh tokens are opaque; legacy REFRESH_TOKEN_SECRET/EXPIRES_IN settings are unused and removed from the template. Set COOKIE_SAME_SITE=none only for an intentionally cross-site HTTPS deployment. Browser mutation requests from unlisted origins are rejected. Non-browser clients without Origin remain supported.

Serve the frontend build behind HTTPS and proxy `/api` to Express. Vite's proxy is development-only. `VITE_API_BASE_URL` defaults to `/api`; a separate HTTPS API URL requires matching CORS and cookie configuration. Build-time VITE values are public. MongoDB indexes are not automatically created in production; provision indexes in a reviewed deployment step. Production deployment, live Google/Resend validation and commerce hardening are outside Phase 1.

## Manual smoke test

Open the frontend, register a development user, sign in/out, reload to restore the session, open account/order history, and exercise password reset and email verification using local preview links. Check `/api/health` and `/api/ready`; stopping the development database should make readiness return 503. Confirm invalid JSON returns 400, an unlisted Origin returns 403, and nonexistent API routes return 404. Confirm the storefront design and responsive navigation remain intact.

## Phase 1 audit checks

Run `npm run test:e2e` inside `server` after installing both packages. It requires Chrome (`CHROME_PATH` can specify its executable), an available local MongoDB server, and free ports 5191 and 9229. It starts Vite and Express, opens a fresh headless browser profile, renders the storefront and tests real registration/login/HttpOnly-cookie refresh, readiness, empty order history and logout. It uses the same isolated database runner as integration tests. `API_PROXY_TARGET` configures Vite's development proxy for the harness; it defaults to localhost:5000.

Production startup requires configured Resend delivery and sender; it cannot silently preview reset links. Authenticated account routes participate in refresh retries. Logout failures remain visible rather than claiming successful logout. See DEVELOPMENT_PROGRESS.md for exact audit status and manual verification instructions.

## Product/SKU catalog (Phase 2)

See [CATALOG_API.md](CATALOG_API.md) for protected CRUD, paise contracts, atomic inventory adjustments and safe draft migration. Existing source records must be reviewed and published explicitly; frontend now loads published catalog records instead of falling back to sample products. `npm run migrate:catalog` reports only; add `-- --apply` on a backed-up development copy to migrate. No production migration was executed.

## Phase 3 storefront routes

The React storefront uses a dependency-free History API router subscribed through useSyncExternalStore. Routes: /, /products, /products/:slug, /category/:slug, /search, /wishlist, /cart and /account. Production hosting **must rewrite non-file frontend routes to index.html while preserving /api proxying**; Vite does this in development. Product details load directly by slug, not by previous navigation state.

Catalog URLs preserve search, category, filter, availability, sort and page. Search is debounced 300ms and requests are aborted when superseded. Listing requests are server-paginated; home featured cards and category links come from the published catalog. Missing products show an error rather than sample content. Price display alone converts canonical paise to rupees. Checkout and order placement are documented separately below.

Manual checks: open /products, combine search/category/price/availability/sort, advance pages and copy the URL to a fresh tab. Open a product URL directly and refresh, then use browser back/forward. Change a product price/stock using protected APIs and refresh the storefront. Switch variants and check displayed SKU-backed price, MRP discount, gallery and availability. Test empty filters, unpublished/missing slugs, backend outage/retry and mobile/tablet/desktop widths. Open /cart and /account directly. See the checkout and order sections for checkout verification.

## Phase 4 shopping

See [SHOPPING_API.md](SHOPPING_API.md) for authenticated cart persistence, guest merge behavior, wishlist synchronization, API contracts and manual account-isolation tests. /cart is a full cart page; the header bag retains the shared drawer. No new environment variables or production data migration are required.


## Phase 4.1 ? Seed the development catalog

Original product source: `server/src/seeds/data.js` from repository commit `cc2f7da`. MongoDB remains the only runtime catalog source; no frontend dataset is restored.

Before running, verify the database is exclusively development. This session's owner confirmed `yasha_storefront` is development-only. The seed requires both `NODE_ENV=development` and `SEED_DEVELOPMENT_DB` exactly matching `MONGODB_DB_NAME`; names containing prod/production/live are refused. Production mode is always refused before connection.

From `server`:

```powershell
# Copy these into a local development .env only after confirming the target.
$env:SEED_DEVELOPMENT_DB='yasha_storefront'
$env:SEED_STOCK_QUANTITY='20'
npm.cmd run seed -- --dry-run
npm.cmd run seed
```

On other shells use equivalent environment assignments and `npm`. Sample stock applies only on initial SKU creation; reruns do not restock or overwrite managed product/price/stock edits. Existing records are upgraded only when their original name/category/package/base price/description/image match the source and they have no catalog version. Other existing products are preserved. New seed-owned interrupted records can resume. No records are deleted. Ratings, review counts and unsupported provenance are not copied into new products.

The seed preserves original product base prices and every explicit source variant price, converted to integer paise; these may differ from the base price for another package size. Stable SKUs are `YN-<PRODUCT-ID>-<SOURCE-VARIANT-ID>` and variant IDs `seed-<product-id>-<source-variant-id>`. Original descriptions and image URLs are retained. These are development sample prices/stock, not independently certified business claims.

The current dataset yields **24 products, 23 published, 41 variants, five featured products**, with 20 sample units per SKU. Mustard oil stays draft because its source gives volume without weight. If a development-only sample weight is explicitly supplied via `SEED_LIQUID_WEIGHT_GRAMS_PER_LITRE`, rerunning can complete its two variants; no weight is guessed by default. Nutrition/manufacturer facts remain unset when unknown.

If Atlas SRV lookup times out, `MONGODB_DNS_SERVERS` may specify comma-separated resolver IPs for this Node process only. This session verified system DNS timed out while `1.1.1.1` and `8.8.8.8` resolved the development cluster; the ignored local .env now opts in. This does not change OS DNS or production settings. Tests ignore the resolver override and still use their isolated local database.

### Verification and manual testing

1. Keep backend (`cd server; npm.cmd run dev`) and frontend (`cd storefront-react; npm.cmd run dev`) running. Open `http://localhost:5173/products` and refresh. Expect 23 public products over two 12-item pages, not 24: the unweighted liquid stays draft.
2. Open `/products/garam-masala`, refresh, select `100g Glass Jar` (INR 204) and `500g Refill` (INR 528). Add one of each; `/cart` must show two variants and subtotal INR 732. Original base/package prices are preserved rather than recalculated from multipliers.
3. Increase/decrease/remove lines; excessive quantity is bounded by stock. Refresh to verify guest persistence. Favorite/remove products and refresh `/wishlist`; multi-variant wishlist Add opens details for explicit package choice.
4. Login A with guest cart/favorites, refresh, logout, login B and return to A; A's private lists must not appear in the guest/B view. Use local test accounts; no orders/payments should be created.
5. Test `/category/flours`, `/category/millets`, `/search?search=Garam`, price/availability/sort filters, and page 2. Published category counts: Spices 8, Millets 5, Flours 5, Roasted Namkeen 5.
6. In a disposable test database, test empty catalog, zero stock, archived/deleted records, changed price and invalid variant IDs. Do not delete or alter the seeded shared development records just to test failures. Automated tests cover these scenarios.
7. Stop only a local test backend or block API requests in DevTools: error/retry must recover after connectivity returns. A fresh QA browser also tests outage/retry without stopping the shared app.
8. Run `npm test` in both packages; frontend lint/build; `npm run test:e2e` in server uses an isolated seeded database and real Chrome. `node scripts/verifyStorefront.js` from server checks the actual live development storefront using a fresh guest browser profile; `STOREFRONT_URL` defaults to localhost:5173. It creates no users or orders on the live database.

The actual live database was seeded and rerun idempotently in this phase. No production database was seeded. No Phase 5 work was added.


### Phase 4.1 seed audit safeguards

The exported seed service verifies the active database as well as the CLI: only the explicitly confirmed development DB or a runner-verified isolated test DB is allowed. Options and all source records are validated before product/inventory writes. Dry-run disables automatic collection/index creation, and a test verifies that a fresh preview namespace remains empty.

Mutating seed runs acquire a `development_seed_locks` record identified by `repository-catalog-v1`. Normal completion/failure releases only that run's token. A crashed process can leave a lock: **do not bypass it while another seed may still be running**. Confirm the recorded host/PID has stopped, inspect partial draft/SKU records, and have the development operator remove only that stale lock before rerunning. No automatic expiry is used because a paused live process could otherwise race a replacement run. Existing managed or archived records are preserved; interrupted seed records resume only while still draft and matching the source identity fields.

For read-only live audit, `cd server; npm.cmd run seed -- --dry-run` reports current records without changing stock/publication. `node scripts/verifyStorefront.js` uses a new guest browser and never creates live users/orders. Account/stock/archive/deletion tests run against disposable databases through `npm test` and `npm run test:e2e`.


## Phase 5 checkout foundation

Checkout now lives at `/checkout` and creates validated quotes, not orders. See [CHECKOUT_API.md](CHECKOUT_API.md) for address management, ownership, serviceability, money/tax rules, quote expiry and exact manual checks.

User-approved development settings are stored in MongoDB: shipping INR 49, free shipping from INR 499, estimated 3?7 business days, no minimum, INR, tax-inclusive prices with no invented GST breakdown, COD selection. Sample PINs: 110001 / 400001 / 560001 / 700001. Run `npm run seed:checkout` from server only against the confirmed development database; it preserves existing settings. Controllers/frontend never import the example rules as runtime defaults. Production refuses unapproved or development settings.

Quote generation is read-only with respect to stock and orders. Cash on Delivery placement uses a separate transaction and revalidates the quote when the customer confirms it. Historical order reads remain functional.

For a live guest-only development QA run: `cd server`, `node scripts/verifyCheckout.js` (Chrome required). It creates expiring QA quotes, checks shipping thresholds, price tampering, session protection, 390/768/1440px layout bounds and failure/retry behavior. Do not run it against production.

## Phase 6 Cash on Delivery

See [ORDER_API.md](ORDER_API.md) for replica-set setup, indexes, manual tests, secure guest access, COD configuration and inventory invariants. The frontend confirmation route is `/orders/:orderNumber`. Database tests and Chrome E2E run against an isolated local replica set.

## Live Yasha Naturals catalog

From `server`, use `npm run catalog:extract -- yasha-catalog.json` to refresh the public WooCommerce snapshot and original photos. The extractor checks robots rules, follows pagination, cross-checks product and variant IDs, and stores photos by content hash under `storefront-react/public/images/yasha-catalog`. The snapshot records missing photos and failed downloads. The import validates the manifest without opening MongoDB when run as `npm run catalog:import -- yasha-catalog.json`.

On a confirmed development replica set, add `--apply --archive-samples` to archive repository-seeded samples and publish the source catalog. The import writes an Extended JSON backup of affected products and variants before writing, prints its path, and preserves record IDs and inventory history for archived samples. An unrelated slug conflict stops the import. Repeating the import updates source fields and preserves local inventory and reservation counts. Deploy the corresponding photo files with the storefront build.

WooCommerce public availability is retained as source metadata. New imported variants start with zero local units until actual inventory is recorded. Missing photos use a text state. Ingredients and nutrition are presented from the available source descriptions without inferred values.
