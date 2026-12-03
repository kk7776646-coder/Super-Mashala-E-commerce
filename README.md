# Super Mashala & Dry Fruits — Internal Business & Technical Documentation

> **Private Internal Business Documentation**  
> Wholesale B2B Spices & Dry Fruits E-Commerce Web Application  
> Service Region: Ulhasnagar-05, Thane, Mumbai, Maharashtra (`421005`) | Wholesale Helpline: `+91 9527898176`

This repository contains the complete frontend storefront, customer ordering portal, owner administration dashboard, backend API, and database migration scripts for **Super Mashala & Dry Fruits**. This document serves as the authoritative technical reference for maintaining, operating, and troubleshooting the application.

---

## Table of Contents

- [A. Project Overview](#a-project-overview)
- [B. Application Features](#b-application-features)
- [C. Technology Stack](#c-technology-stack)
- [D. System Architecture](#d-system-architecture)
- [E. Actual Project Structure](#e-actual-project-structure)
- [F. Database Documentation](#f-database-documentation)
- [G. Authentication & Security](#g-authentication--security)
- [H. Order & Payment Workflow](#h-order--payment-workflow)
- [I. API Documentation](#i-api-documentation)
- [J. Environment Variables](#j-environment-variables)
- [K. Deployment Documentation](#k-deployment-documentation)
- [L. Maintenance & Troubleshooting](#l-maintenance--troubleshooting)
- [M. Backup & Operational Safety](#m-backup--operational-safety)

---

## A. Project Overview

**Super Mashala & Dry Fruits** is a business-owned wholesale e-commerce platform built for local grocery and kirana shopkeepers to browse packet-based spice inventories at transparent fixed wholesale rates and place Cash on Delivery (COD) replenishment orders directly with the business owner.

### Core Business Rules Reflected in Code

1. **Cash on Delivery (COD) Only**: Online payment gateways, UPI verification flows, and webhooks are disabled (`HTTP 410 Gone`). All accepted orders are created with `payment_method = 'COD'` and `payment_status = 'pending'` until physical cash collection is marked `paid` by an authorized administrator.
2. **No Credit / Udhaar Tracking**: No credit-line workflow exists; admin metrics report `outstandingUdhaar: 0.0`.
3. **Free Delivery Threshold**: Delivery is free (`₹0`) for orders with subtotal `>= ₹1,000`, and `₹50` for orders below `₹1,000` (enforced both in frontend cart calculation and backend `POST /api/orders`).
4. **Strict Separation Between Customers and Owner/Admin**: Customers authenticate via Email/Password or Google OAuth, while the Owner Dashboard is protected by passwordless Supabase Email OTP and server-side verification against `public.admin`.

---

## B. Application Features

### 1. Customer-Facing Storefront
- **Navigation & Live Search** (`frontend/src/components/common/Navbar.jsx`): Sticky header with category shortcuts (`Home`, `All Products`, `Masala`, `Dry Fruits`, `About Us`, `Contact`), live search dropdown powered by `filterCatalogProducts`, order history badge count, cart badge count, and authenticated customer avatar (`UserAvatar.jsx`).
- **Category & Catalog Browsing** (`CategorySection.jsx`, `BestSellersSection.jsx`, `ProductCard.jsx`, `QuickViewModal.jsx`):
  - **Active Categories (15 Seeded Products)**:
    - `Masala Powder` (`cat_masala_powder`): 2 products (Garam Masala, Sabji Masala)
    - `Whole Spices` (`cat_whole_spices`): 10 products (Kafur, Rai, Jira, Methi, Saunf, Ajwain, Panchforan, Tej Patta, Kali Mirch, Laung)
    - `Premium Spices` (`cat_premium_spices`): 3 products (Elaichi, Khas Khas, Badi Elaichi)
    - `Dry Fruits` (`cat_dry_fruits`): Listed as **Coming Soon** (`0` seeded products in runtime `INITIAL_PRODUCTS` and `session.py` seeds).
  - **Packet Details**: Fixed wholesale packet pricing, packet counts (`10` / `12` pieces per packet or weight), available stock indicator, quick-view modal, and jump-to-product highlight animation from search.
- **Direct Contact**: Floating WhatsApp quick-inquiry button (`WhatsAppButton.jsx`) and footer business contact information.

### 2. Customer Cart, Checkout & Order History
- **Per-User Cart** (`frontend/src/context/CartContext.jsx`, `CartDrawer.jsx`):
  - Strictly requires a logged-in customer (`sm_cart_<userId>` in `localStorage`). Logging out clears active cart state.
  - Enforces stock ceilings per product, live quantity increment/decrement, subtotal calculation, and ₹1,000 free-delivery indicator.
- **Checkout** (`frontend/src/components/checkout/CheckoutModal.jsx`):
  - Pre-fills Store Name, Proprietor Name, Mobile/WhatsApp Number, and Delivery Address from the authenticated customer's profile.
  - Syncs updated delivery details back to the customer's Supabase metadata and database profile (`updateProfile`).
  - Displays Cash on Delivery (COD) as the sole payment option and transitions to an order confirmation screen with **Pay on Delivery (Pending)** status.
- **Order History & PDF Invoices** (`OrderHistoryModal.jsx`, `OrderInvoiceModal.jsx`):
  - Displays authenticated customer orders, 5-step progress tracker (`Order Placed` → `Confirmed` → `Packing` → `Out for Delivery` → `Delivered`), **1-Click Reorder** back into the cart, and client-side A4 PDF invoice download (`SuperMashala_Invoice_<orderId>.pdf`) via `html2canvas` + `jsPDF`, recording print counts via `POST /api/invoices/record-print`.

### 3. Owner / Admin Dashboard
Accessible from the footer (`Owner Login` / `Management Portal`) after OTP authorization (`frontend/src/pages/admin/AdminDashboard.jsx`):
- **Overview Tab**: Real-time counts for total orders, pending orders, paid revenue (`payment_status` in `paid`/`completed`), registered customer count, and low-stock alert banner (`stock <= 15`).
- **Orders Tab**: Search by Order ID, shop name, proprietor name, or phone; filter by fulfillment status; advance order status (`Order Placed`, `Confirmed`, `Packing`, `Out for Delivery`, `Delivered`, `Cancelled`); toggle COD payment status (`pending` ↔ `paid`); view/download invoice PDFs; delete individual orders or clear cancelled/all orders.
- **Products Tab**: Create new products (`POST /api/products`) and edit existing products (`PATCH /api/products`) including name, category, packet price, pieces/weight packaging, stock quantity, active status, description, and product image.
- **Inventory Tab**: Stock overview highlighting low-stock SKUs (`<= 15` packets) with quick stock adjustments.
- **Customers Tab**: Aggregated directory of ordering retail partners derived from real order records (shop name, proprietor, phone, address, order count, total spend).
- **Reports Tab**: Order fulfillment and COD revenue summaries derived from live orders.

### 4. Product Image Handling
- **Centralized Static Registry** (`frontend/src/constants/productImages.js`): Maps seeded product/category IDs and brand logos to static files under `frontend/public/assets/...` with an SVG fallback (`/assets/icons/spice-icon.svg`).
- **Interactive Canvas Uploader** (`frontend/src/components/admin/ProductImageUploader.jsx`): Allows the owner to upload JPG/PNG/WebP photos from disk, zoom, pan, rotate in 90° steps, toggle contain/cover framing, and export a `600×600` JPEG Data URL (`data:image/jpeg;base64,...`) stored directly in the product's `image_path` column—no external object storage bucket is used.

### 5. Authentication
- **Customer Authentication**: Email/password registration and sign-in, Google OAuth sign-in, avatar display from Google OAuth metadata (`avatar_url`, `picture`), profile editing, Forgot Password email link, Password Recovery view (`/#recovery`), and authenticated Change Password (`AuthModal.jsx` + `AuthContext.jsx`).
- **Owner/Admin Authentication**: Passwordless 6-digit Email OTP flow (`AdminLoginModal.jsx`) strictly isolated from customer sessions, verified via `@supabase/supabase-js` and authorized server-side against `public.admin`.

### 6. Payment Functionality
- **Cash on Delivery Only**: Implemented end-to-end across `CheckoutModal.jsx`, `OrderContext.jsx`, `AdminDashboard.jsx`, and `backend/app/api/endpoints.py`. Legacy payment endpoints return `HTTP 410 Gone`.

---

## C. Technology Stack

| Layer | Technologies & Libraries (Verified in Repository) |
| --- | --- |
| **Frontend Core** | React `^19.3.1`, Vite `^5.4.11`, Tailwind CSS `^3.4.17`, PostCSS `^8.5.33`, Autoprefixer `^10.7.0` |
| **Frontend Auth & UI Libraries** | `@supabase/supabase-js` `^2.119.2`, `lucide-react` `^1.80.0`, `gsap` `^3.15.1`, `canvas-confetti` `^1.9.4`, `jspdf` `^4.2.1`, `html2canvas` `^1.4.1`, `clsx`, `tailwind-merge` *(Note: `@react-oauth/google` is listed in `package.json` but not used in `src/`)* |
| **Frontend Tooling** | `oxlint` `^1.90.0`, `@vitejs/plugin-react` `4.3.4` |
| **Backend API** | Python `3.12.8`, FastAPI `0.115.6`, Uvicorn `0.34.0`, Pydantic `2.10.4`, Pydantic Settings `2.7.0` |
| **Backend Auth, HTTP & DB Drivers** | `python-jose[cryptography]` `3.3.0`, `httpx` `0.28.1`, `python-dotenv` `1.0.1`, `python-multipart` `0.0.20`, `psycopg2-binary` `>=2.9.9`, `passlib[bcrypt]` `1.7.4` |
| **Database & Auth Services** | Supabase Auth (GoTrue), Supabase PostgREST (`public.admin`, `public.profiles`), SQLite (`backend/super_mashala.db` default when `DATABASE_URL` is unset) or PostgreSQL (`DATABASE_URL` pool) |
| **Hosting & Runtime** | Render Web Service (`render.yaml` backend deployment) and Vite static frontend bundle (`dist/`) |

---

## D. System Architecture

The platform separates browser UI state, Supabase identity management, and business data persistence:

1. **Customer Browser ↔ Supabase Auth**: Customer login, registration, Google OAuth, and password recovery talk directly to Supabase Auth via the `supabase` client (`persistSession: true`).
2. **Customer Browser ↔ Backend API**: Authenticated order creation, order retrieval, profile sync, password verification/updates, and catalog fetches go to the FastAPI backend (`API_BASE`) with `Authorization: Bearer <customer_jwt>`.
3. **Owner Browser ↔ Isolated `supabaseAdmin` Client + Backend API**:
   - Step 1: Frontend calls `POST /api/admin/auth/otp/precheck` so the backend verifies `public.admin` membership and rate limits before any email is triggered.
   - Step 2: Frontend invokes `supabaseAdmin.auth.signInWithOtp` (`shouldCreateUser: false`) and `supabaseAdmin.auth.verifyOtp` (`type: 'email'`) using an isolated in-memory client (`persistSession: false`) so customer `localStorage` sessions remain untouched.
   - Step 3: Frontend sends the resulting Supabase JWT to `POST /api/admin/auth/otp/authorize`; the backend verifies the JWT signature and checks `public.admin.auth_user_id == sub` and `is_active = true`.
4. **Backend API Storage**:
   - Admin access control and customer Supabase profile sync query Supabase PostgREST (`/rest/v1/admin`, `/rest/v1/profiles`) using `SUPABASE_SERVICE_ROLE_KEY` (with read-only admin self-select fallback via `user_access_token` when RLS permits).
   - Product catalog, orders, order line items, and invoice print counts use `db_wrapper` (`backend/app/database/session.py`), which connects to PostgreSQL if `DATABASE_URL` is provided or SQLite (`backend/super_mashala.db`) otherwise.

```mermaid
flowchart TD
    CustomerBrowser["Customer Browser (React SPA)"] -->|"Email, Google OAuth, Password Reset"| SupabaseClient["supabase JS Client (persistSession: true)"]
    OwnerBrowser["Owner Browser (AdminLoginModal)"] -->|"1. Email Precheck"| FastAPI["FastAPI Backend (backend/app/main.py)"]
    OwnerBrowser -->|"2. signInWithOtp & verifyOtp"| SupabaseAdminClient["supabaseAdmin JS Client (persistSession: false)"]
    SupabaseClient -->|"GoTrue Auth API"| SupabaseAuth["Supabase Auth (auth.users + JWKS)"]
    SupabaseAdminClient -->|"GoTrue Auth API"| SupabaseAuth
    OwnerBrowser -->|"3. POST /api/admin/auth/otp/authorize"| FastAPI
    CustomerBrowser -->|"Bearer JWT (Orders, Profile, Password)"| FastAPI
    FastAPI -->|"JWKS / HS256 / /auth/v1/user"| SupabaseAuth
    FastAPI -->|"Service Role PostgREST (admin, profiles)"| SupabaseREST["Supabase PostgREST & Postgres"]
    FastAPI -->|"DATABASE_URL Set"| AppPostgres["PostgreSQL (psycopg2 Threaded Pool)"]
    FastAPI -->|"DATABASE_URL Unset (Default)"| AppSQLite["Local SQLite (backend/super_mashala.db)"]
```

---

## E. Actual Project Structure

Only directories and files verified in the repository are listed below:

```text
Super-Mashala-E-commerce-main/
├── .env.example                      # Root environment variable template
├── .gitignore                        # Ignores node_modules, dist, venv, *.db, .env
├── .python-version                   # Python runtime marker
├── main.py                           # Root ASGI wrapper importing backend.app.main:app
├── README.md                         # Internal business & technical documentation
├── render.yaml                       # Render Web Service deployment blueprint
├── requirements.txt                  # Root Python dependency manifest for Render
├── runtime.txt                       # Python version pin (python-3.12.8)
├── check_logo_quality.py             # Offline logo image inspection helper script
├── create_horizontal_logo.py         # Offline horizontal logo generator script
├── crop_text.py                      # Offline logo asset cropping script
├── extract_symbol.py                 # Offline logo symbol extraction script
├── restore_unified_logo.py           # Offline logo compositing script
├── generate_packet_mockups.ps1       # PowerShell helper script for product mockup assets
├── backend/
│   ├── .env.example                  # Backend-specific environment variable template
│   ├── .python-version               # Backend Python version marker
│   ├── requirements.txt              # Backend Python dependencies (mirrors root)
│   ├── runtime.txt                   # Backend Python runtime pin
│   ├── server_standalone.py          # Legacy zero-dependency stdlib server (not used in Render)
│   ├── test_catalogue_suite.py       # Catalogue verification script
│   ├── database/
│   │   └── schema.sql                # Backend copy of initial PostgreSQL DDL
│   └── app/
│       ├── main.py                   # Active FastAPI application, CORS, /health endpoints
│       ├── api/
│       │   └── endpoints.py          # All REST routes (/auth, /admin/auth, /products, /orders, etc.)
│       ├── core/
│       │   ├── config.py             # Settings loader (.env + environment variables)
│       │   └── security.py           # Supabase Auth REST wrappers, JWT/JWKS verification, RLS admin checks
│       ├── database/
│       │   └── session.py            # SQLite/PostgreSQL pool, schema auto-init, 15-product seed data
│       └── schemas/
│           └── all_schemas.py        # Pydantic request payload schemas
├── database/
│   ├── schema.sql                    # Initial full PostgreSQL schema (legacy reference DDL)
│   ├── seed.sql                      # Legacy category/product/variant SQL seed script
│   └── supabase_auth_migration.sql   # Active idempotent Supabase migration (public.admin, public.profiles, RLS, triggers)
├── docs/
│   ├── deployment.md                 # Earlier deployment guide (note: references legacy settings)
│   └── setup.md                      # Earlier local setup notes
└── frontend/
    ├── index.html                    # HTML entry point & Google Fonts links
    ├── package.json                  # Frontend dependencies & scripts (dev, build, lint, preview)
    ├── tailwind.config.js            # Brand color tokens (cream, primary maroon, secondary brown, gold, muted)
    ├── vite.config.js                # Vite configuration (@vitejs/plugin-react)
    ├── public/
    │   └── assets/                   # Static brand logos, packaging sample, spice icons, and product photos
    └── src/
        ├── App.jsx                   # Root layout, scroll-spy, modal orchestration, search highlight navigation
        ├── main.jsx                  # React root mount
        ├── config/
        │   ├── api.js                # API_BASE resolution (VITE_API_URL -> localhost:8000 or Render URL)
        │   └── supabase.js           # Dual Supabase clients: `supabase` (customer) and `supabaseAdmin` (OTP)
        ├── constants/
        │   └── productImages.js      # Centralized static image & fallback registry
        ├── context/
        │   ├── AuthContext.jsx       # Customer & Admin auth state, OTP flows, OAuth, password recovery
        │   ├── CartContext.jsx       # Per-user cart persistence, ₹1,000 free-delivery logic
        │   └── OrderContext.jsx      # Product & order API synchronization, COD order submission, admin CRUD
        ├── data/
        │   ├── categoriesData.js     # Client fallback category definitions
        │   └── productsData.js       # Client fallback 15-product wholesale catalog
        ├── pages/
        │   └── admin/
        │       └── AdminDashboard.jsx # 6-tab Owner Operations Dashboard & invoice/delete modals
        └── components/
            ├── admin/
            │   └── ProductImageUploader.jsx # Client-side 600x600 canvas crop/rotate/JPEG Data URL uploader
            ├── auth/
            │   ├── AdminLoginModal.jsx      # Passwordless Owner Login (Email + 6-digit OTP + timers)
            │   └── AuthModal.jsx            # Customer Sign In, Register, Forgot/Reset Password & Account Security
            ├── cart/
            │   └── CartDrawer.jsx           # Slide-out shopping cart drawer
            ├── checkout/
            │   └── CheckoutModal.jsx        # Delivery details verification & COD-only order placement
            ├── common/                      # AnnouncementBar, BrandLogo, Footer, Navbar, Toast, UserAvatar, WhatsAppButton
            ├── home/                        # BestSellersSection, BrandStorySection, CategorySection, FeatureRibbon, HeroSection, PackagingSampleSection, ProductCard, QuickViewModal
            └── orders/
                ├── OrderHistoryModal.jsx    # Customer order tracking & 1-click reorder
                └── OrderInvoiceModal.jsx    # Printable/downloadable A4 PDF wholesale invoice
```

---

## F. Database Documentation

The application currently interacts with **two database scopes**:
1. **Live Supabase PostgreSQL (`public.admin`, `public.profiles`)** — accessed via Supabase Auth triggers and PostgREST (`/rest/v1/`).
2. **Backend Application Database (`backend/app/database/session.py`)** — runs against PostgreSQL (`DATABASE_URL`) when configured, or local SQLite (`backend/super_mashala.db`) when `DATABASE_URL` is unset.

### 1. Live Supabase Tables (Verified via PostgREST + `database/supabase_auth_migration.sql`)

| Table | Purpose | Important Columns | Keys & Constraints | RLS Policies |
| --- | --- | --- | --- | --- |
| `public.admin` | Authorizes active Owner/Admin accounts for Email OTP and protected APIs. | `id` (UUID), `auth_user_id` (UUID), `email` (TEXT), `full_name` (TEXT, added in migration), `is_active` (BOOLEAN), `created_at` (TIMESTAMPTZ) | PK `id`; `UNIQUE (auth_user_id)`; `UNIQUE (email)`; FK `auth_user_id` → `auth.users(id)` (`ON DELETE CASCADE`) | RLS enabled; `REVOKE ALL` from `PUBLIC, anon, authenticated` + `GRANT SELECT` to `authenticated` + `GRANT ALL` to `service_role`. Policy `"Admins can view own active admin record"` (`FOR SELECT TO authenticated USING (auth.uid() = auth_user_id AND is_active = TRUE)`). |
| `public.profiles` | Stores customer profile details synced from Supabase Auth & checkout/profile edits. | Live columns observed: `id` (UUID), `full_name` (TEXT), `email` (TEXT), `phone` (TEXT), `business_name` (TEXT), `address` (TEXT), `role` (TEXT, default `'customer'`), `created_at` (TIMESTAMPTZ), `updated_at` (TIMESTAMPTZ); migration also ensures `avatar_url` (TEXT). | PK/FK `id` → `auth.users(id)` (`ON DELETE CASCADE`); `UNIQUE (email)`; `CHECK (role = 'customer')`. Note: `enforce_profile_invariants` trigger prevents `role` & `id` mutation. | RLS enabled; `GRANT SELECT, INSERT, UPDATE` to `authenticated`; customers can read/insert/update only where `auth.uid() = id` and `role = 'customer'`, and inserts are blocked if `auth.uid()` exists in `public.admin`. |

- **Supabase Auth Trigger**: `on_auth_user_created_customer_profile` runs `public.handle_new_customer_user()` after `INSERT ON auth.users`. It skips accounts present in `public.admin` and automatically inserts/updates `public.profiles` with `role = 'customer'` for retail buyers.

### 2. Backend Application Tables (`backend/app/database/session.py`)

When `session.py` initializes SQLite (`super_mashala.db`) or PostgreSQL (`DATABASE_URL`), it creates and manages:

| Table | Purpose | Key Columns & Relationships |
| --- | --- | --- |
| `categories` | Wholesale spice/dry-fruit categories. | `id` (PK), `category_name`, `slug` (UNIQUE), `description`, `image_path`, `display_order`, `is_active` |
| `products` | Active catalog items, rates, packaging & stock. | `id` (PK), `product_name`, `slug` (UNIQUE), `category_id` (FK → `categories.id`), `description`, `packet_price`, `selling_unit`, `packet_size`, `pieces_per_packet`, `packet_weight`, `image_path` (path or JPEG Data URL), `stock_quantity`, `is_active`, `created_at`, `updated_at` |
| `product_variants` | Optional variant schema created at init (not actively queried by current endpoints). | `id` (PK), `product_id` (FK → `products.id`), `variant_name`, `pieces_per_packet`, `packet_weight`, `packet_price`, `stock_quantity`, `is_active` |
| `inventory` | Legacy stock tracking table (current stock decrements update `products.stock_quantity` directly). | `variant_id` (PK, FK → `product_variants.id`), `stock_quantity`, `low_stock_threshold`, `updated_at` |
| `profiles` | Backend mirror of customer delivery/store details keyed by Supabase user UUID. | `id` (PK), `full_name`, `shop_name`, `mobile_number` (UNIQUE), `email` (UNIQUE), `google_id`, `avatar_url`, `delivery_address`, `city`, `area_locality`, `role`, `created_at` |
| `orders` | COD wholesale orders. | `id` (PK), `order_number` (UNIQUE), `customer_id` (Supabase `sub`), `customer_name`, `shop_name`, `contact_number`, `delivery_address`, `subtotal`, `subtotal_amount`, `delivery_fee`, `total_amount`, `payment_method` (`'COD'`), `payment_status` (`'pending'` / `'paid'`), `status` / `order_status`, `payment_verified_at`, `notes`, `created_at`, `updated_at` |
| `order_items` | Historical price/name snapshots for ordered items. | `id` (PK), `order_id` (FK → `orders.id`), `product_id` (FK → `products.id`), `variant_id`, `product_name_snapshot`, `packet_price_snapshot`, `quantity`, `packet_quantity`, `pieces_per_packet_snapshot`, `packet_weight_snapshot`, `item_total`, `line_total`, `image_url` |
| `invoices` | Invoice metadata and duplicate print count tracking. | `id` (PK), `order_id` (UNIQUE FK → `orders.id`), `invoice_number` (UNIQUE), `print_count`, `last_printed_at` |
| `payments` | Legacy payments table (online payment creation/verification disabled; kept intact for historical cleanup on order delete). | `id` (PK), `order_id` (FK → `orders.id`), `customer_id`, `amount`, `payment_method`, `transaction_id`, `payment_status` |
| `admin_allowlist` | Legacy SQLite/Postgres identity reference table (all active `password` values cleared on startup; **runtime admin authorization uses Supabase `public.admin`, not `admin_allowlist`**). | `email` (PK), `phone`, `name`, `password_hash`, `authorized_by`, `created_at` |

> **Important Schema Note**: `database/schema.sql` and `database/seed.sql` contain an earlier standalone PostgreSQL DDL (`admin_allowlist`, `addresses`, `payments` with `UPI` enum) that has **not** been applied to the active Supabase database (`GET /rest/v1/` confirms only `public.admin` and `public.profiles` exist on Supabase). Always use `database/supabase_auth_migration.sql` for Supabase Auth & RLS maintenance.

---

## G. Authentication & Security

The codebase strictly distinguishes **Authentication** (verifying who the user is via Supabase Auth tokens) from **Authorization** (deciding what that verified user can access via server-side database checks).

### 1. Customer Authentication
- **Email & Password** (`AuthContext.jsx`): Uses `supabase.auth.signUp()` and `supabase.auth.signInWithPassword()`. Minimum 6-character password enforced on signup and password update.
- **Google OAuth**: Uses `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })`. Google profile images are extracted safely across `user_metadata` and `identities` (`avatar_url`, `picture`, `photoURL`, `profile_image`) only if HTTP/HTTPS (`extractSafeAvatarUrl`).
- **Forgot Password & Recovery**: `resetPassword` calls `supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/#recovery` })`. Clicking a valid email link triggers the `PASSWORD_RECOVERY` auth event and opens the password-update view (`supabase.auth.updateUser({ password })`); invalid/expired URL error parameters (`error_code=otp_expired`) are parsed cleanly on load (`parseInitialUrlAuthState`) and redirect the user to request a new link.
- **Authenticated Password Change**: Customer calls `POST /api/auth/change-password` (`backend/app/api/endpoints.py`), which verifies the customer's Bearer JWT, verifies the current password via Supabase Auth `/token` when an email/phone password provider is attached, and updates the password via Supabase `/auth/v1/user` (`PUT`).

### 2. Owner / Admin Email OTP Authentication & Authorization
1. **Isolated Client**: `frontend/src/config/supabase.js` creates `supabaseAdmin` with the exact same `supabaseUrl` and `supabaseAnonKey`, but disables session persistence (`persistSession: false`, `autoRefreshToken: false`, `detectSessionInUrl: false`) so admin OTP state cannot collide with customer sessions.
2. **Pre-Send Validation (`POST /api/admin/auth/otp/precheck`)**:
   - Rejects non-admin emails (`HTTP 403`) before any OTP is triggered.
   - Verifies `public.admin.is_active == True`, non-empty `auth_user_id`, and confirms via Supabase Admin API (`supabase_admin_user_exists`) that `auth_user_id` exists in `auth.users` and matches the email.
   - Checks in-memory cooldown (`60` seconds between sends) and send window (`5` sends per `15` minutes per email).
3. **Sending OTP**: Frontend calls `supabaseAdmin.auth.signInWithOtp({ email: cleanEmail, options: { shouldCreateUser: false } })`, preventing unauthorized user creation.
4. **Verifying OTP**: Frontend normalizes inputs and calls `supabaseAdmin.auth.verifyOtp({ email: cleanEmail, token: cleanOtp, type: 'email' })`. Synchronous `useRef` locks prevent double submissions, and `AdminLoginModal.jsx` clears any prior OTP input whenever a fresh code is sent.
5. **Server-Side Admin Authorization (`POST /api/admin/auth/otp/authorize`)**:
   - Frontend never self-promotes via `role` or `localStorage`. It sends `{ accessToken, refreshToken, expiresAt }` to `POST /api/admin/auth/otp/authorize`.
   - Backend validates the JWT signature via `verify_supabase_token` (asymmetric JWKS `ES256`/`RS256`/`EdDSA`, symmetric `HS256` if `JWT_SECRET_KEY` is configured, or `/auth/v1/user` fallback).
   - Backend queries `public.admin` via `supabase_get_admin_record` and rejects with `HTTP 403` + revokes the session token (`supabase_logout_token`) unless `is_active is True`, `auth_user_id == sub`, and `email == verified_email`.
   - All admin API endpoints depend on `Depends(get_current_admin)` (`X-Admin-Token` or `Authorization: Bearer`).

### 3. Legacy Routes Explicitly Disabled
All legacy password/OAuth/reset admin endpoints (`/api/admin/auth/login`, `/google`, `/change-password`, `/otp/reset-password`, `/recover`, `/reset-password`) and legacy customer local auth routes (`/api/auth/register`, `/login`, `/google`) return `HTTP 410 Gone`.

---

## H. Order & Payment Workflow

Only **Cash on Delivery (COD)** is supported:

```mermaid
flowchart LR
    A["1. Customer Places Order (POST /api/orders)"] -->|"Validates Stock + Computes Fee (₹0 >= ₹1,000, else ₹50)"| B["2. Persisted: payment_method='COD', payment_status='pending', status='Order Placed'"]
    B -->|"Admin Updates Fulfillment (PATCH /api/orders/{id})"| C["3. Confirmed -> Packing -> Out for Delivery -> Delivered (or Cancelled)"]
    C -->|"Cash Collected Physically at Store Delivery"| D["4. Admin Marks payment_status='paid' (stamps payment_verified_at)"]
```

1. **Order Placement**: Authenticated customer submits cart items (`CheckoutModal.jsx` → `OrderContext.placeOrder` → `POST /api/orders`). Backend derives `customer_id` strictly from the verified Supabase JWT (`current_user`), verifies available `products.stock_quantity`, rejects any `paymentMethod` other than `COD` / `Cash on Delivery` / `cash` (`400 Bad Request`), inserts `orders` with `payment_method = 'COD'` and `payment_status = 'pending'`, saves immutable rate/name snapshots in `order_items`, decrements `products.stock_quantity`, and creates an initial `invoices` row.
2. **Order Processing & Delivery**: Owner updates `status` (`Order Placed` → `Confirmed` → `Packing` → `Out for Delivery` → `Delivered` or `Cancelled`) via `PATCH /api/orders/{order_id}`. Customers cannot call `PATCH` (`403 Forbidden`).
3. **COD Collection**: After receiving cash on delivery, the owner toggles payment status from `pending` to `paid` in the Admin Dashboard (`PATCH /api/orders/{order_id}` with `{ payment_status: "paid" }`), which sets `payment_verified_at = CURRENT_TIMESTAMP`. Allowed backend values are strictly `'pending'` and `'paid'`.
4. **Disabled Online Payment Endpoints**: `POST /api/payments/verify`, `GET /api/payments/status/{order_id}`, and `POST /api/payments/webhook` return `HTTP 410 Gone`.

---

## I. API Documentation

Base router prefix in `backend/app/main.py`: `/api`. Interactive docs are exposed by FastAPI at `/docs` and `/redoc`.

### Health & Root

| Method | Route | Purpose | Auth |
| --- | --- | --- | --- |
| `GET` | `/` | Returns brand identity, contact number, status, and API version. | Public |
| `GET` | `/health`, `/api/health` | Verifies active DB connection (`PostgreSQL` or `SQLite (Persistent)`) and Supabase Auth health. | Public |

### Customer Auth & Profile

| Method | Route | Purpose | Auth | Request / Behavior |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/change-password` | Update authenticated customer's Supabase password. | Customer Bearer (`get_current_user`) | Body: `{ currentPassword, newPassword }`. Validates current password if email/phone provider exists; updates via `/auth/v1/user`. |
| `GET` | `/api/auth/profile` | Fetch persisted customer profile (merged Supabase `public.profiles` + app DB `profiles`). | Customer Bearer (`get_current_user`) | Rejects (`403`) if account belongs to `public.admin`. |
| `POST` | `/api/auth/sync-profile` | Sync authenticated customer profile to app DB and Supabase `public.profiles`. | Customer Bearer (`get_current_user`) | Body (`ProfileSyncPayload`): `fullName`, `shopName`, `mobileNumber`, `deliveryAddress`, `city`, `areaLocality`, `avatarUrl`. |
| `POST` | `/api/auth/register`, `/api/auth/login`, `/api/auth/google` | Legacy local auth routes. | N/A | Always returns `410 Gone`. |

### Owner / Admin OTP & Session

| Method | Route | Purpose | Auth | Request / Behavior |
| --- | --- | --- | --- | --- |
| `POST` | `/api/admin/auth/otp/precheck` | Validate active `public.admin` status, `auth.users` UUID match, and OTP cooldown/rate limits before SDK `signInWithOtp`. | Public (validated against `public.admin`) | Body: `{ email }`. Returns `200` with `{ authorized: true, cooldownSeconds: 60, expiresInSeconds: 300 }`, `403` if non-admin/mismatched UUID, `429` on rate limit, `503` if service-role key missing. |
| `POST` | `/api/admin/auth/otp/send` | Validate admin & send 6-digit OTP via Supabase `/auth/v1/otp` (`create_user=False`). | Public (validated against `public.admin`) | Body: `{ email }`. Activates 60s resend cooldown; surfaces Supabase delivery errors. |
| `POST` | `/api/admin/auth/otp/verify` | Verify 6-digit OTP via Supabase `/auth/v1/verify` (`type='email'`) and check `public.admin`. | Public (OTP + `public.admin`) | Body: `{ email, token \| otp }`. Returns `200` with `sessionToken`, `refreshToken`, `admin`; logs & surfaces Supabase verification errors; locks after 6 failed attempts / 5m. |
| `POST` | `/api/admin/auth/otp/authorize` | Authorize an already-verified `supabaseAdmin.auth.verifyOtp` session against `public.admin` by UUID + `is_active`. | Supabase JWT in body | Body: `{ accessToken, refreshToken, expiresAt }`. Returns verified `admin` session or revokes token (`403`). |
| `POST` | `/api/admin/auth/refresh` | Refresh Supabase admin access token and re-verify `public.admin`. | Refresh token | Body: `{ refreshToken }`. |
| `GET` | `/api/admin/auth/session` | Validate current admin token against Supabase JWT + `public.admin`. | Admin (`get_current_admin`) | Header: `X-Admin-Token` or `Authorization: Bearer`. |
| `POST` | `/api/admin/auth/logout` | Revoke admin token locally and on Supabase Auth. | Admin token | Header: `X-Admin-Token` or `Authorization: Bearer`. |
| `POST` | `/api/admin/auth/login`, `/google`, `/change-password`, `/otp/reset-password`, `/recover`, `/reset-password` | Legacy admin auth routes. | N/A | Always returns `410 Gone`. |

### Catalog, Orders, Invoices & Metrics

| Method | Route | Purpose | Auth | Request / Behavior |
| --- | --- | --- | --- | --- |
| `GET` | `/api/categories` | List active categories with live active product counts. | Public | Ordered by `display_order ASC`. |
| `GET` | `/api/products` | List all products joined with category names. | Public | Ordered by category priority and `packet_price ASC`. |
| `POST` | `/api/products` | Create a new product. | Admin (`get_current_admin`) | Body (`ProductCreate`): `name`, `categoryId`, `packetPrice`/`price`, `piecesPerPacket`, `packetWeight`, `stock`, `image`, `description`, `sellingUnit`, `isActive`. |
| `PATCH`, `PUT` | `/api/products`, `/api/products/{prod_id}` | Update product details, pricing, stock, image, or active flag. | Admin (`get_current_admin`) | Body (`ProductUpdate`). |
| `POST` | `/api/orders` | Place a new COD wholesale order with atomic stock checks & item snapshots. | Customer (`get_current_user`) | Body (`OrderCreatePayload`). Rejects empty cart (`400`), insufficient stock (`400`), or non-COD `paymentMethod` (`400`). |
| `GET` | `/api/orders` | List orders (`admin_user` sees all or filters by `customer_id`; `current_user` sees only own orders). | Customer or Admin (`401` otherwise) | Returns hydrated orders with `items` and `invoicePrintCount`. |
| `GET` | `/api/orders/{order_id}` | Fetch single order by `id` or `order_number`. | Customer (own order only) or Admin | Returns `403` if customer queries another customer's order. |
| `PATCH`, `PUT` | `/api/orders/{order_id}` | Update order fulfillment status and/or COD `payment_status` (`'pending'` \| `'paid'`). | Admin (`get_current_admin`) | Setting `'paid'` stamps `payment_verified_at`. |
| `DELETE` | `/api/orders/{order_id}` | Cascade-delete a single order (`payments`, `invoices`, `order_items`, `orders`). | Admin (`get_current_admin`) | Returns `404` if order not found. |
| `DELETE` | `/api/orders?scope=all\|cancelled` | Clear all orders or only cancelled orders. | Admin (`get_current_admin`) | Query `scope` (`'all'` default or `'cancelled'`). |
| `POST`, `GET` | `/api/payments/verify`, `/api/payments/status/{order_id}`, `/api/payments/webhook` | Disabled online payment routes. | N/A | Always returns `410 Gone`. |
| `POST` | `/api/invoices/record-print` | Increment invoice print counter (`print_count`) for duplicate tracking. | Unauthenticated | Body: `{ orderId }`. |
| `GET` | `/api/admin/metrics` | Compute dashboard KPIs (`totalOrders`, `pendingOrders`, `deliveredOrders`, `totalRevenue`, `totalCustomers`, `lowStockCount`, `outstandingUdhaar`). | Admin (`get_current_admin`) | Counts paid orders (`payment_status` in `completed`/`paid`) toward `totalRevenue`. |

---

## J. Environment Variables

> **Security Rule**: Never commit `.env` files, service-role keys, or JWT secrets to GitHub. Keep server-only keys strictly in Render Environment Variables or a gitignored local `.env`.

### Frontend Variables (`frontend/src/config/`)

| Variable | Purpose | Where Configured | Scope |
| --- | --- | --- | --- |
| `VITE_API_URL` | Backend base URL without `/api` suffix (defaults to `http://localhost:8000` on `localhost`/`127.0.0.1`, or `https://super-mashala-e-commerce.onrender.com` in production builds). | Vite build / hosting env (`.env.local`, hosting dashboard) | Frontend-safe |
| `VITE_SUPABASE_URL` | Supabase project URL used by both `supabase` and `supabaseAdmin` clients. | Vite build / hosting env | Frontend-safe |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable/anon key used by both `supabase` and `supabaseAdmin` clients. | Vite build / hosting env | Frontend-safe (public key; RLS enforced) |

*(Note: `docs/deployment.md` references `VITE_API_BASE_URL`, which is outdated—the actual frontend code in `frontend/src/config/api.js` reads `VITE_API_URL`.)*

### Backend Variables (`backend/app/core/config.py`)

| Variable | Purpose | Where Configured | Scope |
| --- | --- | --- | --- |
| `SUPABASE_URL` | Supabase Auth & PostgREST base URL. | Render Environment / local `.env` | Server-safe (also public) |
| `SUPABASE_ANON_KEY` | Supabase publishable/anon key for GoTrue Auth requests. | Render Environment / local `.env` | Server-safe (also public) |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged Supabase secret key required for `public.admin` lookups, `supabase_admin_user_exists`, and `public.profiles` sync. Also checks aliases `SUPABASE_SECRET_KEY` and `SERVICE_ROLE_KEY`. | Render Environment / local `.env` | **SERVER-ONLY SECRET** |
| `JWT_SECRET_KEY` | Optional symmetric HS256 secret fallback for verifying Supabase JWTs if an HS256 token is issued (asymmetric `ES256`/`RS256` tokens verify via Supabase JWKS automatically). | Render Environment / local `.env` | **SERVER-ONLY SECRET** |
| `DATABASE_URL` | PostgreSQL connection string (`psycopg2` pool). If omitted, backend automatically uses local SQLite (`LOCAL_DB_FILE`). | Render Environment / local `.env` | **SERVER-ONLY SECRET** |
| `DATABASE_MODE` | Configuration flag in `render.yaml` / `.env` (`auto` default). Note: `session.py` selects PostgreSQL whenever `DATABASE_URL` initializes cleanly, else SQLite. | Render Environment / `.env` | Server-only |
| `LOCAL_DB_FILE` | SQLite filename inside `backend/` (defaults to `super_mashala.db`). | Render Environment / `.env` | Server-only |
| `CORS_ORIGINS` / `BACKEND_CORS_ORIGINS` | Allowed frontend origins (`*`, comma-separated string, or JSON array). `config.py` checks `BACKEND_CORS_ORIGINS` first, then `CORS_ORIGINS`. | Render Environment / `.env` | Server-only |
| `PROJECT_NAME` | FastAPI OpenAPI title (`SUPER MASHALA & DRY FRUITS`). | `render.yaml` / `.env` | Server-only |
| `API_V1_STR` | Settings property (`/api` default; router mounts `/api` in `backend/app/main.py`). | `.env` | Server-only |
| `OWNER_PHONE` | Business contact number seeded/displayed (`render.yaml` sets `9527898176`). | `render.yaml` / `.env` | Server-only |
| `UPI_ID` | Legacy config field retained in `render.yaml` / `config.py` (unused since online payments are disabled). | `render.yaml` / `.env` | Server-only |
| `SECRET_KEY` | Application secret key generated by Render blueprint. | `render.yaml` / `.env` | **SERVER-ONLY SECRET** |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Settings field (`10080` default). | `.env` | Server-only |
| `PORT` | HTTP bind port when running `python main.py` / Render container (`8000` default). | Render / runtime | Server-only |
| `ADMIN_INITIAL_PASSWORD` / `Password` / `ADMIN_PASSWORD` / `Email_or_Phone_Number` | Legacy bootstrap env properties still parsed in `config.py`, **not used** for authentication (admin login uses Email OTP + `public.admin`). | Legacy env only | Do not rely on for auth |

---

## K. Deployment Documentation

### 1. Architecture & Repositories
- **Source Control**: GitHub repository (`main` branch).
- **Backend Host (Render Web Service)**: Configured via root `render.yaml`:
  - Service name in blueprint: `super-mashala-backend` (runtime: Python `3.12.8`, root `render.yaml` deploys from repository root).
  - **Build Command**: `pip install -r requirements.txt`
  - **Start Command**: `uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT`
  - **Required Production Env Vars (`sync: false` in `render.yaml`)**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, plus `JWT_SECRET_KEY` and `DATABASE_URL` (recommended so orders/products persist across Render container restarts).
- **Frontend Static Build**:
  - Build command (inside `frontend/`): `npm install && npm run build`
  - Output directory: `frontend/dist`
  - Default production `API_BASE` points to `https://super-mashala-e-commerce.onrender.com` unless `VITE_API_URL` overrides it at build time.
- **Supabase Project**:
  - Apply `database/supabase_auth_migration.sql` in **Supabase Dashboard → SQL Editor** to keep `public.admin`, `public.profiles`, triggers, and RLS policies synchronized.
  - Enable **Google** OAuth and **Email** provider (with Email OTP enabled) in **Authentication → Sign In / Providers**.
  - Ensure **Authentication → Email Templates → Magic Link** displays `{{ .Token }}` clearly so the owner sees the 6-digit OTP code in the inbox.
  - Configure **Custom SMTP** in **Authentication → SMTP Settings** (e.g., transactional SMTP or Gmail App Password on port `465`/`587`) for reliable owner OTP delivery without hitting Supabase default mail limits.
  - Add production frontend domain(s) to **Authentication → URL Configuration → Redirect URLs** (for Google OAuth and `/#recovery` password reset links).

### 2. Local Development Commands

```bash
# 1. Start Backend (from repository root)
pip install -r requirements.txt
uvicorn backend.app.main:app --reload --port 8000
```

```bash
# 2. Start Frontend (in a second terminal)
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`; backend Swagger docs run at `http://localhost:8000/docs`.

### 3. Deployment & Update Workflow
1. Edit and test locally (`npm run lint --prefix frontend`, `npm run build --prefix frontend`, backend health/API verification).
2. Commit tracked changes cleanly (verify `git status` excludes `.env`, `*.db`, `dist/`).
3. Push to GitHub `main` branch. Render and frontend static hosting rebuild automatically on push (note: Render backend rebuilds typically take ~2 minutes while frontend builds finish faster).
4. Verify `/api/health` returns `200` with `"supabase_auth": "connected"`.

---

## L. Maintenance & Troubleshooting

| Symptom / Issue | Root Cause Verified in Codebase | Verified Resolution |
| --- | --- | --- |
| **`503 Admin verification service is not configured on this server.`** when clicking Send OTP | `SUPABASE_SERVICE_ROLE_KEY` (or alias `SUPABASE_SECRET_KEY` / `SERVICE_ROLE_KEY`) is missing from Render Environment Variables, so `settings.effective_service_role_key` is empty (`endpoints.py`). | Add `SUPABASE_SERVICE_ROLE_KEY` in Render Dashboard → **Environment** and save/redeploy. |
| **OTP delivered, countdown valid, verification returns `otp_expired`** | 1) User clicked a Magic Link URL (`{{ .ConfirmationURL }}`) or an email security scanner prefetched it, consuming the single-use OTP before typing the 6 digits. 2) User clicked Resend/Send OTP twice and typed an older superseded code. 3) Supabase Dashboard Email OTP expiration setting is shorter than the UI's `300`s display timer. | Enter only the **latest** 6-digit `{{ .Token }}` without clicking magic-link URLs; remove or de-emphasize `{{ .ConfirmationURL }}` in the Supabase Magic Link template; align Supabase Auth **Email OTP Expiration** (`>= 300` seconds). |
| **Owner OTP fails authorization (`403`) or precheck fails with UUID mismatch** | `public.admin.auth_user_id` does not match `auth.users.id` (for example if an admin user was deleted/recreated in Supabase Auth) or `is_active` is `false`. | Re-run the `UPDATE public.admin` sync block in `database/supabase_auth_migration.sql` (or update `auth_user_id` in Supabase Table Editor to match `auth.users.id`) and ensure `is_active = TRUE`. |
| **Orders or edited products disappear after a Render redeploy** | When `DATABASE_URL` is unset, `backend/app/database/session.py` stores products/orders in local container SQLite (`backend/super_mashala.db`), which resets on ephemeral container rebuilds. | Provision a persistent PostgreSQL database (such as Supabase Postgres connection pooler URL) in `DATABASE_URL` on Render and verify `/api/health` shows `"provider": "PostgreSQL"`. |
| **Supabase SMTP personal-provider warning (`smtp.gmail.com`) or OTP rate limit (`429`)** | Supabase displays a deliverability warning for personal SMTP hosts (`smtp.gmail.com`), or backend cooldown (`60`s) / Supabase rate limits were triggered. | For Gmail SMTP, use a Google Account **App Password** with 2-Step Verification on port `465`/`587`; for production scale, switch to a transactional SMTP relay (e.g., Brevo/Resend). Wait 60s between OTP sends. |
| **Customer login / Google OAuth fails to redirect back** | Frontend production origin is not listed in Supabase **Authentication → URL Configuration → Redirect URLs**, or Google provider client ID/secret is missing in Supabase. | Add the exact `https://...` frontend origin (and `http://localhost:5173` for dev) to Supabase Redirect URLs. |
| **Product image broken or fails to update** | Seeded items reference files in `frontend/public/assets/...` via `productImages.js`; admin-uploaded images are stored as `600×600` base64 JPEG Data URLs directly in `products.image_path`. | Verify static paths match exact filenames in `frontend/public/assets/...`, or re-upload via `ProductImageUploader` inside Admin Dashboard (`Edit Product`). |
| **Order placement fails with `401` or `400`** | `401`: Customer session expired (`getCustomerToken()` returned empty or expired JWT). `400`: Empty cart, `stock_quantity < requested quantity`, or non-COD payment method passed. | Prompt customer to re-login; replenish `stock_quantity` in Admin Dashboard Inventory tab; ensure payload uses `paymentMethod: 'COD'`. |
| **Supabase RLS `403` / empty `public.admin` query** | `database/supabase_auth_migration.sql` revokes `anon` access to `public.admin` and restricts `authenticated` to read-only self-select (`auth.uid() = auth_user_id AND is_active = TRUE`). | Always ensure backend has `SUPABASE_SERVICE_ROLE_KEY` set; re-run `database/supabase_auth_migration.sql` if RLS policies were modified manually. |

---

## M. Backup & Operational Safety

1. **Order, Product & Customer Database Backups**:
   - **If `DATABASE_URL` (PostgreSQL / Supabase) is enabled**: Enable automated daily backups / Point-in-Time Recovery (PITR) in Supabase or take scheduled `pg_dump` snapshots.
   - **If running default SQLite (`backend/super_mashala.db`)**: Back up `super_mashala.db` before any server restart or deployment, as Render containers without persistent disks do not retain local filesystem writes across deploys.
   - Export active orders regularly or reconcile invoices using the Admin Dashboard Orders/Reports views and downloaded A4 PDF invoices.
2. **Schema & Migration Recovery**:
   - Store `database/supabase_auth_migration.sql` in Git; it is idempotent and can be re-executed safely in Supabase SQL Editor to restore `public.admin` and `public.profiles` triggers, constraints, and RLS policies without dropping customer records.
3. **Product & Brand Assets**:
   - Static logos, icons, and default product photos are version-controlled under `frontend/public/assets/` and mapped in `frontend/src/constants/productImages.js`.
   - Custom photos uploaded through the Admin Dashboard are embedded inside the `products.image_path` column as JPEG Data URLs, so backing up the `products` table automatically backs up custom product photos.
4. **Credential & Deployment Safety**:
   - Rotate `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET_KEY`, and `DATABASE_URL` immediately in Supabase Dashboard and Render Environment Variables if any server secret is suspected compromised.
   - Never commit `.env` or `*.db` files (enforced by `.gitignore`). Note that legacy scripts (`backend/server_standalone.py`, `docs/deployment.md`, `docs/setup.md`, and root `database/schema.sql`) remain in the repository for historical reference—do not re-introduce their legacy UPI or static password mechanisms into active code.
