# Issue backlog

Reviewed 13 December 2026 through Phase 6 stabilization. Use a disposable database for verification that writes records.

| Priority | Deferred improvement | Acceptance check |
|---|---|---|
| P2 | Catalog pages request category metadata independently of the global catalog fetch. The global fetch still reads every page to populate homepage and wishlist data. | Fetch featured items and wishlist records directly and verify request counts with a large catalog. |
| P2 | Legacy order history, wishlist bulk-add, and page transitions need a dedicated keyboard and screen-reader pass. | Verify focus after add, remove, dialog close and cart quantity changes on desktop and mobile. |
| P2 | Source photos are reused across some seeded products. | Replace shared source photos when verified product-specific assets exist. |
| P2 | Older browser and mobile engine coverage is limited to manual follow-up. | Check guest storage synchronization, account and cart navigation, and order confirmation in Safari and Firefox. |
| P3 | Catalog and checkout loading transitions use different visual treatments. | Align skeleton spacing and motion with the existing design and reduced-motion preference. |
| P3 | Some storefront sections use inconsistent spacing and INR formatting. | Refine alignment and formatting within the existing palette and typography. |
