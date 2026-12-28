# OneCart – Multi-Vendor E-Commerce Marketplace

A full-stack multi-vendor e-commerce marketplace built with the MERN stack. Customers can browse and purchase products from multiple independent vendors in a single checkout, sellers get an isolated dashboard to manage their products and sub-orders, and administrators oversee seller onboarding, catalog moderation, and platform analytics.

---

## Table of Contents

- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [User Roles & Capabilities](#user-roles--capabilities)
- [Architecture Overview](#architecture-overview)
- [Project Structure](#project-structure)
- [Environment Variable Configuration](#environment-variable-configuration)
- [Installation & Setup](#installation--setup)
- [API Overview](#api-overview)
- [Security & Reliability Highlights](#security--reliability-highlights)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [Known Limitations](#known-limitations)

---

## Key Features

- **Multi-Vendor Order Splitting**: Splits a single customer checkout into a parent `Order` and independent per-vendor `SubOrder` records while preserving historical price and product snapshots.
- **Role-Based Access Control (RBAC)**: Strict authentication and authorization middleware for `customer`, `seller` (pending/approved/rejected/suspended), and `admin` roles using HTTP-only JWT cookies (with Bearer token support).
- **Atomic Inventory Management**: Conditional `$inc` stock decrements prevent overselling under concurrent checkouts, with compensating rollback on failures and atomic order/sub-order cancellation guards.
- **Razorpay Payments & Idempotent Webhooks**: Server-side amount computation in paise, timing-safe HMAC-SHA256 signature verification, cross-order replay protection, and deduplicated webhook event processing.
- **Firebase Google Sign-In**: Frontend obtains a Firebase ID token and the backend verifies it via the Firebase Admin SDK, preventing client-side identity spoofing.
- **Cloudinary Media Uploads**: Product image uploads validated by both MIME type and file extension (JPEG, PNG, WEBP, AVIF, max 5MB) and stored in Cloudinary.
- **Transactional Email & Password Reset**: Non-blocking Nodemailer dispatch with HTML-escaped responsive templates, retry logic, deduplication keys, and SHA-256 hashed 15-minute password reset tokens.
- **Vendor & Admin Analytics**: MongoDB aggregation pipelines for date-filtered revenue trends, order status breakdowns, inventory health, and top-performing sellers/products.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Customer & Seller Frontend** | React 19, Vite, React Router 7, Tailwind CSS v4, Axios, Firebase Web Auth |
| **Admin Portal** | React 19, Vite, React Router 7, Tailwind CSS v4, Axios |
| **Backend API** | Node.js, Express 5, Mongoose 9, JWT, bcryptjs, validator |
| **Database** | MongoDB (Atlas replica set recommended; standalone fallback supported) |
| **Media & Integrations** | Cloudinary, Razorpay, Firebase Admin SDK, Nodemailer |
| **Security Middleware** | Helmet, CORS allowlist, express-rate-limit, cookie-parser, Multer |
| **Testing** | Custom Node.js integration suites with `mongodb-memory-server` |

---

## User Roles & Capabilities

### Customer
- Register and log in via email/password or Google Sign-In (Firebase).
- Request and complete password reset via expiring email link (`/reset-password/:token`).
- Browse collections, view product details, search, filter, and sort products.
- Manage a persistent server-backed shopping cart (size & quantity, stock-checked).
- Checkout using Cash on Delivery (COD) or Razorpay online payment.
- View order history with per-vendor sub-order fulfillment statuses and tracking numbers.
- Cancel eligible orders before shipment (inventory automatically restored).

### Seller
- Apply to become a vendor (`/seller/apply`) with store and business details.
- Re-submit applications after rejection and track approval status.
- Access the Seller Dashboard (`/seller/dashboard`) once approved by an admin.
- Create, update, adjust stock, and delete only their own products (enforced server-side).
- View only sub-orders containing their products and advance fulfillment status (`pending` → `processing` → `shipped` → `delivered`, or `cancelled`).
- Inspect seller-scoped revenue trends, top-selling products, order counts, and low-stock/out-of-stock inventory metrics.

### Admin
- Sign in through the dedicated Admin Portal (`admin/`).
- View platform GMV, order counts, average order value, payment breakdown, revenue trend, and top sellers.
- Review seller applications: approve (elevates role to `seller`), reject (with reason), or suspend vendors.
- Add platform products (with images, sizes, price, initial stock) and moderate any product status (`active`, `draft`, `out_of_stock`, `archived`) or delete listings.
- Manage categories and inspect platform-wide orders across all vendors.

---

## Architecture Overview

```mermaid
flowchart TD
    subgraph Clients["Frontend Apps (React 19 + Vite)"]
        CUST["Storefront & Seller Dashboard\nfrontend/ (port 5173)"]
        ADMIN["Admin Portal\nadmin/ (port 5174)"]
    end

    subgraph API["Backend API (Express 5, port 8000)"]
        SEC["Helmet · CORS · Rate Limiting · Multer"]
        AUTH["JWT Auth · RBAC · Approved Seller Check"]
        CTRL["Controllers\nAuth · Product · Category · Cart · Order · Payment · Seller · Admin"]
        MAIL["Async Email Service\n(Nodemailer + Deduplication + Retries)"]
    end

    subgraph Infra["External Services & Storage"]
        DB[("MongoDB")]
        CLD[("Cloudinary")]
        RZP[("Razorpay")]
        FB[("Firebase Admin")]
        SMTP[("SMTP / JSON Fallback")]
    end

    CUST --> SEC
    ADMIN --> SEC
    SEC --> AUTH --> CTRL
    CTRL --> DB
    CTRL --> CLD
    CTRL --> RZP
    AUTH --> FB
    CTRL --> MAIL --> SMTP
```

### Multi-Vendor Checkout Flow

1. Client calls `POST /api/orders/checkout` with shipping address, payment method (`COD` or `Razorpay`), and cart items.
2. Server validates ObjectIDs, positive integer quantities (max 50/item), and payment method.
3. Server ignores any client-supplied prices and atomically decrements stock in MongoDB (`stock >= qty`). If any item fails, previous reservations are rolled back (or transaction aborted on replica sets).
4. Server computes `itemsPrice`, flat ₹40 `shippingPrice`, and `totalPrice`, creates one parent `Order`, and splits items into one `SubOrder` per vendor.
5. For Razorpay orders, a gateway order is created in integer paise and verified later via `verify-signature` and/or `webhook` using timing-safe HMAC-SHA256 comparison.
6. Customer cart is cleared and an order confirmation email is dispatched asynchronously.

---

## Project Structure

```text
oneCart/
├── backend/
│   ├── config/          # MongoDB, Cloudinary, Firebase Admin, Razorpay, JWT helpers
│   ├── controller/      # Route handlers (auth, user, product, category, cart, order, payment, seller, admin)
│   ├── middleware/      # JWT authentication, RBAC, approved-seller verification, Multer uploads
│   ├── model/           # Mongoose schemas (User, SellerProfile, Product, Category, Order, SubOrder, PaymentTransaction, WebhookEvent)
│   ├── routes/          # Express route definitions
│   ├── services/        # Nodemailer dispatch engine & HTML-escaped templates
│   ├── test/            # 7 automated test suites + runAllTests.js + testHelper.js
│   ├── .env.example
│   └── index.js         # App entrypoint, middleware, routing, error handler, graceful shutdown
├── frontend/            # Customer storefront & Seller dashboard (React + Vite + Tailwind)
│   ├── src/
│   │   ├── component/   # Reusable UI components (Nav, Footer, Card, CartTotal, Hero, etc.)
│   │   ├── context/     # AuthContext, UserContext, ShopContext
│   │   └── pages/       # Home, Collections, ProductDetail, Cart, PlaceOrder, Orders, Login, Registration, ResetPassword, SellerApply, SellerDashboard
│   ├── utils/           # Firebase web app configuration (env-driven)
│   └── .env.example
├── admin/               # Admin Portal (React + Vite + Tailwind)
│   ├── src/
│   │   ├── component/   # Nav, Sidebar
│   │   ├── context/     # AuthContext, AdminContext
│   │   └── pages/       # Home (Analytics), Sellers, Add, Lists, Orders, Login
│   └── .env.example
├── .env.example
├── .gitignore
└── README.md
```

---

## Environment Variable Configuration

Copy each `.env.example` file to `.env` inside the same directory and fill in your values. Never commit `.env` files.

### Backend (`backend/.env`)

| Variable | Required | Description |
| :--- | :---: | :--- |
| `PORT` | No | Server port (defaults to `8000`) |
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `MONGODB_URL` | Yes | MongoDB connection URI |
| `JWT_SECRET` | Yes | Strong secret key (32+ chars) for signing JWTs |
| `ADMIN_EMAIL` | Yes | Admin login email |
| `ADMIN_PASSWORD` | Yes | Admin login password |
| `CLOUDINARY_NAME` | Prod | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Prod | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Prod | Cloudinary API secret |
| `RAZORPAY_KEY_ID` | Prod | Razorpay key ID (`rzp_test_...` or `rzp_live_...`) |
| `RAZORPAY_KEY_SECRET` | Prod | Razorpay key secret |
| `RAZORPAY_WEBHOOK_SECRET` | Prod | Razorpay webhook signing secret |
| `ALLOW_PAYMENT_SIMULATION` | No | Keep `false` in production; `true` allows local simulation |
| `FIREBASE_PROJECT_ID` | Optional | Firebase project ID for verifying Google ID tokens |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | Optional | Service account JSON string (alternative to ADC) |
| `FRONTEND_URL` | Yes | Allowed origin for storefront/seller app |
| `ADMIN_URL` | Yes | Allowed origin for admin app |
| `ALLOWED_ORIGINS` | Optional | Comma-separated additional CORS origins |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | SMTP credentials; omitted values fall back to safe JSON transport in dev/test |

### Frontend (`frontend/.env`)

| Variable | Required | Description |
| :--- | :---: | :--- |
| `VITE_SERVER_URL` | Yes | Backend API base URL (e.g. `http://localhost:8000`) |
| `VITE_RAZORPAY_KEY_ID` | For Razorpay | Public Razorpay Key ID (Test/Live) |
| `VITE_FIREBASE_APIKEY` | For Google Login | Firebase web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | For Google Login | Firebase auth domain |
| `VITE_FIREBASE_PROJECT_ID` | For Google Login | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | For Google Login | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | For Google Login | Firebase messaging sender ID |
| `VITE_FIREBASE_APP_ID` | For Google Login | Firebase web app ID |
| `VITE_FIREBASE_MEASUREMENT_ID` | Optional | Firebase analytics measurement ID |

### Admin (`admin/.env`)

| Variable | Required | Description |
| :--- | :---: | :--- |
| `VITE_SERVER_URL` | Yes | Backend API base URL (e.g. `http://localhost:8000`) |

---

## Installation & Setup

### Prerequisites
- Node.js 18+ (20+ recommended)
- MongoDB (local instance or MongoDB Atlas URI)
- Git

### 1. Clone and install dependencies
```bash
git clone <repository_url>
cd oneCart

npm --prefix backend install
npm --prefix frontend install
npm --prefix admin install
```

### 2. Configure environment files
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp admin/.env.example admin/.env
```
Update the copied `.env` files with your database URI, secrets, and optional service credentials.

### 3. Run in development
Open three terminals:
```bash
npm --prefix backend run dev     # http://localhost:8000
npm --prefix frontend run dev    # http://localhost:5173
npm --prefix admin run dev       # http://localhost:5174
```

### 4. Production build
```bash
npm --prefix frontend run build
npm --prefix admin run build
npm --prefix backend start
```

---

## API Overview

### Auth & Users (`/api/auth`, `/api/user`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/registration` | Public | Register a customer account (alias: `/register`) |
| `POST` | `/api/auth/login` | Public | Authenticate user and set HTTP-only JWT cookie |
| `POST` | `/api/auth/googleLogin` | Public | Verify Firebase ID token and sign in (alias: `/google`) |
| `POST` | `/api/auth/adminLogin` | Public | Admin login with constant-time credential check (aliases: `/admin/login`, `/admin`) |
| `POST` | `/api/auth/forgot-password` | Public | Generate expiring SHA-256 reset token and send email |
| `POST` | `/api/auth/reset-password/:token` | Public | Reset password using valid token |
| `POST` | `/api/auth/logout` | Authenticated | Clear auth cookie (also supports `GET`) |
| `GET` | `/api/user/getCurrentUser` | Authenticated | Get logged-in user profile |
| `GET` | `/api/user/getAdmin` | Admin | Verify and return admin session info |

### Products & Categories (`/api/products`, `/api/product`, `/api/categories`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | Public | Search, filter (`category`, `subCategory`, `minPrice`, `maxPrice`, `seller`, `inStock`, `bestSeller`), sort, paginate |
| `GET` | `/api/product/list` | Public | Legacy catalog listing endpoint (returns array when unpaginated) |
| `GET` | `/api/products/:id` | Public | Product details with public store profile |
| `GET` | `/api/products/seller/my-products` | Approved Seller | Authenticated seller's own products |
| `POST` | `/api/products` | Approved Seller / Admin | Create product with image upload (alias: `/api/product/addProduct`) |
| `PUT` | `/api/products/:id` | Owner / Admin | Update product |
| `PATCH` | `/api/products/:id/stock` | Owner / Admin | Adjust product stock quantity |
| `DELETE` | `/api/products/:id` | Owner / Admin | Delete product and Cloudinary assets |
| `GET` | `/api/categories` | Public | List active categories |
| `POST` / `PUT` / `DELETE` | `/api/categories` / `/:id` | Admin | Manage product categories |

### Cart & Orders (`/api/cart`, `/api/orders`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/cart` | Authenticated | Detailed cart grouped by vendor with subtotals (alias: `/details`) |
| `POST` | `/api/cart/get` | Authenticated | Legacy raw cart map |
| `POST` | `/api/cart/add` | Authenticated | Add item to cart (alias: `/items`) |
| `POST` | `/api/cart/update` | Authenticated | Update quantity or remove item (alias: `PUT /items`) |
| `DELETE` | `/api/cart` | Authenticated | Clear cart |
| `POST` | `/api/orders/checkout` | Authenticated | Reserve stock atomically, split by vendor, create order (aliases: `/cod`, `/create`) |
| `GET` | `/api/orders/my-orders` | Authenticated | Logged-in customer's orders with sub-orders |
| `GET` | `/api/orders/:id` | Owner / Admin | Fetch a specific order |
| `PUT` | `/api/orders/:id/cancel` | Owner / Admin | Atomically cancel order before dispatch and restore stock |

### Payments (`/api/payments`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/payments/create-order` | Order Owner / Admin | Create Razorpay order using DB-computed total |
| `POST` | `/api/payments/verify-signature` | Order Owner / Admin | Timing-safe HMAC-SHA256 verification and status sync |
| `POST` | `/api/payments/webhook` | Razorpay | Verified, idempotent webhook handler (`payment.captured`, `order.paid`, `payment.failed`) |
| `GET` | `/api/payments/status/:orderId` | Order Owner / Admin | Order payment status and transaction log |

### Seller & Admin (`/api/sellers`, `/api/admin`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/sellers/apply` | Authenticated | Submit or re-submit seller application |
| `GET` | `/api/sellers/profile` | Authenticated | View seller application/profile status |
| `GET` | `/api/sellers/dashboard` | Approved Seller | Seller portal welcome & profile summary |
| `GET` | `/api/sellers/analytics` | Approved Seller | Seller-scoped revenue, trends, inventory, and top products |
| `GET` | `/api/sellers/orders` | Approved Seller | List seller's own sub-orders |
| `GET` | `/api/sellers/orders/:id` | Owner / Admin | View single sub-order |
| `PUT` | `/api/sellers/orders/:id/status` | Owner / Admin | Update fulfillment status with transition validation |
| `GET` | `/api/admin/analytics` | Admin | Platform GMV, order/payment breakdowns, leaderboard |
| `GET` | `/api/admin/sellers` | Admin | List seller applications (filterable by status) |
| `GET` | `/api/admin/sellers/:id` | Admin | View seller application details |
| `PUT` | `/api/admin/sellers/:id/approve` | Admin | Approve seller and elevate role to `seller` |
| `PUT` | `/api/admin/sellers/:id/reject` | Admin | Reject seller application with reason |
| `PUT` | `/api/admin/sellers/:id/suspend` | Admin | Suspend approved vendor |
| `GET` | `/api/admin/products` | Admin | List all products across vendors |
| `PUT` | `/api/admin/products/:id/status` | Admin | Moderate product status |
| `DELETE` | `/api/admin/products/:id` | Admin | Delete any product |
| `GET` | `/api/admin/orders` | Admin | View all platform orders |

---

## Security & Reliability Highlights

- **Fail-closed startup & secrets**: Missing `JWT_SECRET` aborts production startup; Razorpay/Cloudinary/Firebase mock paths are disabled in production.
- **Constant-time verification**: Admin credential comparison and Razorpay payment/webhook HMAC-SHA256 checks use `crypto.timingSafeEqual`.
- **Rate limiting**: Applied across login, registration, Google auth, admin login, password reset, checkout, and payment endpoints (disabled only when `NODE_ENV=test`).
- **Input & query hardening**: Regex metacharacters escaped in search/uniqueness queries, pagination clamped (`limit <= 100`), MIME + extension allowlist on image uploads, prototype-pollution keys blocked on cart sizes, strict `typeof` string checks on auth inputs, and HTML escaping in email templates.
- **Privacy protection**: Public product listings and customer order responses omit sellers' personal email addresses.
- **Concurrency safety**: Conditional atomic updates prevent double stock restoration on concurrent order/sub-order cancellations and prevent webhook duplicate processing via unique `eventId` (with SHA-256 raw-body fallback).

---

## Testing

All 7 backend integration suites use isolated in-memory MongoDB instances (`mongodb-memory-server`) so no local MongoDB installation is required:

```bash
npm --prefix backend test
```

Included suites (`backend/test/runAllTests.js`):
1. `phase1Test.js` — RBAC, JWT validation, and authentication
2. `phase2Test.js` — Multi-vendor catalog, IDOR protection, moderation, search/pagination
3. `phase3Test.js` — Cart management, order splitting, stock concurrency, cancellations
4. `phase4Test.js` — Razorpay order creation, signature verification, webhook idempotency, COD
5. `phase5Test.js` — Seller & admin analytics isolation and aggregations
6. `phase6AuditRepairsTest.js` — Firebase auth verification, strict checkout validation, admin controls
7. `phase7NotificationTest.js` — Email template rendering, async dispatch, deduplication, password reset tokens

Lint and build checks:
```bash
npm --prefix frontend run lint && npm --prefix frontend run build
npm --prefix admin run lint && npm --prefix admin run build
```

---

## Screenshots

Add screenshots of your running application under `docs/screenshots/` and update the links below:

| View | Preview |
| :--- | :--- |
| Storefront Home & Collections | `docs/screenshots/storefront.png` |
| Cart & Multi-Vendor Checkout | `docs/screenshots/checkout.png` |
| Customer Orders & Sub-Order Tracking | `docs/screenshots/orders.png` |
| Seller Dashboard & Analytics | `docs/screenshots/seller-dashboard.png` |
| Admin Analytics & Moderation Portal | `docs/screenshots/admin-portal.png` |

---

## Known Limitations

- **Single Currency**: Pricing and Razorpay amounts are handled strictly in Indian Rupees (INR / paise).
- **MongoDB Replica Set**: Multi-document transactions require a replica set (e.g. MongoDB Atlas). On standalone MongoDB instances, checkout automatically falls back to atomic `$inc` updates with compensating rollbacks.
- **In-Memory Notification Logs/Dedup**: The email deduplication cache and recent notification ring buffer are stored in process memory and reset on server restart.
- **Production Email Delivery**: Configure valid `SMTP_*` environment variables in `backend/.env` to deliver real emails (otherwise Nodemailer uses a JSON mock transport in development/test).
