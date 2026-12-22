# Development progress

## Phase 1 ? Development environment and codebase stability

Implemented 2026-12-13. No commerce features added; no commits or pushes performed.

### Completed

- Reviewed source architecture, dependencies, routes, models, authentication, token rotation, cookie settings, seeding and test cleanup.
- Added Node baseline, complete environment templates and backend startup validation.
- Preserved explicitly configured development databases; production requires explicit configuration. Test runner selects unique local test databases and refuses application/remote connection targets. Integration cleanup removes only the runner-selected disposable database.
- Moved Supertest to development dependencies and synchronized lockfiles. No speculative runtime dependency removals.
- Added safe centralized error responses, strict allowed-origin CORS, browser mutation origin protection, liveness and database readiness.
- Reused existing AuthContext session refresh serialization and introduced a shared frontend request client for auth and shopping services. API error metadata survives parsing; network and malformed JSON failures are actionable.
- Fixed unused bindings/expressions and state declaration order warnings. Existing mixed-export modules and intentional prop-driven form resets are documented exceptions to advisory React fast-refresh/compiler lint rules; hook safety remains enabled.
- Seeding inserts missing sample products without replacing existing records and refuses production mode.
- Added GitHub Actions, setup/manual test documentation and regression tests.

### Architecture decisions

Keep existing route payload fields and auth error codes for compatibility. Success responses retain existing data fields; centralized errors include success/error/message and omit stacks and sensitive duplicate values. Refresh lifetime remains seven days; refresh JWT secret settings were removed because sessions use opaque random tokens. Use same-origin /api in production by default; Vite proxy remains development-only. UI composition, styling and existing shopping behavior are preserved.

### Validation

- Backend: 29 tests passed against a new temporary local MongoDB instance on port 27019; application database settings were not used.
- Frontend: 3 client tests passed; lint passed with zero warnings; production build passed in a fresh temporary output directory.
- Backend startup on port 5059: liveness and database readiness returned 200. Vite startup on port 5189: HTTP 200.
- Git whitespace check passed. Dependency lockfile installation reported zero known vulnerabilities in the available offline metadata (not a fresh online audit).
- Existing default dist directory has a Windows permission issue; fresh build output succeeds. No existing artifacts deleted to bypass it.

### Files

Created: root README.md, DEVELOPMENT_PROGRESS.md, .nvmrc, .github/workflows/ci.yml; server/src/config/env.js, server/scripts/test.js, server/tests/stability.test.js; storefront-react/src/services/client.js, storefront-react/tests/client.test.js.
Modified: both package.json/package-lock.json, both .env.example and package READMEs; backend app/config db/index/error middleware/routes index/seed script/auth tests; frontend App, AccountAuthModal, AllProductsPage, AuthContext, authService, api service and oxlint configuration.

### Database/API/environment changes

No model migrations or changes to customer records. New GET /api/ready; GET /api/health adds success while retaining its previous fields. CORS now rejects unlisted development origins. Error middleware returns conflict 409 and validation/JSON 400 without internal details.
Required: ACCESS_TOKEN_SECRET (64+ random characters). Development has local defaults. Production also requires MONGODB_URI, MONGODB_DB_NAME, HTTPS CLIENT_URL/CLIENT_ORIGIN. Optional integration/cookie/JWT/admin settings are listed in server/.env.example. TEST_MONGODB_URI is local-only; TEST_MONGODB_DB_NAME/YASHA_TEST_RUNNER are runner-generated, never developer-managed. Frontend VITE_API_BASE_URL defaults /api; VITE_GOOGLE_CLIENT_ID is optional/public.

### Remaining dependencies and known issues

Real Google OAuth, Resend delivery and hosted CI have not been exercised; credentials/provider setup and a pushed branch are needed. No production database was accessed. Browser visual/manual interaction checks remain for the developer following README; HTTP startup and auth API regressions passed. A production database should use least-privilege credentials and controlled index provisioning. Existing client-side catalog/demo checkout and price-trusting order business logic remain future-phase work and are not production-ready commerce. Do not accept real orders yet.

### Acceptance

Phase 1 implemented and automated/startup checks passed. Fresh developer instructions provided. Manual browser/provider checks and hosted CI execution are pending external verification. Stop here until the next requested phase.


## Strict Phase 1 audit ? 2026-12-13

This audit supersedes the earlier phase-completion assessment. Reviewed actual working-tree changes and existing callers, not just the previous report. No next-phase commerce work was started.

### Defects fixed

- Authenticated `/auth/me`, password changes and account-link routes now participate in one refresh retry. Parallel failures share a refresh promise and delayed failures reuse the newer token.
- Shared client rejects unrelated URLs before adding bearer/cookie credentials; handles null/invalid JSON, 204 and network errors; preserves only supported error metadata.
- Auth service keeps every original exported operation while removing duplicated/dead error branches. Logout now rejects failed requests instead of claiming success. Account order-history non-2xx responses show the existing error state.
- Session restoration cannot overwrite logout state with a late response; logout waits for an active refresh to settle before revoking its cookie.
- Backend refresh rotation atomically consumes a token once. Concurrent submissions cannot mint multiple successor sessions. Replay detection remains deliberately fail-closed and may require signing in again after concurrent reuse.
- Added validation for Google credentials, verification email input, cookie names, CLIENT_URL and positive token expiry. Preserved the legacy validation error code and added the missing message field.
- Startup failures no longer log raw connection errors. Production requires configured email delivery; token fallback logs are development-only and automated tests do not log reset/verification tokens.
- Added credential scope, concurrent refresh, service-export, invalid-response, CSRF, invalid-input, production email and browser regressions. Test runner normalizes cookie/origin settings so local .env cannot change test behavior.
- Added browser test to CI and documented Chrome/proxy requirements.

### Original requirement classification

| # | Requirement | Status | Evidence / limits |
|---|---|---|---|
| 1 | Review structures, dependencies and configuration | Completed and verified | Source/diff inspection, manifests, route/service callers and configuration reviewed. |
| 2 | Fix builds, lint, imports, unnecessary dependencies | Completed and verified | Default build passed outside sandbox; lint zero warnings; import/service regressions pass. Supertest moved to dev dependencies. |
| 3 | Standardize environment templates | Completed and verified | Complete backend/frontend templates; public browser config separated; test settings runner-owned. |
| 4 | Backend startup environment validation | Completed and verified | Validation tests reject weak/missing secret, invalid URL/cookie/expiry and incomplete production config. Startup validation precedes connection. |
| 5 | Separate development/test/production DB configs | Completed and verified | Test URI cannot fall back to application URI; production explicit; development defaults retained. |
| 6 | Prevent tests accessing application databases | Completed and verified | Random runner-owned local DB, strict URI/name guards; integration and browser tests use temporary MongoDB instance on 27019. |
| 7 | Error middleware / response conventions | Completed and verified | Invalid JSON, validation, unknown route, CORS and API-client error tests; legacy auth codes remain compatible. |
| 8 | Auth middleware, refresh, CORS, cookies | Completed and verified | Auth/ownership/admin regressions, concurrent refresh, browser cookie restoration and logout; live Google verification remains external. |
| 9 | Reusable authenticated frontend API client | Completed and verified | Seven client tests plus real browser-to-backend lifecycle; shared auth and shopping helpers. |
| 10 | Liveness and DB readiness | Completed and verified | Disconnected readiness 503 regression; connected readiness checked through browser proxy. |
| 11 | GitHub Actions build/lint/backend tests | Implemented but not verified | Workflow also runs browser test; hosted workflow not triggered because commit/push is not authorized. |
| 12 | Installation/database/seeding/startup documentation | Completed and verified | Root README documents commands, environments, isolated tests and seed behavior; local startup/browser harness exercised. A separate clean-machine onboarding has not been performed. |
| 13 | Preserve working features and UI design | Implemented but not verified | Auth regressions/build/browser rendering pass; no styling changes. Full mobile/desktop visual inspection remains manual. |

### Actual final results

- Backend unit/integration: **34 passed, 0 failed** (`npm test`, local temporary MongoDB on 27019).
- Frontend unit/service tests: **7 passed, 0 failed** (`npm test`).
- Browser E2E: **1 passed, 0 failed** (`npm run test:e2e` in server). Real headless Chrome rendered the app and exercised frontend services against Express/MongoDB: readiness, register, login, cookie refresh, authenticated profile, empty orders and logout revocation. It does not claim button-by-button or visual coverage.
- Frontend lint: **zero warnings/errors** (`npm run lint -- --deny-warnings`).
- Default frontend production build: **passed**, 24 modules, executed outside the sandbox. Sandboxed build still cannot unlink an older generated dist asset; no source/build configuration defect was found. Fresh temporary output also compiled successfully.
- Backend source/script syntax checks and `git diff --check`: passed.
- One intermediate run found a validation-code compatibility regression; restored existing code and reran successfully. No failing intermediate result is counted as passing evidence.

### Exact manual verification

1. Start local MongoDB. Follow root README to install both packages, copy templates and generate ACCESS_TOKEN_SECRET. Keep real customer/production database settings out of local .env.
2. In `server`, run `npm run dev`. In `storefront-react`, run `npm run dev`. Open `http://localhost:5173` (if another port is selected, configure CLIENT_ORIGIN and CLIENT_URL).
3. Open account, register with a unique local email and password `Password123!`; confirm success/loading states, then sign out and log in. Reload and confirm the cookie restores the signed-in account. Verify no JWT is stored in localStorage.
4. Open account order history for the new account: confirm an empty state. Stop backend, retry loading orders: confirm an error appears and the spinner stops. Restart backend and retry.
5. In browser DevTools Network, confirm refresh cookie is HttpOnly, path /api/auth and SameSite lax locally (Secure in production HTTPS). Sign out; reload and confirm the account remains signed out.
6. In another terminal run `curl.exe -i http://localhost:5000/api/health` and `curl.exe -i http://localhost:5000/api/ready`: both 200. Stop only your local MongoDB instance and repeat readiness: 503. Restart it.
7. Run `curl.exe -i -H "Origin: https://untrusted.example" http://localhost:5000/api/health`: expect 403. Request `/api/does-not-exist`: expect 404 with success/error/message. Submit invalid login JSON: expect 400 without stack or sensitive input values.
8. Trigger forgot password and verification locally; use development preview links and confirm expired/reused tokens are rejected. Verify invalid form inputs show errors and buttons leave submitting state after failure.
9. Check desktop and mobile widths, account modal, navigation, catalog, cart drawer and typography against the existing design. Do not place real orders; checkout remains outside this phase.
10. Run backend `npm test`, frontend `npm test` and `npm run lint -- --deny-warnings`; run backend `npm run test:e2e` with Chrome available and ports 5191/9229 free. Run frontend `npm run build` from a shell able to replace generated dist files.

### Remaining issues and acceptance decision

No known critical Phase 1 automated test failure remains. Local engineering acceptance passes, but verification is **not fully closed**: hosted CI and visual/manual checks are pending. Live Google and Resend tests require provider credentials/setup; no successful external delivery is simulated. Source UI remains unchanged, but exact visual equivalence is not certified by the service-level browser test. Existing hardcoded catalog and simulated checkout are explicitly future-phase behavior, not Phase 1 deliverables. No production DB, schema migration, commit or push occurred.


## Phase 2 ? Product, SKU and inventory management (2026-12-13)

Implemented and locally tested. No admin dashboard, checkout, payment integration, commit or push added.

### Features and architecture

- Extended legacy Product documents with slug, lifecycle status, short/detailed descriptions, SEO, alt-text galleries and optional structured food information. Removed invented default ratings, provenance, guarantees and stock.
- Separate Variant collection with globally unique variantId/SKU, integer-paise selling price/MRP, INR currency, package units, weight, optional images/batch dates and independently controlled availability/inventory.
- onHand/reserved invariants and derived available stock/out-of-stock/low-stock reporting. Admin inventory adjustment atomically changes stock and appends actor/reason/time/result in the same document; concurrent reductions cannot overdraw or consume reserved stock. Direct inventory changes in metadata requests are rejected. Inventory history is embedded and must be moved to a transactional ledger for extreme volume before document-size limits; reservations are deliberately not writable until checkout.
- Existing product routes now validate inputs, whitelist updates, paginate/filter/search/sort, hide all nonpublished/unmigrated records and archive instead of physically deleting. Public data uses canonical SKU paise and omits unverified legacy ratings/claims. Admin routes reuse existing authentication and role authorization.
- Storefront home/catalog/search/wishlist selection loads published API products. Detail variants use database records, not category multipliers. Loading/error/retry/empty states provided; unavailable variants cannot be added from product detail. Styling/branding preserved; no admin UI built.
- Additive, resumable migration is dry-run by default; preserves source fields, creates technical base-package SKUs only where weight/package/base price can be interpreted safely, keeps zero unverified inventory and draft status. Seed copies source identity/base-package data only, never generated package prices, ratings or provenance. Neither migration nor seed was run against the user's existing DB.
- Tests run sequentially because integration suites drop their own shared runner-selected disposable database at teardown; this prevents cross-suite cleanup races.

### Files created

server/src/models/Variant.js; server/src/validators/catalogValidators.js; server/src/services/catalogMigration.js; server/scripts/migrateCatalog.js; server/tests/catalog.test.js; CATALOG_API.md.

### Files modified in this phase

Product model; productController/productRoutes; error middleware (optimistic write conflicts); seedProducts; test runner; backend package scripts; frontend App, AllProductsPage, ProductDetailPage, WishlistPage; root README and this progress file.

### Database/API/configuration

New variants collection and unique SKU/variantId indexes. Additive Product fields and slug/status/category indexes. No existing orders or customer schemas changed. Legacy source fields retained for inspection. No new secrets/environment variables. Existing MongoDB settings apply; production indexes/migration need separately reviewed deployment.

Routes: public existing product list/details/similar/categories; protected GET /products/manage and /manage/:id; existing POST/PUT/DELETE product management (DELETE archives); POST /products/:id/variants; PATCH/DELETE /products/:id/variants/:variantId; POST /products/:id/variants/:variantId/inventory. Full bodies and exact manual steps are in CATALOG_API.md.

### Verification

- Full backend suite: 35 passing tests against disposable local MongoDB; includes original authentication regressions and catalog lifecycle integration.
- Targeted final catalog test passed again after additional authorization, invalid MRP, direct stock-write and concurrency assertions.
- Frontend: 7 tests passing; lint zero warnings; final production compilation passed using fresh temporary output.
- Existing browser E2E passed (storefront rendering and authentication/readiness lifecycle). Product-management UI is not part of this phase; manual product API workflow documented.
- Tests verify duplicate SKU rejection, fractional paise rejection, draft/archive hiding, protected management, zero-stock detection, concurrent reductions, migration dry-run, idempotence and known-price conversion.

### Acceptance and dependencies

All Phase 2 API/model acceptance criteria are implemented and exercised on fixtures: sellable variants have unique database-backed SKU, paise price and inventory record; management is role-protected; migration preserves original fields and is repeatable; unpublished products are hidden by public product endpoints. Applying migration to the user's development copy and confirming actual SKU/package/price/stock facts requires the operator; no production/customer data was altered. Unknown nutrition/manufacturer/allergens remain unset rather than fabricated. Products remain drafts/unavailable until reviewed, stock-adjusted and explicitly published. Batch metadata is supported, but per-lot stock allocation/expiry-aware fulfillment is deferred to fulfillment, not simulated. Hosted CI/live integrations and complete visual review retain prior-phase verification limits. Stop after Phase 2.


## Phase 2 strict audit ? 2026-12-13

Supersedes the earlier unconditional acceptance statement. Reviewed product/variant models, catalog controllers, inventory pipeline, migration, source data and frontend callers. Fixed minimum-price display/sort disagreement, strict query-type checking and inherited filter-key handling, and advanced variant document versions on inventory/archive writes to detect stale metadata saves. Removed hardcoded product-detail star ratings/purity guarantees and rendered stored food metadata/verified information.

### Original requirements

| Requirement | Status | Evidence / limits |
|---|---|---|
| Product identity, descriptions, gallery, featured, lifecycle, SEO | Completed and verified | Model/API inspection, lifecycle integration test; browser visual/SEO presentation not fully tested. |
| Unique variant ID/SKU, packages, paise prices, weight, availability/inventory/images | Completed and verified | Unique indexes, schema/API checks, integration test. |
| Ingredients/nutrition/allergens/shelf life/storage/manufacturer/verified information | Implemented but not verified | Validated API fields and product-detail rendering; no comprehensive field round-trip/browser test or merchant evidence validation. |
| Optional batch and expiry tracking | Partially implemented | Lot/date metadata supported; per-lot counts and expiry-aware availability are not implemented. |
| Inventory counts, low-stock/history/out-of-stock/negative protection | Completed and verified | Atomic pipeline and concurrent reduction integration assertions. Embedded history remains a document-size scaling limit. |
| Public listing/details, filters/search/sort/pagination | Completed and verified | API inspection/integration checks; minimum-price contract aligned during audit. |
| Protected product/variant CRUD and inventory adjustments | Completed and verified | Admin/customer authorization and schema tests; admin listing currently capped at latest 100. |
| Integer paise, INR, unit distinction | Completed and verified | SKU fields/minimum price in paise; display adapter alone converts to rupees; legacy data labeled. |
| Safe migration/seed using legitimate source fields | Implemented but not verified | Fixture dry-run/idempotence/price conversion passed. Existing real records have not been migrated or independently confirmed. Migration infers base-package net weight, which needs operator confirmation before sale. |
| Schema validation/indexes/tests | Completed and verified | Isolated backend suite passed; production index deployment remains external. |

### Actual checks

Backend 35/35 passed on disposable local MongoDB, frontend 7/7 passed, lint zero warnings, whitespace check passed. Production compilation to fresh temporary output passed before the last food-detail presentation change; final compilation rerun recorded separately below. Existing headless browser rendering/authentication smoke test 1/1 passed; this is not a catalog-specific button-by-button E2E test. No credentials/customer data exposed in these checks, no existing user DB migration, commit or push.

### Manual acceptance procedure

Follow CATALOG_API.md Manual acceptance steps 1?9 exactly: create a draft with a local admin, verify public 404, add a SKU priced 24000/28000 paise, reject duplicates/fractional money/customer inventory writes, adjust +5 then reject -6, inspect history, publish and confirm public search/sort/details, archive and confirm exclusion; dry-run/apply migration twice only on a backed-up development copy. In the browser inspect stored ingredients, nutrition basis/units and alt text, multiple variant selection, minimum-price consistency, unavailable button state and loading/error/empty states. Test catalog workflows at mobile and desktop widths.

### Outstanding acceptance limits

Phase 2 is **not fully verified/closed**. Catalog-specific browser E2E, comprehensive food/image/SEO round-trip testing, batch-level inventory semantics and a real-data migration rehearsal remain outstanding. Existing admin manage listing has a 100-record cap and adjustment history is embedded; these operational limits must be addressed before high-volume use. Merchant confirmation is required for SKU/package/price/weight/inventory and food claims; tests cannot supply that evidence. No next phase started.


## Phase 3 ? Complete storefront/catalog integration (2026-12-13)

Implemented URL-driven React navigation with a useSyncExternalStore History API adapter. Registry access denied installation of react-router-dom; no dependency was added and no mocked router is used. Browser push/pop/replace operations drive the actual application. Production requires index.html fallback excluding API/assets.

Completed: API homepage featured products/category links; server-driven listing/detail; canonical variant/paise/availability selection; debounced API search suggestions and search page; combined category/price/availability/sort/pagination URLs; real gallery/food fields and related products endpoint; loading skeletons, empty/error/retry states; /products/:slug direct loading, /category/:slug, /search, /cart, /account and wishlist routes. Removed duplicated frontend dataset and generated prices; removed simulated checkout-success alert. Existing cart display remains local; no order/payment requests added. Old cart entries without SKU/variant identifiers are discarded. No fabricated review counts added.

Backend change: availability=in-stock|out-of-stock filter applied before count/pagination and combined with existing search/category/price/sort. No database models/migrations or new environment settings.

Created: frontend CatalogPage.jsx, services/catalog.js, services/router.js, tests/catalog.test.js. Modified App.jsx, AllProductsPage.jsx (retained reusable styled ProductCard, removed dataset), ProductDetailPage.jsx; backend productController.js, catalog integration test and browser E2E; root README and progress file.

Checks: full backend 35 passing tests; frontend 9 passing tests; zero-warning lint; production compilation to temporary output passed. Expanded real Chrome E2E passed with published product fixture, combined listing query, direct product URL fetch/navigation, back/forward plus authentication/readiness regressions. These checks do not certify every responsive viewport. Final minor category-link/card presentation changes received lint/build recheck.

Acceptance: catalog reads are database-backed, shareable/refreshed product routes work, filters combine before pagination and purchasable selections carry real SKU/variant IDs. Database updates appear on subsequent requests/navigation/refresh (no live push subscription). Operational dependencies: published, reviewed inventory is required; production SPA rewrites and mobile/tablet/desktop visual QA remain deployment/manual verification. No commits, pushes, production data changes, dashboard, payment or order placement added. Prior Phase 2 batch/migration operational limits remain unchanged.

Manual steps: use README Phase 3 checks; create reviewed draft/SKU and publish via CATALOG_API.md. Open /products?search=flour&availability=in-stock&sort=price-asc&page=1; change filters and pages, copy URL to new tab, open /products/<slug> and refresh/back/forward, switch variants and confirm database price/stock/images; archive the product and reload to confirm not found. Stop backend and retry to confirm error/loading completion. Inspect all routes at phone, tablet and desktop widths. Stop after Phase 3.


## Strict Phase 3 audit ? 2026-12-13

Reviewed actual routing, API effects, card/detail contracts and homepage sections. Previous phase-completion claim was too broad: hardcoded gift products and sample testimonials still existed. Removed those unsupported commerce/review sections rather than presenting them as database content. Preserved branding/styles on remaining components.

Fixed: stale catalog responses guarded after abort; cancellable/retryable category requests; neutral INR filter labels; synchronous primary navigation (removed delayed history mutations); variant image index/quantity reset and stock-bound quantity controls; related-product failures visible with retry; out-of-stock detail indication. Added real Page.reload browser coverage for direct product URLs and browser exception diagnostics.

### Original requirement classifications

| # | Requirement | Status | Evidence/limits |
|---|---|---|---|
| 1 | API homepage, featured/categories/recommendations | Completed and verified | Source/API review; unsupported hardcoded gift offers removed; related endpoint used. |
| 2 | API listing/detail | Completed and verified | Published fixture browser navigation and isolated API tests. |
| 3 | Real variant selection/prices/SKUs/availability | Completed and verified | Model/API/selection inspection, SKU tests; quantity/gallery resets fixed. |
| 4 | Debounced functional search | Completed and verified | 300ms abortable requests and combined-query tests. |
| 5 | Category/price/availability/sort/pagination | Completed and verified | URL parameters forwarded together; backend filters before count/pagination. |
| 6 | Dynamic galleries/product info | Implemented but not verified | Stored and variant image rendering inspected; exhaustive multi-image/food browser interaction not covered. |
| 7 | Accurate prices/discounts/stock | Completed and verified | Canonical paise adapter tests, minimum-price and variant MRP logic reviewed. |
| 8 | Related products | Completed and verified | Uses published similar-products API; failure now visible/retryable. |
| 9 | Skeleton/empty/error/retry states | Implemented but not verified | Implemented and inspected; full browser network-fault matrix not executed. |
| 10 | Real routes/history/direct links | Completed and verified | Native History React adapter; browser direct route, back/forward and actual reload passed. |
| 11 | Remove generated prices/datasets/fallbacks | Completed and verified | Duplicated dataset removed; hardcoded offers removed during audit. |
| 12 | No fabricated ratings/counts | Completed and verified | Sample testimonial section removed; product data does not supply fabricated ratings. |
| 13 | Responsive mobile/tablet/desktop | Implemented but not verified | Responsive classes remain; full viewport/visual comparison is pending. |

### Actual tests

Backend 35 passed; frontend 9 passed; lint zero warnings; production build to fresh temporary output passed. Existing catalog/browser smoke run initially failed on an empty root without a captured error; after adding exception diagnostics the expanded browser test passed, including actual product-page reload. This intermittent initial-render failure is not assigned a speculative cause and remains a test stability observation. Final browser repeat/build results appended below. Tests used only a temporary local MongoDB instance; no user/production DB modified.

### Exact manual acceptance steps

1. Install/start as README describes; publish a local product with two differently priced SKUs and galleries using CATALOG_API.md. Set one SKU in stock and another out of stock.
2. Open /products?search=flour&availability=in-stock&sort=price-asc&page=1. Change category, price band, sort and page; verify query parameters and API requests agree. Paste URL into a fresh tab.
3. Type search quickly; confirm obsolete requests abort and results reflect the final term. Try an unmatched search and confirm empty state.
4. Open /products/<slug>, refresh, use back/forward and confirm correct product. Test a missing and an archived slug; neither should show a sample product.
5. Switch variants; check paise-to-INR price, MRP discount, image, alt text and stock. Gallery index and quantity must reset. Increase quantity to availableStock; increment must stop. Out-of-stock selection must disable purchase action.
6. Update price/stock via admin API, refresh and verify changes on listing/detail. Confirm featured/category sections follow published database records.
7. Stop backend and load catalog/category/detail: check error and retry states; restart and retry. Test related-product failure separately.
8. Open /cart and /account directly; close and use browser back/forward. No order/payment request should occur.
9. Repeat at 390px, 768px and 1440px widths; inspect overflow, text, filters, gallery, modals and keyboard controls. Production hosting must rewrite frontend paths to index.html, excluding /api and static assets.

Acceptance: no known failing catalog API/build/unit assertion remains, but **full verification remains open** for responsive visual QA, fault-matrix browser coverage and intermittent browser startup stability. No next-phase features or commits/pushes added.

Final audit checks: instrumented Chrome browser regression passed twice consecutively, including direct product reload; final production compilation passed after stock-label change. Earlier intermittent empty-root failure remains documented. No test failure is hidden or counted as a passing run.


## Phase 4 ? Complete cart and wishlist management (2026-12-13)

### Completed

- New server-owned Cart documents scoped uniquely to authenticated user. Compact line identity productId/variantId/qty; catalog-derived SKU, integer-paise prices and stock. Repeated variant additions merge; different variants stay separate.
- Guest-safe cart validation removes missing/unpublished/unavailable variants and clamps quantities to onHand-reserved with notices. Rejects invalid numeric input/client price fields. Totals and stock come from the backend, never trusted browser values.
- Server cart revisions reject concurrent stale writes with 409. UUID merge receipts prevent retry/StrictMode/login duplicate additions; guest lists clear only after cart and wishlist merge succeed.
- Existing drawer and complete /cart page share shopping state, counts and subtotals. Quantity adjustment/removal/clear, price/stock revalidation and explicit loading/error/success/empty/retry states. Removed invented shipping promotion/charge from totals. No purchase/order/payment action added.
- Guest storage uses a dedicated key; account carts/wishlists never persisted in browser storage. Identity changes immediately mask prior state, abort old requests and serialize mutations. Legacy shared cache keys discarded to avoid inheriting another customer's data.
- Authenticated wishlist connects to ownership-protected APIs. Login uses atomic union, regular actions use idempotent add/remove; duplicates prevented. Guest favorites persist and validate against published records. Missing/unpublished favorites disappear; multi-variant products open detail for package selection. No automatic favorites.
- Wishlist capacity enforced atomically at 200; cart input up to 100 lines, quantities 1?10000 bounded by stock. Server price snapshots produce changed-price notices; guest snapshots are revalidated and compared on reload.
- Fixed shared API JSON cancellation handling exposed by browser tests: AbortError is preserved and obsolete catalog requests cannot overwrite current error state.

### Files created

server/src/models/Cart.js; server/src/services/shopping.js; server/src/routes/cartRoutes.js; server/tests/shopping.test.js; storefront-react/src/context/useShopping.js; storefront-react/src/components/CartPage.jsx; SHOPPING_API.md.

### Files modified

Backend routes/index.js, routes/wishlistRoutes.js and wishlistController.js; frontend App.jsx, WishlistPage.jsx, services/client.js and CatalogPage.jsx; frontend client regression tests; browser E2E; README and this file.

### Database/API/environment

New carts collection with unique user index, revision and retry-safe merge receipts. Server-generated price snapshots are informational, never authoritative for future checkout. Existing product/order/customer data untouched; wishlist model reused. No migration run against user data and no new environment variables. Production cart index must be provisioned in deployment.

New POST /api/cart/validate, GET/PUT /api/cart, POST /api/cart/merge and POST /api/wishlist/validate. Existing wishlist routes retain ownership enforcement, add merge union and explicit add/remove semantics. See SHOPPING_API.md for request/response details.

### Actual checks

Full backend: 37 tests passed. Final targeted shopping suite passed again after price-snapshot and atomic wishlist-capacity changes. Frontend: 10 tests passed, lint zero warnings, production compilation to fresh temporary output passed. Browser E2E passed with real catalog guest add, stored cart, /cart display and refresh restoration, plus previous product-routing/auth/readiness checks. One intermediate failure was an incorrect history expectation after inserting /cart into the test; fixed expectation. Another failure exposed aborted JSON being misreported as a response failure; fixed client and regression-tested cancellation. Passing final results do not conceal those intermediate failures.

Automated coverage: identity-aware variant merging, stock bounds, invalid quantities, persisted authenticated cart, retry-safe guest merge, revision conflicts, unauthenticated rejection, two-account cart isolation, wishlist ownership/deduplication, price changes and product removal. No existing dev/prod database used; a temporary local MongoDB instance was used for all tests.

### Manual testing and acceptance

Exact steps 1?9 in SHOPPING_API.md cover drawer/page parity, two package sizes, guest refresh, favorites, login union, logout isolation, switching customers A/B, price/stock changes, multi-device revision conflicts and network failures. Two-account React UI login/logout and responsive visual checks remain manual; backend isolation is automated. No known failing automated acceptance check remains. Guest and authenticated API flows are implemented and locally tested; no checkout means inventory is not reserved and must be revalidated again before any future transaction.

Operational limits: merge receipt retention is unbounded to preserve retry safety; an explicit retention policy is needed before very high-volume lifecycle cleanup. Browser storage denial prevents persistence across refresh and is handled without claiming persistence. Readiness/public catalog and prior-phase deployment/provider/visual verification limits remain. No commit/push, production mutation, order creation or payment integration. Stop at Phase 4.


## Strict Phase 4 audit ? 2026-12-13

Supersedes the previous completion assessment. Reviewed actual shopping hook, persistence, cart validation/revisions/merge receipts, wishlist ownership/mutations and both cart surfaces. No next-phase work was started.

### Defects fixed

- Initialization results and browser writes are guarded by account plus retry generation. Retry and owner changes abort superseded work; queued stale operations cannot apply to a new account/session. Notices are applied only after the same guard.
- Storage-denied browsers retain a real in-memory guest snapshot for subsequent login merging; state is not recreated empty on each read. Extracted tested helpers into services/shoppingState.js.
- Quantity overflow now rejects without silently filtering out the line. Decrease-to-zero removes the line. Corrupt persisted input is sanitized separately.
- Committed guest cart merges clear pending guest cart state before the separate wishlist merge; failed wishlist synchronization retains only pending favorites, avoiding re-adding a previously committed cart after guest edits/retry. Updated documentation to match this behavior.
- Concurrent first wishlist creation tolerates duplicate-key races. Empty guest logins do not grow cart merge receipts. Oversized combined carts return actionable 409; old unavailable lines are revalidated before applying the capacity check.
- Added stronger integration coverage for parallel merge replay, invalid updates preserving state and persisted clear. Expanded real browser coverage to actual React A/B login/logout forms rather than treating standalone auth service calls as UI account-isolation evidence.

### Original requirement status

| Requirement | Status | Evidence / limits |
|---|---|---|
| Add by product/variant/quantity | Completed and verified | Backend canonical validation and browser guest add. |
| Merge identical variants, preserve package sizes | Completed and verified | Identity merge unit/integration assertions. |
| Increase/decrease/remove quantities | Completed and verified | API quantity updates; pure UI helper regressions for stock bound and zero removal. |
| Clear cart | Completed and verified | Persisted clear integration assertion and shared page operation. |
| Accurate count/subtotal/product information | Completed and verified | Catalog-derived response and browser SKU/subtotal rendering. |
| Quantity vs inventory | Completed and verified | Clamp/reject/stock tests; no stock reservation introduced. |
| Guest refresh persistence | Completed and verified | Browser guest cart reload assertion. Storage denial cannot support refresh persistence; in-memory behavior tested. |
| Authenticated server persistence | Completed and verified | DB integration and A returning through actual UI. |
| Safe guest/auth merge | Completed and verified | Idempotent/parallel replay tests; actual UI guest-to-A merge. |
| No account leakage after logout | Completed and verified | Backend ownership plus actual UI A?guest?B?A isolation. |
| Revalidate prices/availability | Completed and verified | Server revalidation tests, changed price/archive assertions. |
| Inform price/availability changes | Completed and verified | Snapshot notice assertions and response/UI notice paths. |
| Authenticated wishlist UI/API connection | Completed and verified | Shared hook uses owner-protected API; backend authorization tests. Full wishlist UI fault-matrix remains manual. |
| Guest wishlist persistence | Implemented but not verified | Dedicated guest storage path/unit helper verified; wishlist-specific browser refresh interaction not yet automated. |
| Wishlist synchronization on login | Completed and verified | Atomic union API tests and inspected hook integration. |
| Wishlist deduplication | Completed and verified | Set-based mutations and duplicate-input integration assertion. |
| Wishlist to cart with variant selection | Implemented but not verified | Multi-size detail selection and single-size queue paths inspected; complete browser interaction not automated. |
| Remove unavailable wishlist products | Completed and verified | Published-record filtering/archive integration test. |
| No preselected favorites | Completed and verified | Empty guest initialization and removed legacy shared keys. |
| Complete cart page and drawer | Completed and verified | Shared hook, /cart browser rendering and inspected drawer handlers. |
| Loading/error/empty/success states | Implemented but not verified | Implemented and inspected; exhaustive browser outage/retry/partial-merge failures remain unautomated. |
| Preserve UI design/responsiveness | Implemented but not verified | Existing palette/drawer retained; full visual viewport comparisons pending. |
| Automated merge/stock/quantity/isolation tests | Completed and verified | Unit, DB integration and actual login/logout browser checks. |

### Actual final verification

- Backend full suite: 37 passing, 0 failing; final targeted shopping tests passed again after empty-merge/capacity changes.
- Frontend: 13 passing, 0 failing (including quantity-overflow and storage-denied regressions).
- Lint: zero warnings/errors. Backend syntax and Git whitespace checks passed.
- Production compilation: passed to a fresh temporary directory after helper extraction.
- Expanded Chrome E2E passed: guest add/storage/refresh, product route reload, actual UI A login guest merge, logout empty guest view, B private empty cart, return to A restores its private cart. Final repeat result recorded below.

### Manual testing (exact steps)

1. Use root README to start backend/local MongoDB/frontend. Publish a reviewed product with two variants and known stock via CATALOG_API.md. Keep production settings out of local setup.
2. In a fresh browser profile select each variant and add one. Open drawer and /cart. Add one size again: same variant quantity increases; other size stays separate. Check names, SKUs, quantities and subtotal against server paise values.
3. Increase to stock limit; the next increase must reject without removing the item. Decrease to zero, Remove and Clear must persist. Re-add a line and refresh to confirm guest restoration.
4. Favorite a product, refresh and open wishlist. Multi-size Add opens product details for explicit choice. Archive it through admin API; reload and verify it disappears gracefully.
5. Login A with guest cart/favorites. Verify union exactly once after refresh/retry. Logout: private A items must not appear as guest. Login B: A items must not appear. Return to A: A data must remain.
6. Change SKU price or stock in admin API while cart is open; use Check prices and availability. Verify changed-price/reduced-quantity/removed-item notices and recomputed totals. Do not submit any order.
7. Open two A sessions, edit cart in one, then edit the older revision in the other. Expect 409 with reload guidance; neither silent overwrite nor false success.
8. Stop backend during a cart or wishlist operation and during login merging. Error/retry must be visible, guest data retained unless already committed to A, and retries must not double cart quantities. Restart and retry.
9. Deny browser storage: guest in-memory operations/login merging still work; refresh persistence is unavailable and must not be assumed. Test desktop/mobile/tablet drawer, page, wishlist and keyboard interactions.

### Acceptance decision and remaining issues

No known critical failing automated cart/isolation requirement remains. Phase 4 functional acceptance is supported locally, but full verification remains open for wishlist-specific browser flows, exhaustive partial-failure tests and responsive visual QA. Merge receipts for actual nonempty guest merges still require a future explicit retention policy at high volume; empty logins no longer add receipts. Shopping validates stock but does not reserve it; this is not a transaction guarantee. No production/customer DB changes, new environment variables, orders, payments, commits or pushes. No next development phase begun.

Final Phase 4 audit repeat: expanded Chrome account-isolation/cart regression passed again after helper extraction and empty-merge optimization. No final failing automated check remains.


## Phase 4.1 ? Development database seeding and integration verification (2026-12-13)

### Diagnosis and authorization

The configured Atlas DB already contained 24 original legacy products, not zero records. It had zero separate SKU records and zero published v2 products, explaining the empty storefront. Owner explicitly confirmed yasha_storefront is exclusively development and safe to seed. All 24 original records matched repository source identity/description/category/package/base price/image. Source file is tracked at commit cc2f7da. No production database accessed for writes.

### Changes

Added developmentSeed service for source adaptation, configurable sample stock, stable variant IDs/SKUs, prevalidation, preview, non-destructive upgrade and idempotent reruns. CLI remains npm run seed; requires explicit development mode and exact database confirmation, refuses production names/mode. Managed records are never overwritten; only verified original legacy records or unfinished records owned by this seed are upgraded. Additive Product seedSource/seedComplete markers support interrupted-run recovery. Original price/package information is retained; no fabricated ratings/nutrition or source variants generated from frontend multipliers.

Original liquid source lacks weight, so mustard oil remains draft until an explicit development liquid-weight setting is supplied. No made-up shipping weight added.

Atlas DNS issue: initial live seed attempts timed out in system SRV resolution before writes. Diagnostics verified public resolvers worked. Added optional process-local MONGODB_DNS_SERVERS in db connection; ignored local .env opts in to 1.1.1.1,8.8.8.8 and records the confirmed development seed DB. No OS or production DNS changed. Existing frontend/backend were already running; duplicate startup attempt was stopped without stopping the user's server.

### Actual live seed results

Database: yasha_storefront (explicitly confirmed development). Existing products upgraded: 24. Products created: 0. Database totals: 24 products, 23 published, 41 variants, 5 featured. Each of 41 SKUs has 20 development sample units at creation. Mustard oil remains one draft with no guessed variants. Public categories: Spices 8, Millets 5, Flours 5, Roasted Namkeen 5.

Second real seed run: 0 products created, 0 products upgraded, 0 variants created and 0 additional publications; totals unchanged. Managed records and stock preserved. No deletes or user/cart/order writes performed by the live seed or guest-only live QA.

### Test evidence

- Full isolated backend suite: 40 passed, 0 failed, including seed CLI production/confirmation guards, original legacy upgrade, dry-run, idempotence, stock preservation, published APIs, categories, two variants, zero stock, draft/deleted product and invalid SKU handling. Authenticated cart/wishlist, changed prices and account isolation covered by existing shopping tests. Final wishlist add/remove targeted suite also passed.
- Frontend: 13 passed, lint zero warnings; production build passed to fresh temporary output. No UI design files changed for this phase.
- Expanded isolated Chrome E2E passed using all recovered source products plus a fixture: browsing, original Garam Masala package selections, two guest cart variants, guest favorites, login merge, A/B isolation, routing, reload and account-backed favorites. No test cleanup targeted live Atlas.
- Original image verification: 24/24 HTTP 200 image responses. Original image content preserved even where source reuses a photo across products.
- Actual live Vite proxy returned 23 products / 41 SKUs / 5 featured. Fresh headless Chrome live QA passed categories, page 2 (11 remaining products), search, original images, real variant selection, two guest cart variants with subtotal 73200 paise (INR 732), wishlist add/remove. No live test accounts/orders created. One first live browser count check failed transiently; a diagnostic rerun returned correct counts and passed. No unsupported cause assigned.
- Final live API outage/retry QA result recorded below. It blocks API requests only inside the fresh QA browser, not the shared backend.

### Files changed in Phase 4.1

Created: server/src/services/developmentSeed.js, server/tests/seed.test.js, server/scripts/verifyStorefront.js.
Modified: server/src/seeds/seedProducts.js, server/src/models/Product.js, server/src/config/db.js, server/.env.example; ignored server/.env (DNS override and confirmed development target only); server/e2e/browser.test.js, server/tests/shopping.test.js; README.md and this file. Existing npm run seed retained. No frontend product data or UI rebuilt.

### Acceptance and manual steps

Storefront now reads actual populated development MongoDB through existing APIs. See root README Phase 4.1 steps 1?8 for exact browsing, package prices, cart/wishlist, guest/auth account switching, error and rerun checks. Development sample stock is not real commercial inventory. Remaining dependency: mustard oil's weight must be explicitly supplied before it is published; all other 23 products are available for exploration. Existing phases' visual/operational limits remain. No commits, pushes, production mutation, order/payment integration or Phase 5 work.

Final Phase 4.1 live QA: backend outage displayed an error and catalog retry recovered after requests were unblocked in the fresh browser. Shared backend was not stopped. Seed also refuses to republish archived/published legacy records or add variants over existing managed SKU records.


## Strict Phase 4.1 audit ? 2026-12-13

Reviewed actual seed source, CLI, DB connection options, schema markers, preservation/resume rules and QA scripts. This audit supersedes any broader prior claims.

### Defects fixed

- Exported seed service now verifies the actual connected database against explicit development confirmation, or against the guarded test-runner database. CLI checks alone were insufficient for direct service calls.
- Dry-run uses autoCreate=false/autoIndex=false and no explicit index creation. New subprocess test confirms a fresh preview namespace has no collections after execution.
- Validates stock options, source products, all non-liquid variant schemas and duplicate source identifiers before product/inventory writes.
- Unfinished records resume only when still draft and matching original identity fields. Archived or edited unfinished records are preserved; managed SKU records are not replaced. Pending featured settings are no longer overwritten during resume.
- Mutating runs acquire a token-owned development_seed_locks record to prevent concurrent seed races; finally releases only that token. A process crash leaves a deliberate lock requiring operator inspection, not unsafe automatic expiry.
- Added lock rejection, invalid direct-service options, archived-resume preservation and dry-run no-collection regression coverage. Clarified interrupted-run recovery in README.
- Expanded live guest browser QA to wishlist-to-cart package selection, quantity increase/decrease and removal. No live account/order creation or inventory mutation was used for these checks.

### Original requirement classification

| Phase 4.1 requirement | Status | Evidence / limit |
|---|---|---|
| Recover original frontend/Git product data | Completed and verified | Original tracked seed dataset at cc2f7da; no frontend hardcoded data restored. |
| Preserve names/descriptions/categories/images/packages/prices | Completed and verified | Live public-source comparison found zero mismatches across all 23 public products and 41 SKU prices; original unweighted liquid retained as draft. |
| Adapt to current Mongo schemas | Completed and verified | Schema prevalidation and isolated original-record upgrade tests. |
| Unique SKUs and valid variants | Completed and verified | Stable IDs, DB unique indexes, schema/seed tests; live 41 records. |
| Configurable development sample stock | Completed and verified | Default 20, bounded option validation, rerun stock-preservation tests. |
| Publish appropriate products | Completed and verified | Live 23 published and 5 featured; no publication of incomplete liquid record. |
| Complete mustard-oil variants | Blocked by an external dependency | Original source has volume but no weight; requires explicitly provided development weight. No guessed weight. |
| Idempotent seed script | Completed and verified | Earlier real rerun changed zero records; current read-only preview proposes zero upgrades/creates; isolated rerun and concurrency-lock tests pass. |
| npm run seed command | Completed and verified | CLI preview and isolated subprocess guard checks; existing script retained. |
| Preserve existing records/no unnecessary deletion | Completed and verified | No deletes in seed; managed stock preserved; archived/edited pending records skipped. |
| No production seed | Completed and verified | Explicit mode/name/connected-target verification; production/unconfirmed CLI tests. Only owner-confirmed development DB was seeded previously; this audit used live read-only preview. |
| Homepage featured products | Completed and verified | Live 5 featured; isolated browser renders seeded catalog. |
| Listing and detail pages | Completed and verified | Live browser plus seeded integration tests. |
| Product images | Completed and verified | 24/24 source URLs returned image content; live browser decoded actual image. Source photo reuse is preserved, not independently verified photography. |
| Category navigation | Completed and verified | Live category route/filter checks. |
| Search/filter/sort/pagination | Completed and verified | Live combined filters/page 2/search plus backend tests. |
| Variant selection/pricing/availability | Completed and verified | Real source-package selection; live two-variant subtotal 73200 paise. |
| Cart add/different variants | Completed and verified | Seeded Chrome and live guest QA. |
| Cart quantity updates/removal | Completed and verified | Live browser increment/decrement/remove checks; unit/DB tests. |
| Cart stock validation/subtotals | Completed and verified | Clamp/zero-stock tests; live subtotal INR 732. |
| Guest cart persistence | Completed and verified | Real Chrome reload assertion. |
| Authenticated cart persistence/login merge/logout isolation | Completed and verified | Actual React A/B account UI checks and DB integration on isolated seeded database, not live customer accounts. |
| Wishlist add/remove | Completed and verified | Live guest browser and authenticated API tests. |
| Guest wishlist persistence | Completed and verified | Isolated browser reload followed by A receiving the original guest favorites. |
| Authenticated wishlist sync/guest merge | Completed and verified | Seeded Chrome A receives guest favorites, B sees none; ownership/union tests. |
| Wishlist-to-cart selection | Completed and verified | Live multi-variant product opens detail; explicit package choice added to cart. |
| Empty database handling | Completed and verified | Isolated seed test before population returns empty catalog. |
| Backend unavailability/error/retry | Completed and verified | Fresh live QA browser blocks only its API requests, observes error, unblocks and successfully retries. Shared service not stopped. |
| Out-of-stock/unpublished/deleted products | Completed and verified | Disposable seed/catalog/shopping tests remove or exclude unavailable records. |
| Changed prices | Completed and verified | Shopping price-snapshot and notice regressions. |
| Invalid variant IDs | Completed and verified | Seed test validation removes invalid SKU and returns notice. |
| Preserve existing phases/UI/Mongo source of truth | Completed and verified | No frontend runtime/UI files changed in this phase/audit; original regression suite passes. Full visual comparison is not claimed. |
| README/progress and actual integration testing | Completed and verified | Documentation updated; commands/results below. |
| Do not begin Phase 5 | Completed and verified | No orders/payments/checkout work, commits or pushes. |

### Actual final results

- Backend unit/integration: **41 passed, 0 failed** on temporary local MongoDB only.
- Frontend: **13 passed, 0 failed**; lint zero warnings/errors; production compilation passed in fresh temporary output.
- Isolated seeded Chrome E2E: **1 passed**, covering original catalog, package selection, guest cart/wishlist, reload, login merge and A/B UI isolation.
- Live Chrome QA: **passed**, 23 public products / 41 variants / 5 featured; category/search/pagination/images; wishlist-to-cart variant selection; cart increment/decrement/removal; INR 732 subtotal; wishlist add/remove; API outage/retry recovery.
- Live source comparison: **0 product/price mismatches**. Images: **24/24** HTTP image responses.
- Hardened live dry-run: **0 product creates, 0 upgrades, 0 variant creates, 0 publications**. Existing totals unchanged: **24 products, 23 published, 41 variants**.
- Syntax/whitespace checks passed. One auxiliary source-comparison attempt encountered an unavailable API response and failed; a bounded-retry read-only run succeeded. This transient is not attributed to an unproven cause or counted as a passing run.

### Exact manual verification

1. Open http://localhost:5173/products with backend running. Expect 23 public products, 12 first-page cards and 11 second-page cards. Source category counts: Spices 8, Millets 5, Flours 5, Roasted Namkeen 5.
2. Open /products/garam-masala directly, refresh, select 100g Glass Jar at INR 204 and 500g Refill at INR 528. Add one each; /cart must show separate SKUs and subtotal INR 732. Increase/decrease/remove and refresh to confirm persistence.
3. Open /category/flours and /search?search=Garam; combine price/availability/sort and page changes. Copy a URL to another tab; confirm same state and browser back/forward behavior.
4. Favorite a product, refresh /wishlist, use Add to Cart for a multi-size product, explicitly choose its package, and remove the favorite. No preselected favorites should appear.
5. In local test accounts, login A with guest cart/favorites, reload, logout, login B, and return to A. B and guest must not see A's private records. Do not create test accounts on a production DB.
6. Run `npm run seed -- --dry-run` from server with the confirmed development settings. Expect existing records preserved. Do not change sample stock to restock existing managed SKUs; reruns deliberately do not overwrite them.
7. Run `npm test` in both packages; frontend `npm run lint -- --deny-warnings` and `npm run build`; backend `npm run test:e2e`. Tests use isolated local MongoDB. `node scripts/verifyStorefront.js` performs the guest-only live check; do not point it at production.
8. For failure testing use disposable records/DB: empty catalog, stock 0, draft/archive/delete, price change and invalid variant. Block API requests in DevTools to test error/retry without stopping a shared backend.

### Acceptance decision

Phase 4.1 functional acceptance passes for the published development catalog; no critical missing/failing check was found after fixes. Mustard oil remains blocked on missing weight, intentionally not fabricated or published. A crashed seed lock needs verified operator cleanup; this is documented and safe by design. External image hosting/DNS availability and prior-phase responsive visual limits remain operational dependencies. Audit did not reseed or mutate the live development catalog, alter production, create live users/orders, commit/push or begin Phase 5.

## Phase 5 - Checkout foundation

Implemented guest and authenticated quotes, saved address CRUD and default shipping selection, delivery coverage, and final review. The backend calculates INR paise totals from current catalog data and database settings. It rejects invalid addresses, unavailable quantities, price injection, expired quotes and changed prices. Order placement remains gated.

Development settings were initialized in the confirmed yasha_storefront database. India and INR, sample PINs 110001 / 400001 / 560001 / 700001, INR 49 shipping, free from INR 499, 3-7 business days, no minimum, tax-inclusive prices without a GST breakdown, and COD selection. The sample profile is unapproved for production. The chosen quote TTL is 15 minutes and the sample discount is zero.

New files include CheckoutPage.jsx, checkoutValidators.js, checkoutPricing.js, addressRoutes.js, checkoutRoutes.js, the AddressBook, StoreSettings and CheckoutQuote models, development settings fixture and seed script, verification script, checkout integration tests and CHECKOUT_API.md. Updated App, CartPage, the API client, server route registration and legacy order creation, auth and browser regressions, package scripts and README. No new dependencies or environment variables. New collections use unique address-owner and settings-environment indexes, plus unique quote IDs and a quote expiry index. No historical data migration.

Verified 43 backend tests, 14 frontend tests, the seeded Chrome regression, lint and production compilation. Live guest browser verified INR 253 for one INR 204 item, INR 612 with free shipping for three, quote ownership, tampering rejection, error recovery, preserved form input and layout bounds at 390, 768 and 1440 pixels. Live metadata confirmed zero orders, no production settings and the quote TTL index. Exact manual checks and API contracts are in CHECKOUT_API.md.

Phase 5 acceptance passed in development. Production requires separately approved settings and index provisioning. Phase 6 was not started.

## Phase 5 checkout audit

Reviewed checkout UI and cart entry point, settings, address and quote models, route ownership, pricing, expiry, and order gating. Added no-store headers for private responses, rejected quote lookups across environments, checked expiry again after recalculation, and required explicit product and shipping rates for exclusive tax settings. Added regression assertions for no-store and cross-environment quote access.

| Original requirement | Status | Evidence |
|---|---|---|
| Contact and shipping form | Completed and verified | Browser checkout submits real form data and displays final review. |
| Saved shipping selection | Completed and verified | Browser saves, selects and edits a saved address. |
| Billing address | Completed and verified | API covers separate billing and rejects missing billing fields. |
| Delivery and payment selection | Completed and verified | Browser uses configured Standard and COD. API validates allowed selections. |
| Order summary and final review | Completed and verified | Browser checks quoted total and revalidates. |
| Address fields, CRUD and default | Completed and verified | API validates fields, ownership, edits, default changes and deletion. |
| PIN or region serviceability | Completed and verified | Seeded PIN and unserviceable PIN tested. Prefix support was reviewed in code. |
| Shipping, free threshold and estimates | Completed and verified | Tests cover below and exactly at the threshold. Estimates come from the configured range. |
| Server pricing, discounts, tax and totals | Completed and verified | API checks price injection, exclusive and inclusive tax, and discount rounding. |
| Stock and quantity validation | Completed and verified | Unavailable SKU and excessive quantity requests rejected. |
| Quote expiry and changed prices/settings | Completed and verified | API rejects expired and stale quotes. |
| Guest and authenticated checkout | Completed and verified | Guest cookie and account ownership tested. Authenticated browser review tested. |
| Form validation, feedback, retries, repeated submission and input retention | Completed and verified | Browser tests double-submit and correction after PIN failure. Phase 5 live QA verified network failure and retry. |
| Responsive checkout | Implemented but not verified in full | Earlier viewport overflow checks passed at 390, 768 and 1440 pixels. This audit did not perform a visual comparison. |
| Database-backed development rules and admin control | Completed and verified | Seed safeguards, role checks and revision conflict tests passed. Phase 7 dashboard remains a separate phase. |
| Prevent use of unapproved development rules in production | Completed and verified | Production settings and quote environment guards tested. |
| Defer order placement | Completed and verified | Legacy order POST returns 503 and checkout tests create zero orders. |

Manual steps are listed in CHECKOUT_API.md. Use a disposable development database when modifying prices, stock, settings or expiry. Google sign-in remains blocked for end-to-end verification until the configured OAuth client authorizes the localhost origin. This is separate from quote acceptance. Production settings and index provisioning remain deployment work. No Phase 6 work or live database writes were made during this audit.

Audit manual spot checks

1. Start both apps with the configured development rules. Add one 100g Garam Masala to the cart and open /checkout.
2. Enter sample contact details and an Indian address with PIN 110001. Select Standard delivery and COD. Generate a quote and verify INR 204 subtotal, INR 49 shipping and INR 253 total. Validate final review.
3. Change the PIN to 999999 and submit. Confirm delivery is rejected and the address line retains its value. Restore 110001 and retry.
4. Sign into a test account. Save two addresses, switch the default, select and edit one, then delete it. Confirm the remaining address becomes the default.
5. On isolated test data, change a quoted SKU price or expire its quote. Validate the old quote and check for rejection before generating a replacement. See CHECKOUT_API.md for the API payloads and remaining cases.
Audit results: 43 backend tests, 14 frontend tests and 1 Chrome end-to-end test passed. Frontend lint, production compilation, changed server file syntax and git diff --check passed. Phase 5 development functional acceptance passes.

## Stabilization review through Phase 5 - 2026-12-13

| Priority | Finding | Resolution |
|---|---|---|
| P0 | An API mutation waiting on authorization could be retried under a different account after a session change. | Client checks the session version and bearer subject before retrying. Added a cross-account mutation regression. |
| P1 | A failed sign-out could leave the customer signed in without a visible explanation. | Account dialog handles failures and suppresses repeat submissions during sign-out. |
| P1 | The header could push checkout outside the tablet viewport when the icon font failed to load. | Bound the icon slots and adjusted mobile header spacing and the redundant Shop shortcut. |
| P2 | Catalog and detail shared request state, so a cancelled product request could leave unrelated pages showing loading or errors. | Split route-scoped detail state from shared catalog status and ignore obsolete responses. |
| P2 | Some catalog and shopping labels contained corrupted punctuation. | Corrected the affected loading and price filter labels. |
| P2 | Checkout controls could grow to their option text width. | Bound control widths and let review text wrap. |

Reviewed catalog and publication, cart and wishlist persistence and isolation, authentication, address management, checkout settings and server pricing, order gating, and API failure states. Database tests and Chrome use isolated MongoDB. Read-only live checks returned ready, 23 published products, and a development delivery method through the Vite proxy.

Changed runtime files include App.jsx, AccountAuthModal.jsx, CatalogPage.jsx, CheckoutPage.jsx, AuthContext.jsx and services/client.js. Regression coverage is in storefront-react/tests/client.test.js and server/e2e/browser.test.js. ISSUE_BACKLOG.md tracks deferred P2 and P3 improvements. Google OAuth still requires the localhost origin in Google Cloud before live sign-in can be verified. Production checkout still requires approved production settings and deployment indexes.

Final verification passed with 43 backend tests, 15 frontend tests, and one seeded Chrome end-to-end run. The Chrome flow covered catalog routing and reload, guest and account cart/wishlist behavior, address save/edit, checkout validation and retry after an invalid PIN, and no horizontal overflow on checkout at 390, 768 and 1440 CSS pixels. The initial tablet and phone failures informed the header fixes. Lint, production build and git diff --check passed after the final layout changes. Added a shared Material Symbols width rule in storefront-react/src/index.css. Development is stable enough for the next implementation phase, pending user direction. A wider visual/accessibility pass remains in the backlog.

## Phase 6 | Secure order placement and Cash on Delivery

Completed and verified on an isolated MongoDB 8 replica set. A server-authoritative quote is recalculated inside the placement transaction. The transaction writes one order per quote, deducts only unreserved stock, and clears a matching authenticated cart revision. Guest cart contents clear after the server confirms placement. A transport failure can be retried with the same quote and key.

New order records capture immutable catalog, price, tax, shipping and address snapshots in integer paise. Historical records retain their major-unit compatibility fields. Order, fulfillment and payment state are tracked separately with history. COD stays pending through delivery until an administrator verifies collection. Cancellation is available before shipment and restores stock in the same transaction exactly once. Account orders remain owner-scoped. Guest access uses a 30-day HttpOnly cookie scoped to one order.

The existing store-settings document now supports COD enablement and final-total limits. Explicit approved rules are required in production. The existing order email service sends the amount due on delivery after commit. Mail errors leave the order viewable. A process exit during email delivery can leave the delivery status pending. Provider recovery and real inbox delivery were outside local verification.

- Backend suite passed 50 tests. The focused order suite passed 7 reported tests, including concurrent last-unit sales, repeated placement attempts, ownership, changed prices, invalid quantities/SKUs, stock restoration, COD limits and post-commit email outcomes.
- Chrome E2E passed with real catalog, account and guest checkout. It verified confirmation across refresh, private account access, duplicate-click protection, exact stock changes, cart clearing and recovery after a committed guest placement response was lost. Checkout layouts were checked at 390, 768 and 1440 pixels.
- Frontend suite passed 15 tests. Lint with warnings denied, backend syntax checks, frontend production build and Git diff whitespace check passed.
- All order, settings and stock mutations were confined to test-runner databases. Resend requests were intercepted in tests. No shared database orders, live emails or production deployment were executed.
- See [ORDER_API.md](ORDER_API.md) for replica-set setup, production index provisioning, endpoints, inventory invariants and manual acceptance steps.

Phase 6 files

- Backend: `server/src/app.js`, `controllers/orderController.js`, `models/Order.js`, `models/StoreSettings.js`, `routes/checkoutRoutes.js`, `routes/orderRoutes.js`, `seeds/checkoutDevelopmentRules.js`, `services/checkoutPricing.js`, `services/emailService.js`, `services/orderPlacement.js`, `services/shopping.js` and `validators/checkoutValidators.js` under `server/src`.
- Storefront: `storefront-react/src/App.jsx`, `components/AccountAuthModal.jsx`, `components/CheckoutPage.jsx`, `components/OrderConfirmationPage.jsx` and `context/useShopping.js` under `storefront-react/src`.
- Verification and guidance: `server/tests/orders.test.js`, `server/tests/checkout.test.js`, `server/e2e/browser.test.js`, `.github/workflows/ci.yml`, `server/.env.example`, `README.md`, `server/README.md`, `CHECKOUT_API.md`, `ORDER_API.md` and `DEVELOPMENT_PROGRESS.md`.

## Phase 6 quality audit

The audit traced checkout and confirmation through the React client, the authenticated and guest Express routes, and the MongoDB transaction. It also checked the legacy order reader, order ownership, response allowlist, provider failure handling, cancellation and collection transitions, and production index requirements.

Fixed during review

- Two quotes for one account cart could both create orders. A supplied cart revision now has to match the validated basket inside the placement transaction. The winning placement consumes that revision. Guest checkout uses its cart version as the idempotency key and preserves a later basket even when its lines match a previous purchase.
- Alternate keys could replay a quote without a durable association. A replay now requires the original key, and index verification checks that legacy and new documents are covered as intended.
- Nested snapshot writes could bypass the immutable parent field through Mongoose query updates. Order persistence now blocks those edits. A restoration failure rolls back every stock change, and administrators can still cancel eligible legacy orders without applying inventory movements.
- Confirmation mail could stay pending after an interrupted process. Placement replay and the administrator retry route now use an expiring claim and the same provider idempotency key. Retry closes after 23 hours. The confirmation screen clears stale data after an access denial and ignores an older read when cancellation starts.

| Original requirement | Status |
| --- | --- |
| 1. Secure order creation | Completed and verified |
| 2. Server-side total recalculation | Completed and verified |
| 3. Atomic inventory and last-unit concurrency | Completed and verified |
| 4. Idempotency and restart-safe placement retry | Completed and verified |
| 5. Unique customer-facing references | Completed and verified |
| 6. Immutable order snapshots | Completed and verified |
| 7. Separate order, fulfillment and payment statuses | Completed and verified |
| 8. Controlled transitions and history | Completed and verified |
| 9. Configurable COD availability and limits | Completed and verified |
| 10. Authenticated order association and isolation | Completed and verified |
| 11. Scoped, expiring guest order access | Completed and verified |
| 12. Order confirmation page | Completed and verified |
| 13. Confirmation email | Blocked by an external dependency for live inbox verification. Provider contract, error handling and retry were verified with intercepted transport. |
| 14. Cart clearing after confirmed placement | Completed and verified |
| 15. Eligible cancellation and stock restoration | Completed and verified |

The audit changed the order model, placement service, order controller and routes, checkout and confirmation pages, guest shopping state and hook, backend order tests, storefront shopping tests, Chrome end-to-end test, and order documentation. No new environment variables or production data migrations were added. See [ORDER_API.md](ORDER_API.md) for exact development, placement, access, cancellation, and mail retry steps.

Audit verification passed on the isolated localhost replica set. The backend suite passed 53 tests, including the nine stability tests also run separately. The focused COD suite passed 10 reported tests. Frontend tests passed 16. Chrome E2E passed after the final changes, including viewport checks at 390, 768 and 1440 pixels, account and guest confirmation refresh, and recovery after losing a successful placement response. Frontend lint, production build, backend syntax checks and Git diff whitespace checks passed.

Local placement, inventory, guest and account access, and cancellation acceptance passed. Full acceptance remains pending an authorized live Resend inbox check. The audit used no shared database, production deployment or live email. Phase 7 was not started.

## Stabilization after Phase 6

| Priority | Finding | Resolution |
| --- | --- | --- |
| P0 | No critical security, stock or order integrity defects found in the reviewed paths. | The isolated transaction and authorization regression suite exercises last-unit races, duplicate submission, access isolation, cart clearing and cancellation. |
| P1 | Favourites page and related product hearts used the currently viewed product ID. | Each card now submits its own ID. Related cards also display their actual saved state. |
| P1 | A wishlist failure prevented the application from applying a valid cart response. | Cart and favourites now initialize independently. A failed resource keeps a retry state while the healthy resource remains usable. |
| P1 | Delayed shopping responses could overwrite a newer guest cart or favourites from another tab. | Guest writes check the captured revisions, preserve changes to the other resource, and serialize across tabs when browser locking is available. Cart changes rotate guest import identity. |
| P1 | Switching categories from a category URL substituted a URL slug for the catalog category and discarded active filters. | The category selector uses canonical names and preserves search, price, availability and sort while resetting the page. |
| P2 | Cart loading and failures looked empty. Checkout operation errors pointed to the settings reload. Product detail could default to an unavailable package. | Separately handle loading, unavailable and empty states, attach retry to the affected resource, and prefer an in-stock default variant if one exists. |
| P2 | Authenticated shopping and auth responses lacked explicit cache protection. | Added no-store headers to authentication and private shopping routes. |
| P2/P3 | Catalog request scaling, cross-browser and accessibility coverage, source photos, loading transitions and presentation polish. | Deferred in [ISSUE_BACKLOG.md](ISSUE_BACKLOG.md). |

Modified files

- Backend routes: `server/src/routes/authRoutes.js`, `server/src/routes/cartRoutes.js`, `server/src/routes/wishlistRoutes.js`.
- Storefront: `storefront-react/src/App.jsx`, `src/components/CartPage.jsx`, `src/components/CatalogPage.jsx`, `src/components/CheckoutPage.jsx`, `src/components/ProductDetailPage.jsx`, `src/context/useShopping.js` and `src/services/shoppingState.js` under the storefront package.
- Verification: `server/tests/shopping.test.js`, `server/e2e/browser.test.js`, `storefront-react/tests/shopping.test.js`.
- Tracking: `ISSUE_BACKLOG.md` and `DEVELOPMENT_PROGRESS.md`.

All writes during verification used disposable local MongoDB databases. No new dependencies, database migrations or environment variables were needed.

Verification results

- Backend unit and integration suite passed 53 tests on the isolated local replica set. Backend syntax checks passed.
- Frontend passed 17 tests, lint with warnings denied and the Vite production build.
- Chrome E2E passed after the final changes. It covered category changes with retained filters, guest and account shopping, wishlist outage and retry, card-specific favourites, account isolation, address validation, COD placement and recovery after a lost response. Checkout and order confirmation fit the 390, 768 and 1440 pixel viewports.
- Git whitespace validation passed. An earlier browser run exposed a test selector that matched a cart row during navigation. The browser regression now waits for the intended wishlist card.

The verified workflows are stable enough for the next development phase. Live Google sign-in and Resend inbox delivery still require configured external integrations and were excluded from the isolated run. These are deployment verification items. Phase 7 was not started.

## Phase 6 CI browser regression stabilization

Reviewed GitHub Actions run 49143568938 for commit `8da548e7ca51b75e4ee8c871ed3bc4c0bff0c9ae`. Ubuntu initialized its replica set and passed all 53 backend tests. The browser step sent `Runtime.evaluate` immediately after acknowledging `Page.reload`. A reload acknowledgement does not establish that the replacement document or its execution context is ready. The old DevTools wrapper returned raw responses, including protocol errors without a `result` payload. The wishlist assertion dereferenced that missing payload and concealed the original error. The CI log does not retain that protocol error's exact text.

- Added `server/e2e/cdp.js` to wait for the expected URL, a new top-frame loader, its DOM-ready event, the replacement default execution context, and a React mount. Browser evaluations are bound to that execution context. Only read-only readiness probes may retry a transient context error. Test actions fail immediately on protocol or JavaScript errors and retain the operation name and diagnostic details.
- Updated `server/e2e/browser.test.js` to use those checks for initial navigation and every reload. Startup verifies Vite's backend proxy and uses Chrome's assigned DevTools port. Variant selection and viewport checks wait for their relevant browser state. The wishlist test still blocks the real endpoint and requires a visible SKU and an enabled checkout button before retrying wishlist loading.
- Updated `.github/workflows/ci.yml` to report the Chrome version, explicitly locate the Linux Chrome executable, and syntax-check E2E files along with backend code. Database isolation and all existing browser assertions are preserved.

Verified on Windows with Node 22.15.0, Chrome 157.0.8103.51 and a disposable MongoDB 8 replica set. The complete backend suite passed 53 tests and syntax checks. The frontend passed 17 tests, lint with warnings denied, and the production build. The final Chrome regression passed three consecutive runs. A separate Chrome probe held the replacement response to confirm readiness stayed pending, then verified that a missing context produced a labeled protocol error and a thrown script produced a labeled JavaScript error.

The isolated runs reproduced no cart or wishlist application defect. Application code and the development database were untouched. The updated workflow still needs verification on GitHub's Ubuntu runner when these changes are published. No commit, push or Phase 7 work was performed.

## Public catalog import audit

The importer now rejects fields outside the source catalog schema and refuses a snapshot that omits a published imported product or an active imported variant. A source-reported outage or backorder disables ordering for the affected SKU without overwriting local stock or reservations. The extractor reports a mismatched existing image and uses a unique temporary manifest file so simultaneous extractions do not write the same temporary path.

Manual verification

1. Run `npm run catalog:import -- yasha-catalog.json` from `server`. Expect 50 products, 77 variants, 42 images and 27 products without photos. This validates the snapshot and image checksums without a database connection.
2. Open `http://localhost:5173/products`. Filter or search by category. Open `/products/garam-masala` and check the 50 g and 100 g prices of INR 85 and INR 170. Open `/products/quinoa-chikki-150g` and check the text-only photo state.
3. On a disposable replica set, apply the import twice. Expect zero new products and variants on the second run. Record test inventory for an imported SKU, reapply the import, and confirm the original stock remains and cart validation returns its catalog price. Use missing-product and unexpected-field fixtures to confirm the importer fails before mutation.
4. Click a product heart, reopen the wishlist, and verify the product link opens its own record. Confirm live imported items with zero local quantity cannot be purchased.

The target site exposes its public WooCommerce Store API. The extractor uses product-page HTML for missing gallery discovery. The importer has no API-wide HTML crawler. The live Store API made that fallback unnecessary for this source. Structured nutrition and ingredient fields remain incomplete when the source only supplies prose. No new development database writes or next-phase work were performed in this audit.

Verification passed for 53 backend tests, 17 frontend tests, frontend lint, the production build and the isolated Chrome end-to-end regression. A fresh extraction matched the checked-in catalog snapshot and the development API matched all 50 products and 77 variant prices and weights. All 42 image files decoded. The isolated import checks verified repeatability, retained local quantity, INR 85 cart pricing for Garam Masala 50 g, and rejection of unexpected fields and omitted active records. Twenty-seven products lack a public source photo. Live ordering of imported SKUs requires confirmed local stock.
