# Phase 5 checkout foundation

Checkout produces server-owned, expiring quotes. It does not create an order, reserve inventory, charge a payment, or guarantee future stock. POST /api/orders is deliberately gated with 503 until the order-placement phase; existing historical order reads and admin status operations are preserved. The unsafe browser-price order handler was removed. Historical Order money fields are unchanged; all NEW quote monetary fields use integer INR paise.

## Database-backed store settings

`StoreSettings` has a unique environment key (development/production), rules, revision, source and approvedForProduction. Runtime controllers read MongoDB; neither frontend nor pricing controller contains the sample shipping/tax/PIN values. The development example exists only as provisioning data in `server/src/seeds/checkoutDevelopmentRules.js`.

Approved development rules initialized in the previously confirmed development DB yasha_storefront:

- Country IN, currency INR.
- Sample exact PINs: 110001, 400001, 560001, 700001. Configurable prefix regions also supported.
- Standard shipping 4900 paise (INR 49), free at discounted merchandise subtotal >= 49900 paise (INR 499).
- Estimate 3?7 business days, minimum order subtotal 0.
- Selling prices treated as tax-inclusive, no invented GST rate or breakdown. Tax components are null when unknown; additionalTaxPaise is zero, not a claim of tax exemption.
- COD is enabled for development. Placement is handled separately from quote generation. See [ORDER_API.md](ORDER_API.md).
- Discount 0 basis points and quote TTL 900 seconds. Both are configurable in the DB.

`npm run seed:checkout` requires NODE_ENV=development and SEED_DEVELOPMENT_DB matching the actual connected database. It inserts the development profile only if absent and preserves operator edits. Production is refused by this script. It does not seed products or change stock. Existing environment/Atlas DNS configuration from Phase 4.1 is reused; no new secret or shipping/tax environment variables are needed.

Production NEVER falls back to the development profile. A production profile must exist separately, be explicitly approved, not have development-example provenance, and have an explicit tax treatment/rate where required. The admin settings update API always resets approval to false; it cannot approve production rules. A reviewed production setup/approval process remains outside this development phase.

Admin APIs (existing authenticateUser + admin role required):

- GET /api/store-settings: current environment profile, or null if absent.
- PUT /api/store-settings {revision,rules}: full validated rules replacement; stale revision 409; modification clears production approval. These endpoints are ready for the Phase 7 dashboard; no dashboard is built now.

Rules include currency/country, serviceablePins, serviceablePinPrefixes, minimumOrderPaise, methods [{id,label,shippingPaise,freeShippingAbovePaise,minBusinessDays,maxBusinessDays,enabled}], paymentMethods, tax {mode,rateBps,shippingRateBps}, discountBps and quoteTtlSeconds. Empty payment methods or no enabled delivery methods disables checkout clearly. Country/currency support is currently India/INR only. Estimates are stated business-day ranges, not calculated calendar arrival dates or holiday/cutoff promises.

## Address book

A separate AddressBook document per user stores up to 20 embedded addresses and one defaultShippingId. Default must reference that book; deletion of the default chooses a remaining address, or null if none. Optimistic writes return 409 on races. All access is scoped to req.user; foreign IDs return 404 without disclosing address details. GET of an empty book is read-only.

- GET /api/addresses
- POST /api/addresses {fullName,phone,addressLine1,addressLine2,city,state,pinCode,country,isDefault?}
- PUT /api/addresses/:id: full address plus optional isDefault
- PATCH /api/addresses/:id/default
- DELETE /api/addresses/:id

Country IN, six-digit nonzero-leading Indian PIN, phone 10?15 digits optionally prefixed +. Name/lines/city/state are required bounded strings. PIN coverage is checked for checkout shipping, not for saving a structurally valid address. Address schemas/API validation reject arbitrary owner/default-ID fields. Quote snapshots stay immutable if the saved address is later edited or deleted.

## Quote and delivery APIs

All checkout endpoints are rate limited. They support guests or authenticated users; a supplied invalid bearer token returns 401 and never silently downgrades to guest.

- GET /api/checkout/options: configured environment, delivery methods, country/currency, permitted payment selections and TTL. Missing/disabled/unapproved configuration returns 503.
- POST /api/checkout/serviceability {pinCode,country}: serviceability plus available delivery methods.
- POST /api/checkout/quotes: generates a database-backed quote.
- GET /api/checkout/quotes/:quoteId: owner/session-only quote access.
- POST /api/checkout/quotes/:quoteId/validate: recomputes the quote from current DB prices, stock and settings; verifies expiry and fingerprint.

Quote request:

```json
{
  "contact": {"name":"Development QA","email":"qa@example.com","phone":"9999911111"},
  "shippingAddress": {"fullName":"Development QA","phone":"9999911111","addressLine1":"10 Test Road","addressLine2":"","city":"New Delhi","state":"Delhi","pinCode":"110001","country":"IN"},
  "billingSame": true,
  "deliveryMethod": "standard",
  "paymentMethod": "cod",
  "items": [{"variantId":"seed-garam-masala-v1","qty":1}]
}
```

When billingSame=false, a complete billingAddress is required. No product IDs/prices/subtotals/taxes/payment statuses supplied by the client are trusted; extra fields are rejected. Up to 100 lines; integer quantities 1?10000; duplicates combined only within that limit. Current SKU/product mapping, publication, availability and stock come from MongoDB. Checkout strictly rejects insufficient stock instead of silently reducing the order request.

Response `data` includes quoteId, items with canonical SKU/price fields, totals {subtotalPaise,discountPaise,shippingPaise,productTaxPaise,shippingTaxPaise,additionalTaxPaise,totalPaise,taxIncluded}, delivery range, contact/address snapshots, payment selection, taxMessage, environment and expiresAt. Merchandise discounts are separate configured basis-point reductions; the MRP/selling-price difference is not deducted twice. Exclusive taxes are added; inclusive taxes (when a rate is explicitly configured) are extracted informationally and never added again. Arithmetic uses bounded integer paise and BigInt rounding.

Authenticated quotes require the same user. Guest quotes require the same high-entropy HttpOnly session cookie scoped to /api/checkout; only its SHA-256 hash is stored. Guest tokens are not returned to JS, URLs or localStorage. Guest quotes cannot be used while authenticated; regenerate after login. Quote input/contact/address snapshots live in MongoDB only until TTL cleanup (asynchronous); expiry is checked synchronously regardless of TTL lag. No contact/address draft is stored in browser persistence. HTTPS/SameSite deployment settings reuse existing cookie configuration.

Errors: validation 400 with field messages; ownership 404; stock/price/settings change 409; unserviceable PIN/method/minimum order 422; missing rules 503; expired quote 410 (or 404 once TTL purges it). Generate a new quote after a change/expiry. Quote validation is a point-in-time check. The placement transaction validates the quote again before deducting stock.

## Frontend and testing

/checkout is linked from the cart page. Contact, shipping, optional billing, saved-address CRUD/default selection, delivery and payment selection, server order summary and final quote review are responsive. Busy guards prevent repeated submits; failed requests preserve inputs. Cart changes invalidate the local quote, and obsolete requests are aborted on account changes. Quotes are revalidated by the final-review action; expired/changed quotes require regeneration. Place COD order submits through the transactional Phase 6 order endpoint after final review.

New collections: addressbooks (unique user), storesettings (unique environment), checkoutquotes (unique quoteId and expiresAt TTL 0). Production index provisioning must be reviewed separately; no existing customer/order schema migration was performed.

Manual acceptance:

1. From server run npm run seed:checkout in the confirmed development environment, then start backend/frontend per README. Add 100g Garam Masala to cart and open /checkout.
2. Fill contact/shipping fields with test data and PIN 110001. Leave billingSame checked, choose Standard and COD. Generate quote: INR 204 subtotal + INR 49 shipping = INR 253, no duplicate taxes. Three units should quote INR 612 with free shipping.
3. Test exactly INR 499 eligibility using a disposable fixture, plus an unsupported PIN (e.g. 999999), invalid PIN, invalid quantity/variant and extra client price. Invalid cases must reject rather than produce an order.
4. Sign in to a local test account; save/edit/default/delete addresses and select a saved address. Try another account's address ID: 404. Test separate billing address and verify both snapshots in final review.
5. Validate final review. Expire a quote or change SKU price/stock/settings only in an isolated test database; validation must reject stale/expired/unavailable quotes. Requote and review the new total.
6. Block POST /api/checkout/quotes in DevTools or a QA browser. Submit, verify error and preserved fields, unblock, retry. Double-click submit: one in-flight quote request, no duplicate order. Changing cart/account must not display another session's quote.
7. Check 390px, 768px and 1440px widths. Test country selection from backend settings, forms, review, errors and keyboard navigation.
8. Run backend npm test/npm run test:e2e, frontend npm test/lint/build. `node scripts/verifyCheckout.js` checks the live development storefront with a fresh guest profile and fictitious QA contact data, creating only short-lived quotes. Never point it at production. Address/price-change mutation tests run only on disposable DBs.
