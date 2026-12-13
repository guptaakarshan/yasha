# Phase 2 catalog and inventory

## Data and prices

Product preserves legacy id/price/variants fields for migration history. Canonical catalogVersion=2 products have slug, draft/published/archived status, descriptions, gallery src/alt, featured flag, SEO and optional food metadata. Nutrition requires an explicit basis and named amount/unit entries. Unknown food information remains absent; an empty allergen list is not a certification of allergen absence. Only staff with evidence should enter verifiedInformation. Historic ratings, claims, provenance and generated variant prices are not promoted into public responses.

Variants live in the variants collection with globally unique variantId and uppercase SKU indexes. All canonical money uses integer **paise**, INR only: 24000 paise = INR 240. Frontend price adapters divide by 100 solely for existing display/cart compatibility. Legacy rupee prices are exposed only to administrators as legacyPriceRupees; never use these for checkout. No checkout is implemented.

Variant fields: sku, name, packageSize, unit (g/kg/ml/l/piece), sellingPricePaise, mrpPaise (at least selling price), weightGrams, available, images [{src,alt}], lowStockThreshold, optional batches [{lot,manufacturedAt,expiresAt}]. Batch dates describe lots; stock is managed per SKU, not allocated per lot. Variant ID is server-generated and immutable. Delete archives records to preserve references.

Inventory: onHand and reserved are nonnegative safe integers. availableStock=onHand-reserved; inStock also requires available and not archived. Only the inventory endpoint changes counts. Stock and actor/reason/time/result history are updated atomically in one document, so standalone MongoDB is supported. Reservation writes are deliberately not exposed before checkout. Adjustment history is embedded; very high-volume deployments should move it to transactional ledger storage before approaching MongoDB document-size limits. Retry stock writes carefully: each accepted request is a distinct adjustment, not an idempotent reservation API.

## Routes

Public:
- GET /api/products?category=Flours&search=flour&sort=price-asc&page=1&limit=20
- Sort: newest, name, price-asc, price-desc. Limit 1?100; search max 200 characters, treated literally.
- Legacy price filters under-200 / 200-300 / above-300 use INR thresholds converted to paise. bestseller selects featured products.
- GET /api/products/:slug-or-id
- GET /api/products/:id/similar
- GET /api/products/stats/categories

Public reads require published status and catalogVersion 2. Drafts, archived and unmigrated products return 404 or are excluded, including category counts and similar items.

Admin bearer token required:
- GET /api/products/manage (latest 100) and /manage/:id (includes stock/history and drafts)
- POST /api/products creates draft: {slug,name,category,shortDescription,image}. Existing legacy draft creation payloads remain supported.
- PUT /api/products/:id edits allowlisted metadata, including status. Publish only after adding an available priced SKU and real product image.
- DELETE /api/products/:id archives.
- POST /api/products/:id/variants creates SKU, zero initial stock.
- PATCH /api/products/:id/variants/:variantId edits variant metadata. Inventory fields are rejected.
- DELETE /api/products/:id/variants/:variantId archives unless reserved stock exists.
- POST /api/products/:id/variants/:variantId/inventory: {delta:10,reason:"Physical count confirmed"}; negative adjustments must leave onHand >= reserved.

Responses retain success/data; validation errors 400, authorization 401/403, missing product 404, duplicate SKU or impossible adjustment 409. Product ID cannot be edited. Slugs remain unique. No dashboard is added.

## Migration and seed

Back up the development database first. No migration was run against an existing user database during implementation.

In server run `npm run migrate:catalog` for a read-only report; `npm run migrate:catalog -- --apply` applies to the configured non-production DB. Production mode is refused and needs a separately reviewed deployment. Stop catalog management writes while migrating. The script is resumable/idempotent, preserves source fields and marks records as drafts. Known base price/MRP are converted from rupees to paise. Only parsable g/kg base packages get technical YN-<ObjectId> SKUs, unavailable with zero stock; old generated variants/default inventory are not trusted. Liquid packages or incomplete packages require manual variant creation because shipping weight cannot be inferred safely. Do not publish until an operator verifies actual package weight, price, SKU mapping and stock. Nutrition, reviews and claims are never invented.

`npm run seed` is development-only and inserts missing source identity/base-package fields as drafts, then applies the same migration. It neither replaces existing products nor copies sample reviews/generated package prices/provenance. Repeating seed/migration preserves managed records.

Production indexes must be created in a reviewed deployment before enabling writes: Product slug/id uniqueness and status/category indexes; Variant sku/variantId unique indexes and product/availability index. Do not use destructive syncIndexes against production.

## Manual acceptance

1. Run isolated `npm test` from server. Existing dev/prod DBs are not used.
2. Create/login a local admin using root README. Send POST /api/products with a new slug, name, category and real image. GET public details must return 404.
3. POST variants with {sku:"FLOUR-100G",name:"100g",packageSize:100,unit:"g",weightGrams:100,sellingPricePaise:24000,mrpPaise:28000,available:true}.
4. Duplicate SKU must return 409; fractional paise, negative numbers and inventory fields in metadata writes must return 400.
5. Adjust +5 with a reason. Check manage/:id for availableStock=5 and actor history; adjust -6 must return 409 and leave stock unchanged.
6. PUT status published; verify listing, details, search, sorting, pagination and category counts. Price must be 24000 paise, displayed INR 240.
7. Archive product; all public routes must hide it. Customer tokens cannot manage products/variants/inventory.
8. Run migration report on a backed-up development copy, apply twice and confirm exactly one migrated base SKU, preserved legacy fields, draft status and no guessed stock/food claims.
9. Start frontend. Confirm loading/error/empty catalog states; only published API products are selectable, and product detail does not generate extra variants. Admin UI and checkout are outside this phase.
