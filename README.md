# OneCart: Multi-Vendor E-Commerce Marketplace

> A thoroughly audited, tested, and secure MERN stack multi-vendor marketplace platform featuring Role-Based Access Control (RBAC), multi-tenant vendor isolation, atomic inventory reservations, parent/sub-order splitting, Razorpay payment gateway integration with timing-safe signature verification, idempotent webhook processing, and dedicated executive analytics dashboards.

---

## 1. System Architecture

OneCart operates as a modular multi-vendor commerce platform serving three distinct user roles across two client applications and a centralized REST API backend.

```mermaid
flowchart TD
    subgraph Clients["Frontend Clients"]
        CUST["Customer Storefront & Checkout<br/>(React 19 + Tailwind v4 + Vite)"]
        SELLER["Seller Command Center<br/>(React 19 + Tailwind v4 + Vite)"]
        ADMIN["Executive Admin Portal<br/>(React 19 + Tailwind v4 + Vite)"]
    end

    subgraph Security["API Gateway & Security Layer"]
        HELMET["Helmet HTTP Security Headers"]
        RATELIMIT["Rate Limiting (auth & checkout)"]
        CORS["Strict Whitelisted CORS"]
        AUTH["JWT & RBAC Middleware<br/>(authenticate, authorize, verifyApprovedSeller)"]
        ERRORS["Centralized Global Error Handler"]
    end

    subgraph Services["Core Backend Services (Express 5.x)"]
        CATALOG["Catalog & Inventory Engine<br/>(Full-text Search, Stock Management)"]
        ORDER_SPLIT["Order Splitting Engine<br/>(Atomic Decrements, Sub-Order Generation)"]
        PAYMENT["Payment Reconciliation<br/>(Razorpay SDK, HMAC-SHA256, Idempotent Webhooks)"]
        ANALYTICS["Analytics Aggregation Engine<br/>(Isolated Seller & Platform Pipelines)"]
    end

    subgraph Data["Data & Storage Infrastructure"]
        MONGO[("MongoDB 8.x<br/>(Mongoose 9.x)")]:::db
        CLOUDINARY[("Cloudinary CDN<br/>(Product Image Storage)")]:::cdn
        RZP[("Razorpay Gateway API<br/>(Test / Live Mode)")]:::api
        FIREBASE[("Firebase Admin SDK<br/>(Verified Google OAuth ID Tokens)")]:::auth
    end

    CUST --> HELMET
    SELLER --> HELMET
    ADMIN --> HELMET
    HELMET --> RATELIMIT --> CORS --> AUTH --> ERRORS
    ERRORS --> CATALOG
    ERRORS --> ORDER_SPLIT
    ERRORS --> PAYMENT
    ERRORS --> ANALYTICS

    CATALOG --> MONGO
    CATALOG --> CLOUDINARY
    ORDER_SPLIT --> MONGO
    PAYMENT --> RZP
    PAYMENT --> MONGO
    AUTH --> FIREBASE
    ANALYTICS --> MONGO

    classDef db fill:#001e2b,stroke:#00ed64,stroke-width:2px,color:#fff;
    classDef cdn fill:#1a192b,stroke:#3448c5,stroke-width:2px,color:#fff;
    classDef api fill:#1b1b1b,stroke:#0c83ff,stroke-width:2px,color:#fff;
    classDef auth fill:#2a1a00,stroke:#ffa000,stroke-width:2px,color:#fff;
```

---

## 2. Multi-Vendor Order Splitting Engine

When a customer checks out a cart containing items from multiple independent vendors, OneCart creates a consolidated **Parent Order** for payment and tracking, while atomically partitioning items into vendor-specific **Sub-Orders**.

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant API as Order Controller
    participant DB as MongoDB
    actor SellerA as Vendor A
    actor SellerB as Vendor B

    Customer->>API: POST /api/orders/checkout (Items from Vendor A & B)
    Note over API: 1. Strict server-side validation (ObjectIDs, positive integers, max 50 qty)
    Note over API: 2. Server-side price & stock verification
    loop For each item in cart
        API->>DB: Product.findOneAndUpdate({ _id, stock: { $gte: qty } }, { $inc: { stock: -qty } })
        Note over API,DB: If stock fails: rollback all previously reserved items
    end
    Note over API: 3. Calculate true server-side itemsPrice + flat ₹40 shipping
    API->>DB: Order.create(Parent Order: ₹8,040)
    API->>DB: SubOrder.create(Vendor A Sub-Order: ₹6,000)
    API->>DB: SubOrder.create(Vendor B Sub-Order: ₹2,040)
    API->>DB: User.findByIdAndUpdate(Clear persistent cart)
    API->>Customer: 201 Created (Parent Order & Sub-Orders)

    Note over SellerA,SellerB: Multi-Tenant Data Isolation
    SellerA->>API: GET /api/sellers/orders (Authenticated as Vendor A)
    API->>SellerA: Returns ONLY Vendor A's Sub-Order
    SellerB->>API: GET /api/sellers/orders (Authenticated as Vendor B)
    API->>SellerB: Returns ONLY Vendor B's Sub-Order
```

---

## 3. Role-Based Access Control (RBAC) Matrix

| Capability | Customer | Seller (Pending) | Seller (Approved) | Administrator |
| :--- | :---: | :---: | :---: | :---: |
| Browse Catalog & Full-Text Search | Yes | Yes | Yes | Yes |
| Persistent Cart & Checkout | Yes | Yes | Yes | Yes |
| Apply for Vendor Account | Yes | Status Review | Already Approved | N/A |
| Access Seller Command Center | No | Blocked (403) | Yes | Read-Only Inspection |
| Product CRUD (Own Catalog) | No | Blocked (403) | Yes | Yes |
| Modify Other Sellers' Products | Blocked (403) | Blocked (403) | Blocked (403) | Yes (Moderation) |
| Update Sub-Order Fulfillment | No | No | Own Orders Only | Yes |
| View Seller Analytics | No | No | Own Store Data Only | Platform-Wide |
| Review / Approve Seller Applications | Blocked (403) | Blocked (403) | Blocked (403) | Yes |
| Suspend / Reactivate Vendors | Blocked (403) | Blocked (403) | Blocked (403) | Yes |

---

## 4. Key Engineering & Security Highlights

### Razorpay Payment Integration & Security
- **Backend Authority**: Order amount is strictly calculated on the server from `order.totalPrice` in MongoDB; amounts submitted by the frontend are never trusted.
- **Fail-Closed Configuration**: In production, missing `RAZORPAY_KEY_SECRET` or `RAZORPAY_WEBHOOK_SECRET` immediately rejects payment verification and webhook processing. Hardcoded dummy keys are completely removed.
- **Explicit Test Simulation**: Payment simulation is permitted only when explicitly enabled via `ALLOW_PAYMENT_SIMULATION=true` or in automated test environments (`NODE_ENV=test`).
- **Timing-Safe Cryptographic Verification**: Payment signatures are validated using constant-time buffer comparison (`crypto.timingSafeEqual`) to prevent timing side-channel attacks.
- **Mismatched Order Hijacking Prevention**: `verify-signature` strictly verifies that the submitted `razorpayOrderId` matches the order's registered payment session.
- **Idempotent Webhook Processing**: Webhook events are deduplicated via unique `eventId` indexing. Events are marked as `processing` before execution and only transitioned to `processed` upon successful completion. Failed webhook processing records error details and permits retry redelivery.

### Google Authentication via Firebase Admin SDK
- Frontend retrieves a cryptographic Firebase ID token (`user.getIdToken()`) upon Google popup completion and transmits the token to `/api/auth/googleLogin`.
- The backend validates the ID token using the Firebase Admin SDK (`admin.auth().verifyIdToken()`).
- The backend never trusts raw name or email fields submitted in request bodies.
- Accounts created via Google authentication are strictly assigned the `customer` role and cannot automatically gain seller or admin privileges.

### Database Connection & Reliability
- The HTTP server starts accepting traffic **only after** a successful database connection is established.
- Missing database configuration triggers an immediate process exit rather than running in a degraded state.
- Graceful shutdown handles `SIGINT` and `SIGTERM` signals, closing the HTTP server and database connection cleanly.
- Multi-document transactions (`session.startTransaction()`) are utilized where supported (MongoDB Atlas replica sets), with compensating rollback logic applied when running on standalone instances.
- Comprehensive request validation enforces valid ObjectIDs, integer quantities, and a maximum cap of 50 units per item.

### Security Middleware & Hardening
- **Helmet**: Secures HTTP response headers with strict Cross-Origin Resource Policy.
- **CORS Whitelist**: Strictly validates incoming request origins in production against configured `FRONTEND_URL` and `ADMIN_URL` domains.
- **Rate Limiting**: Throttles sensitive authentication and checkout routes to mitigate credential stuffing and brute-force abuse.
- **Sanitized Error Responses**: Internal server error stack traces are suppressed in production environments.

---

## 5. REST API Reference

### Authentication & Users (`/api/auth`, `/api/user`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/registration` | Public | Register new customer account (`role: 'customer'`) |
| `POST` | `/api/auth/login` | Public | Universal login with bcrypt comparison & JWT issuance |
| `POST` | `/api/auth/adminLogin` | Public | Administrator login with credential validation & status check |
| `POST` | `/api/auth/googleLogin` | Public | Google login with Firebase ID token verification |
| `POST` | `/api/auth/logout` | Authenticated | Clears authentication cookies |
| `GET` | `/api/user/getCurrentUser` | Authenticated | Retrieves current user profile |

### Multi-Vendor Catalog (`/api/products`, `/api/product`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | Public | Search, multi-field filtering, sorting & pagination |
| `GET` | `/api/products/:id` | Public | Product details with seller store profile population |
| `POST` | `/api/products` | Approved Seller | Create new product with Cloudinary image upload |
| `PUT` | `/api/products/:id` | Seller (Owner) / Admin | Update product with server-side ownership enforcement |
| `DELETE` | `/api/products/:id` | Seller (Owner) / Admin | Remove product with server-side ownership enforcement |
| `GET` | `/api/products/seller/my-products` | Approved Seller | List only products owned by authenticated seller |

### Cart & Orders (`/api/cart`, `/api/orders`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/cart/add` | Authenticated | Add item and size to persistent cart |
| `POST` | `/api/cart/get` | Authenticated | Retrieve customer's persistent shopping cart |
| `POST` | `/api/cart/update` | Authenticated | Update quantity or remove item from cart |
| `POST` | `/api/orders/checkout` | Customer | Atomic inventory reservation, order splitting & checkout |
| `GET` | `/api/orders/my-orders` | Customer | Order history with vendor sub-order breakdown |
| `GET` | `/api/orders/:id` | Owner / Admin | Detailed parent order and sub-orders status |
| `PUT` | `/api/orders/:id/cancel` | Owner / Admin | Cancel order and restore inventory (if not dispatched) |

### Payments (`/api/payments`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/payments/create-order` | Order Owner / Admin | Creates Razorpay order in paise derived from DB |
| `POST` | `/api/payments/verify-signature` | Order Owner / Admin | Validates HMAC-SHA256 signature and captures payment |
| `POST` | `/api/payments/webhook` | Gateway Service | Validates raw-body webhook signature and syncs orders |
| `GET` | `/api/payments/status/:orderId` | Order Owner / Admin | Payment transaction audit trail & status |

### Seller Operations (`/api/sellers`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/sellers/apply` | Customer | Submit onboarding seller application |
| `GET` | `/api/sellers/profile` | Authenticated | Current user seller application status & profile |
| `GET` | `/api/sellers/orders` | Approved Seller | View vendor sub-orders with status & pagination |
| `PUT` | `/api/sellers/orders/:id/status` | Seller (Owner) / Admin | Update package fulfillment (`shipped`, tracking number) |
| `GET` | `/api/sellers/analytics` | Approved Seller | Real-time sales, inventory telemetry & top products |

### Admin Operations (`/api/admin`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/analytics` | Admin Only | Platform GMV, orders distribution & vendor leaderboard |
| `GET` | `/api/admin/sellers` | Admin Only | List seller applications with status filtering |
| `PUT` | `/api/admin/sellers/:id/approve` | Admin Only | Approve vendor application and elevate role to seller |
| `PUT` | `/api/admin/sellers/:id/reject` | Admin Only | Reject vendor application with recorded reason |
| `PUT` | `/api/admin/sellers/:id/suspend` | Admin Only | Suspend approved vendor account |
| `GET` | `/api/admin/products` | Admin Only | Moderate catalog listings across all vendors |
| `PUT` | `/api/admin/products/:id/status` | Admin Only | Update product status (`active`, `draft`, `archived`) |
| `GET` | `/api/admin/orders` | Admin Only | Platform-wide orders oversight |

---

## 6. Local Setup Instructions

### Prerequisites
- Node.js 18+ or 20+
- MongoDB 6.0+ (local instance or MongoDB Atlas connection string)
- Git

### 1. Clone & Install Dependencies
```bash
# Clone the repository
git clone <repository_url>
cd oneCart

# Install backend dependencies
cd backend
npm install

# Install customer & seller frontend dependencies
cd ../frontend
npm install

# Install admin dashboard dependencies
cd ../admin
npm install
```

### 2. Configure Environment Files
Copy the example files and configure your local settings:

```bash
# Backend configuration
cp backend/.env.example backend/.env

# Frontend configuration
cp frontend/.env.example frontend/.env

# Admin configuration
cp admin/.env.example admin/.env
```

Ensure `backend/.env` contains your database connection string and authentication secrets:
```env
PORT=8000
NODE_ENV=development
MONGODB_URL=mongodb://127.0.0.1:27017/onecart
JWT_SECRET=your_super_secret_jwt_key_min_32_characters
ADMIN_EMAIL=admin@onecart.com
ADMIN_PASSWORD=AdminPassword123!
ALLOW_PAYMENT_SIMULATION=true
```

### 3. Run Automated Test Suites
Run the master test runner to verify all functionality:
```bash
npm --prefix backend test
```

### 4. Start Development Servers
In separate terminal sessions:
```bash
# Terminal 1: Backend API (port 8000)
npm --prefix backend run dev

# Terminal 2: Customer & Seller Storefront (port 5173)
npm --prefix frontend run dev

# Terminal 3: Executive Admin Portal (port 5174)
npm --prefix admin run dev
```

---

## 7. Automated Test Verification Results

All test suites execute against isolated local MongoDB instances with full HTTP request/response validation:

| Test Suite | Assertions | Status | Duration |
| :--- | :---: | :---: | :---: |
| **Phase 1: RBAC & Authentication** | 42 | PASSED | ~5s |
| **Phase 2: Multi-Vendor Catalog & Moderation** | 55 | PASSED | ~6s |
| **Phase 3: Multi-Vendor Cart & Order Splitting** | 45 | PASSED | ~5s |
| **Phase 4: Razorpay Signatures, Webhooks & Idempotency** | 48 | PASSED | ~5s |
| **Phase 5: Seller & Admin Analytics & Dashboards** | 39 | PASSED | ~5s |
| **Phase 6: Audit Repairs, Security Hardening & Admin Controls** | 39 | PASSED | ~5s |
| **Total** | **268 / 268** | **ALL PASSED** | **~31s** |

---

## 8. Known Limitations & Production Deployment Considerations

1. **Email / SMS Dispatch**: Order confirmation and shipping update notifications are logged in status history and returned via REST APIs; transactional email delivery (e.g. SendGrid or AWS SES) requires plugging in an SMTP provider.
2. **Currency Precision**: Currency handling is configured for Indian Rupees (INR) and calculated strictly in integer paise (`₹1 = 100 paise`). Multi-currency conversion requires integrating an exchange rate provider.
3. **MongoDB Replica Set for Transactions**: True multi-document ACID transactions require a MongoDB replica set deployment (such as MongoDB Atlas). On standalone local MongoDB instances, the platform automatically falls back to atomic `$inc` updates with compensating rollback logic.
