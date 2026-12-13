# Phase 4 cart and wishlist

Cart line identity is productId + variantId; the SKU is resolved from the database. Canonical prices/subtotals are integer INR paise; browser price is a display-only rupee adapter. Product publication, SKU ownership, SKU availability and onHand-reserved stock are validated on every cart response/write. Invalid quantities are rejected; unavailable lines are removed with notices and oversized quantities are reduced with notices. This does not reserve stock or create an order.

## API

- POST /api/cart/validate {items:[{productId,variantId,qty}]}: guest-safe validation, server prices, itemCount/subtotalPaise/notices.
- GET /api/cart: authenticated user's revalidated server cart, revision and price-change notices.
- PUT /api/cart {items,revision}: authenticated replacement; empty array clears; revision mismatch returns 409 without overwriting another device.
- POST /api/cart/merge {items,mergeId}: merges quantities by identity, clamps stock and records a UUID receipt so retries cannot double-add. Internal user identity comes only from the bearer token. Receipts are retained for retry safety; high-volume lifecycle cleanup will require a separately specified retention policy.
- POST /api/wishlist/validate {productIds}: filters guest IDs to published catalog products.
- GET /api/wishlist/:userId: authenticated ownership required; removes unpublished/missing products from returned view.
- PUT /api/wishlist/:userId {productIds,merge:true}: atomic union on login, duplicates removed. Without merge replaces the list.
- POST /api/wishlist/:userId/toggle {productId,action:"add"|"remove"}: idempotent per-entry mutation; optional action preserves legacy toggle behavior. Authenticated ownership enforced.

Cart accepts up to 100 requested lines, quantities 1?10000, further limited by stock. Guest wishlist inputs are capped at 200. Do not submit client price/permission/status fields. Errors use the existing API conventions. Cart documents have one unique user index, revision, compact product/variant/quantity records, server-generated lastKnownPricePaise and merge receipts. Existing orders/products/customer schemas are unchanged.

## Browser architecture and isolation

useShopping owns shared drawer/page/wishlist state. Guest storage is yasha_guest_shopping_v1 and contains only guest data. Private account state is never written there. Login merges the cart with a retry-safe receipt, then removes only committed guest cart state before merging pending favorites. A failed wishlist request retains favorites and retries without adding the committed cart again. Initialization writes and results are guarded by account and retry generation. Account identity changes abort prior requests and immediately hide prior-account state. Operations are serialized per mounted session; server cart revisions reject other-device conflicts. Reload shopping on conflict rather than silently replacing another device's cart.

Legacy yasha_cart/yasha_wishlist keys were historically shared across accounts, so they are removed rather than imported into a potentially different account. Guest state is preserved on network failure; errors expose Retry. Storage-unavailable browsers can use in-memory guest state and merge it on login, but cannot survive a refresh. Corrupt entries are sanitized before validation.

Guest and account cart values are revalidated at session initialization, on edits and with the explicit Check prices and availability action. Price snapshots identify changed prices; removed/reduced lines produce notices. Stocks are not reserved, so later changes may require another revalidation. Wishlist items with multiple variants open product details for explicit package selection. Missing/unpublished favorites disappear from the view. No preselected favorites are introduced.

## Manual acceptance

1. Start backend/MongoDB and frontend per README; publish a product with two SKU sizes and known stock using CATALOG_API.md.
2. As guest add each size through product detail; confirm separate lines. Add same size twice and confirm quantity merge. Open drawer and /cart; item count and paise-derived subtotals must match.
3. Increase to availableStock; revalidate excessive requested quantity and confirm reduction notice. Decrease/remove/clear and check counts/subtotals. Refresh with lines present and confirm guest persistence.
4. Favorite a product, refresh and inspect wishlist. Multi-size wishlist Add must open product detail for selection.
5. Register/login customer A. Verify guest lines/favorites merge once; refresh/retry must not double quantity. Add an account-only item, logout, and confirm guest view does not show it. Login customer B and verify empty private state; return to A and verify A's saved state.
6. With /cart open, change price/stock through protected management APIs. Check prices and availability or reload; confirm updated totals and notices. Archive a product; it must be removed from revalidated cart and wishlist view.
7. Open two A sessions; update cart in one, then try writing the older revision in the other. Confirm 409/reload guidance, not silent overwrite.
8. Stop backend; try cart/wishlist operations and confirm visible error/retry, no false transaction success. Restart and retry. Verify guest data has not been discarded on failure.
9. Run npm test in server and storefront-react, lint and build, and server npm run test:e2e with Chrome/local MongoDB. Browser test exercises real guest add-to-cart/storage/refresh alongside prior routing/auth checks; full two-account React UI login checks remain manual.

No payments or order creation is performed. Cart totals exclude shipping/taxes; the old simulated free-shipping promotion has been removed from the drawer.

Audit hardening: retry generations abort stale work, quantity overflow rejects rather than silently dropping a line, concurrent wishlist initialization tolerates duplicate creation races, and empty guest cart login uses a read without adding merge receipts.
