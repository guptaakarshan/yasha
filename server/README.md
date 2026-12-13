# Yasha Naturals — Backend API & MongoDB Database Service

Clean, scalable Node.js + Express + Mongoose backend service designed for the Yasha Naturals artisanal storefront.

---

## 🏗️ Architecture & Directory Structure

```
server/
├── .env                  # Environment configuration
├── .env.example          # Environment variables template
├── package.json          # Server dependencies & scripts
├── src/
│   ├── config/
│   │   └── db.js         # Mongoose connection with lifecycle hooks
│   ├── models/
│   │   ├── Product.js    # Comprehensive schema for artisanal catalog & variants
│   │   ├── Wishlist.js   # User & session favourites persistence
│   │   ├── Order.js      # Checkout orders, pricing calculation, & tracking
│   │   ├── Subscriber.js # Newsletter email subscriptions
│   │   └── Contact.js    # Customer inquiries & feedback messages
│   ├── controllers/
│   │   ├── productController.js    # Filtering, facets, text search, pagination
│   │   ├── wishlistController.js   # Toggle & sync favourites
│   │   ├── orderController.js      # Order computation & placement
│   │   ├── subscriberController.js # Newsletter joins
│   │   └── contactController.js    # Inquiry handler
│   ├── routes/
│   │   ├── productRoutes.js
│   │   ├── wishlistRoutes.js
│   │   ├── orderRoutes.js
│   │   ├── subscriberRoutes.js
│   │   ├── contactRoutes.js
│   │   └── index.js                # Combined API gateway & health check
│   ├── middleware/
│   │   └── errorHandler.js         # Centralized error & validation handler
│   ├── seeds/
│   │   ├── data.js                 # 24 artisanal products dataset
│   │   └── seedProducts.js         # Automated MongoDB seeding script
│   ├── app.js                      # Express configuration (CORS, JSON, routes)
│   └── index.js                    # Server bootstrap & graceful shutdown
```

---

## 📊 Database Schemas

### 1. `Product` Schema (`src/models/Product.js`)
Modeled directly from all existing storefront features:
- **Identifier**: `id` (unique slug, indexed, e.g. `turmeric-lakadong`)
- **Metadata**: `name`, `category` (enum: `['Spices', 'Millets', 'Flours', 'Roasted Namkeen']`), `displayCategory`, `size`, `desc`, `image`
- **Pricing & Discounts**: `price`, `originalPrice`, `discountPercent` (virtual)
- **Customer Feedback**: `rating` (0–5), `reviews` (count)
- **Badges**: `badge1`, `badge2`, `badge1Theme` (`yellow`, `green`, `peach`, `cream`)
- **Multi-Perspective Gallery**: `galleryImages` array (`[{ id, label, src }]`)
- **Provenance Assurances**: `provenance` (`origin`, `purity`, `heirloom`)
- **Vessel & Size Variants**: `variants` array (`[{ id, name, price, originalPrice, tag, inStock }]`)
- **Trust Guarantees**: `trustGuarantees` array (`100% Unadulterated`, `Zero Artificial Dyes`, etc.)
- **Search Indexes**: Full text indexing across `name`, `category`, `desc`, and `tags`.

### 2. `Wishlist` Schema (`src/models/Wishlist.js`)
- `userIdentifier`: Unique user or guest session id.
- `productIds`: Array of saved product slugs/IDs.

### 3. `Order` Schema (`src/models/Order.js`)
- `orderNumber`: Human-readable tracking number (e.g. `YN-2026-XXXXX`).
- `customer`: Name, email, phone, street, city, state, pincode.
- `items`: Selected products, variant chosen, quantity, price, image.
- `pricing`: Server-verified `subtotal`, `shippingFee` (free over ₹500), `discount`, `total`.
- `status`: `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`.
- `paymentMethod`: `cod`, `upi`, `card`, `netbanking`.

### 4. `Subscriber` Schema (`src/models/Subscriber.js`)
- `email`: Validated, unique, lowercased email address.
- `source`: Storefront origin (e.g. `all_products_page`, `home_footer`).
- `status`: `active` / `unsubscribed`.

### 5. `Contact` Schema (`src/models/Contact.js`)
- `name`, `email`, `phone`, `subject`, `message`, `status`.

---

## 🚀 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health status |
| `GET` | `/api/products` | Fetch catalog (supports `category`, `search`, `sort`, `filter`, `page`, `limit`) |
| `GET` | `/api/products/:id` | Fetch single product by slug or ObjectId |
| `GET` | `/api/products/:id/similar` | Fetch 4 related products from same category |
| `GET` | `/api/products/stats/categories`| Aggregation count of products per category |
| `GET` | `/api/wishlist/:userId` | Get user saved favourites |
| `POST` | `/api/wishlist/:userId/toggle`| Add or remove an item from user favourites |
| `POST` | `/api/orders` | Place a new order |
| `GET` | `/api/orders/:orderNumber` | Track an order |
| `POST` | `/api/subscribers` | Subscribe to newsletter |
| `POST` | `/api/contacts` | Submit customer message |

---

## 🛠️ Commands

```bash
# Seed or reset MongoDB with all 24 artisanal products
npm run seed

# Run server with file watch
npm run dev

# Start production server
npm start
```
