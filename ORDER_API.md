# Phase 6 order placement

## Database setup

Use a MongoDB 8 replica set. A single-member replica set is sufficient for local development and test. Use a production replica set with redundancy or a transaction-capable Atlas deployment. Keep the `orders` collection unsharded so its independent unique indexes enforce both placement constraints. A standalone server can serve catalog pages but placement returns 503 and makes no order or stock changes. [MongoDB transaction requirements](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)

For a disposable Windows database, in a terminal with `mongod` on PATH:

```powershell
$phase6Path = Join-Path $env:TEMP ('yasha-dev-rs-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $phase6Path
mongod --dbpath $phase6Path --port 27019 --bind_ip localhost --replSet rs0
```

From another terminal, initialize the set once using `mongosh`. Wait for `db.hello().isWritablePrimary` to return true.

```powershell
mongosh 'mongodb://localhost:27019/?directConnection=true' --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'localhost:27019'}]})"
mongosh 'mongodb://localhost:27019/?directConnection=true' --eval 'db.hello().isWritablePrimary'
```

Set `MONGODB_URI=mongodb://localhost:27019` and `MONGODB_DB_NAME=yasha_development` in `server/.env` for the application. To prepare the catalog and checkout rules, set `SEED_DEVELOPMENT_DB=yasha_development` and run `npm run seed` and `npm run seed:checkout` from `server`. Tests use `TEST_MONGODB_URI=mongodb://localhost:27019` and choose a unique database name. CI initializes its own replica set.

### Production deployment

Provision the schema indexes before opening traffic. With automatic indexes disabled, verify these indexes on the configured database in a reviewed deployment step:

```javascript
db.orders.createIndex({orderNumber:1},{unique:true})
db.orders.createIndex({quoteId:1},{unique:true,sparse:true})
db.orders.createIndex({placementScope:1,idempotencyKey:1},{
  unique:true,
  partialFilterExpression:{placementScope:{$type:"string"},idempotencyKey:{$type:"string"}}
})
```

Keep the existing cart, variant, product, settings and checkout quote indexes. Legacy orders coexist with new orders because they omit placement identifiers. New orders retain compatibility rupee fields in `pricing` and `items`. Use `snapshot` and its integer paise fields for new integrations. Legacy order reads remain supported. An administrator can cancel an eligible historical order. That transition does not alter inventory because historical orders lack a stock movement snapshot.

Production requires independently approved shipping, tax and COD rules. Submit `rules.cod` through the existing settings API with fields `enabled`, `minTotalPaise` and `maxTotalPaise` (null means unlimited). Both COD in `rules.paymentMethods` and `rules.cod.enabled=true` are required. Limits apply to the final amount including shipping and any added tax. Older development settings with COD already selected default to enabled with no extra limits. Production requires explicit COD configuration and checkout approval. The existing `CLIENT_URL`, `RESEND_API_KEY` and `RESEND_FROM_EMAIL` configure real confirmation mail and its order link. No new environment variables are required.

## HTTP endpoints

| Method and path | Access and behavior |
| --- | --- |
| `POST /api/checkout/orders` | Quote owner or original guest checkout session. Requires a UUID `Idempotency-Key` header and JSON `{quoteId, cartRevision?}`. Returns 201 for creation and 200 for replay. |
| `POST /api/orders` | The same placement contract for authenticated clients. |
| `GET /api/orders/:orderNumber` | Account owner, admin or browser with the scoped guest cookie for that order. |
| `GET /api/orders/my-orders` | Signed-in account history, including legacy orders. |
| `POST /api/orders/:orderNumber/cancel` | Owner, scoped guest or admin. Returns 409 once ineligible and 200 on a repeated successful cancellation. |
| `GET /api/orders` | Admin list. |
| `PATCH /api/orders/:orderNumber/status` | Admin. Send `{status}` to advance fulfillment or cancel an eligible order. |
| `PATCH /api/orders/:orderNumber/payment` | Admin. Send `{collectionReference}` only after independently verifying the delivery collection receipt. |
| `POST /api/orders/:orderNumber/confirmation-email/retry` | Admin. Retries pending, failed or unconfigured email for an active order within 23 hours of placement. An existing delivery claim or successful send returns 409. |

Placement accepts the stored quote UUID and optionally the authenticated cart revision. Client line edits, prices, discounts, totals and payment status are rejected. Stale quote and inventory conflicts return 409, expired quotes 410 (404 if TTL already removed them), and ineligible COD totals 422. The browser uses the quote UUID for account orders and the local cart version UUID for guest orders so separate quotes for the same guest cart share an idempotency key. Each quote creates at most one order. Replaying a committed request with its original key returns that order after quote expiration, while its session still has access. A different key for an already-used quote or reusing a stored key for a different quote returns 409. If the network outcome is unclear, retry the same placement from the checkout page before requesting a new quote.

An authenticated quote produces an order owned by that account. Guest access uses a 30-day HttpOnly order cookie scoped to the exact order API path. Guest access works in the browser used to place the order. The email contains the order reference and frontend view link, without an access token. The order reference alone conveys no access. A guest who loses the cookie needs assistance from support. Authenticated order links require a session for the owning account.

## Commit rules and inventory

- Placement reads the quote, settings, product and variant records in one snapshot transaction and recalculates the final total. It verifies the quote fingerprint and expiry. Product publication and store settings edits conflict with placement writes and cause recalculation on retry. The store settings write serializes overlapping placements for the store.
- A sale can decrement only `onHand - reserved`. On-hand stock, the audit adjustment, order snapshot, and the guarded authenticated cart clear commit together. With `cartRevision` supplied, a changed cart returns 409 and commits no order. Authenticated API calls that omit the revision leave the account cart alone. `reserved` stays unchanged. The guest cart clears locally after a confirmed response only if its version and lines still match the purchase.
- New COD orders start with `orderStatus=confirmed`, `fulfillmentStatus=unfulfilled`, `paymentStatus=pending`. Admin transitions proceed through processing, shipped and delivered. Delivery completes the order but leaves payment pending until an administrator verifies collection. Each transition appends history.
- A confirmed, unpaid COD order can be cancelled before shipment. Cancellation adds the original quantities back to each original variant, appends stock adjustments and records cancelled status in the same transaction. A repeated cancellation cannot restock twice. Archived variant records remain available for restoration. A missing or otherwise unrestorable SKU aborts the whole cancellation.
- Order snapshots preserve product and SKU identities, variant details, monetary breakdown, delivery method, contact, shipping and billing addresses. Catalog or address edits leave existing snapshots unchanged.
- Email runs after the transaction with a 60-second claim and a provider idempotency key. A provider failure leaves the order intact. A placement replay can resume a pending send after a crashed process loses its claim. The admin retry endpoint also handles failed and unconfigured sends. Retries close at 23 hours to stay within the provider's 24-hour deduplication window. Check the provider record before manually following up on an older order. Sent status records provider acceptance. [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)

## Manual verification

1. Use the isolated development replica set above. Start both packages as described in [README.md](README.md). Open `/products/garam-masala`, select 100g Glass Jar, add one to the cart and open `/checkout`.
2. Enter test contact and shipping information with PIN 110001, select Standard and COD, then choose **Get validated quote**. Expect INR 204 for the product, INR 49 shipping and INR 253 due at delivery. Optional separate billing details should appear in final review.
3. Choose **Place COD order** twice quickly. Expect one `YN-…` reference at `/orders/:orderNumber`, Payment Pending, one stock deduction, and an empty purchased cart. Refresh the confirmation. Open the same URL in a fresh private window and verify access is denied. Run again as a signed-in customer and verify the reference is listed under **My Orders**. Verify another account cannot open it.
4. To test a lost response, run the automated Chrome scenario, which drops the first placement response after the server commits. It checks that the guest cart remains until a retry returns the original order.
5. Click **Cancel order** before shipment and confirm. Expect cancelled status and the original quantity restored once. Test concurrent purchase, repeated cancellation, wrong IDs, stale pricing and COD limits using the isolated server tests.
6. To verify real email, configure a Resend API key and authorized sender on a disposable development instance and use an address you control. The message should state the amount due on delivery and link to the confirmation. With delivery unavailable, the order remains viewable and the page reports email unavailable.

7. Sign in on two tabs and generate a quote for the same saved cart in both. Submit once from each tab. Expect one order, a cart-changed error or cleared form in the other tab, and one stock deduction. For a guest, generate both quotes with the same cart and browser session. Expect the old cart version or the reused placement key to block the second purchase.
8. For email recovery, use a test order with failed or unconfigured email, fix the provider configuration, then call the admin retry endpoint for that order within 23 hours. Expect provider acceptance once and 409 on a subsequent retry. Use an inbox you control for this external verification.
