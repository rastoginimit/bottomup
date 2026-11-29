# BottomUp 🇦🇺 — Rate the Dish, Not Just the Sign

**BottomUp** is a mobile-first Australia-focused (Sydney & Melbourne, `$AUD`) dish-level culinary discovery PWA, transparent delivery/direct basket optimizer, social recipe companion, and strictly scoped B2B restaurant intelligence platform built with **Next.js 16 (App Router, TypeScript, Tailwind CSS)** and **Supabase PostgreSQL** (with an automatic zero-credential local persistence engine).

---

## Why BottomUp Exists: Solving the "Daal Makhni Paradox"

Aggregate venue ratings average decor, cocktails, acoustics, and 40+ dishes into one blunt number — causing diners to order a **3.3★ watery Daal Makhni ($26)** from a glamorous **4.6★** dining room while walking right past a **4.9★ 24-hour charcoal-smoked Daal Makhni ($19.50)** at a **3.9★** neighbourhood canteen 2.6 km away. Meanwhile, delivery apps quietly pad menu prices by **14–18%** on top of service and delivery fees, taxing independent Australian kitchens up to **30% per order**.

### Four Integrated Product Pillars (Strict Diner vs. Owner Workspaces)

1. **🍲 Mobile-First Dish Discovery & 3-Second Contextual Rating (`Diner App`)**
   - Immediate above-the-fold ranked Dish Cards with **Paradox Pills** (`✨ +1.0★ Gem`, `⚠️ -1.3★ Below Venue`) and **5 km Haversine Local Peer Benchmarks**
   - Single-search **`★ Rate`** sheet pre-locked to the exact dish & venue (48px thumb-friendly stars, progressive sub-score accordion, optional tasting note, and 1-tap Guest → Diner resume)
2. **🛵 Transparent Delivery Price Comparison & Multi-Partner Smart Cart (`Diner App`)**
   - Exposes exact landed `$AUD` costs across **BottomUp Direct (0% Commission)**, **UberEats**, **DoorDash**, and **Menulog**
   - Compares **Best Single-App** vs **Multi-Partner Split Optimization** with **1-Click Commission-Free Direct Checkout**
3. **🎬 "Cook vs Order" YouTube & Social Recipe Companion (`Diner App`)**
   - Curated **YouTube Masterclasses**, **YouTube Shorts**, **Instagram Reels**, and **TikTok** chef secrets (`youtube-nocookie.com` privacy-enhanced embeds) paired with Aussie Home Batch Cost (`$AUD/serve`)
4. **🏪 Scoped Restaurant Owner Suite (`Restaurant Owner Portal`)**
   - Strictly locked to the authenticated owner's `managedRestaurantId` (rating, diner cart, and cross-venue telemetry are blocked by server RBAC)
   - **4 Mobile-First Tabs**: `Overview` (2×2 KPIs, Diagnostic Alerts & read-only Menu Health), `5km Rivals` (read-only Haversine leaderboard), `Direct` (0%-commission storefront toggle, 30% App Tax ROI slider & incoming Direct Orders), and `Win-Back` (dish-aware Recipe Upgrade & Promo Code launcher)

---

## Quick Start (100% Live Locally — Zero External Keys Required)

```bash
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**.

- **Zero-Config Local Persistence**: Out of the box, BottomUp automatically seeds and persists all reads and mutations to `/data/db.json` (`schemaVersion: 6`, non-destructively upgraded from v4/v5 while preserving user-added reviews) via `src/lib/db/seed.ts`.
- **Verify Lint & Production Build**:
  ```bash
  npm run lint
  npm run build
  ```

---

## Role-Based Demo Accounts (Password: `BottomUp2026!`)

Click **Sign In** (or the **Account** bottom tab on mobile) for 1-tap demo sign-in or standard credential login:

| Username | Display Name & Handle | Role | City / Locked Venue | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `dummy_diner_1` | Maya Lin (`@maya_melb`) | `diner` | Melbourne | Rate dishes, place 0% Direct Orders, upvote & submit recipes (`403` on `/api/b2b/*`) |
| `dummy_diner_2` | Liam Patel (`@liam_syd`) | `diner` | Sydney | Rate dishes, place 0% Direct Orders, upvote & submit recipes (`403` on `/api/b2b/*`) |
| `dummy_restaurant_1` | Chef Kabir (`@crown_spice_owner`) | `restaurant_owner` | Sydney · `rest-crown-spice` (Crown St Spice Room) | Scoped B2B alerts, 5km rivals, Direct config & Win-Backs (`403` on rating/ordering/other venues) |
| `dummy_restaurant_2` | Chef Devika (`@flinders_pavilion`) | `restaurant_owner` | Melbourne · `rest-flinders-pavilion` (Flinders Lane Pavilion) | Scoped B2B portal (Direct Ordering initially **OFF**) |
| `dummy_restaurant_3` | Chef Rohan (`@oxford_moderne`) | `restaurant_owner` | Sydney · `rest-oxford-moderne` (Oxford Moderne Indian) | Scoped B2B portal (Direct Ordering initially **OFF**) |

All 5 seed accounts use password **`BottomUp2026!`** hashed with `scrypt` (`N=16384, r=8, p=1`, unique 16-byte salt per user).

---

## Security Architecture (v2.4 Hardened)

- **Cryptographic Sessions & Async `scrypt` (`src/lib/auth.ts`)**:
  - Non-blocking `promisify(crypto.scrypt)` (`N=16384, r=8, p=1, maxmem=32MB`) + `crypto.timingSafeEqual` + dummy-hash verification on unknown identifiers to prevent timing enumeration.
  - `HMAC-SHA256` signed `HttpOnly; SameSite=Lax; Path=/` cookie (`bottomup_session`, `Secure` in production, 24-hour TTL) carrying a password-hash version tag (`phv`) re-verified against the live user record on every protected mutation.
- **Strict Server RBAC & Multi-Tenant Isolation**:
  - Diners (`requireDinerSession`) can post reviews, direct orders, and recipes/upvotes (`401` for guests, `403` for `restaurant_owner`). Diner recipe submissions cannot spoof `Chef` role.
  - Restaurant Owners (`requireRestaurantOwnerSession`) can mutate **only** their own `managedRestaurantId` (`403` for diners/other venues; uniform `404` on cross-tenant alert IDs).
  - `GET /api/state` and SSR `page.tsx` strip `appUsers` (`passwordHash`), hide B2B `diagnosticAlerts` & `directOrders` from guests/diners, sanitize public active `winBackCampaigns` cohort counts, and scope owner data strictly to `user.managedRestaurantId` with `Cache-Control: private, no-store, max-age=0` + `Vary: Cookie`.
- **API & Supabase RLS Defense-in-Depth (`src/lib/security.ts` & `supabase/`)**:
  - Same-origin CSRF verification (`Origin` & `Sec-Fetch-Site`), trusted proxy IP (`x-vercel-forwarded-for` / `x-real-ip`) + per-username login rate limiting, prototype-safe bounded JSON parsing, and strict `https://` hospitality storefront allowlisting.
  - `public.app_users` enforces `FORCE ROW LEVEL SECURITY` + `REVOKE ALL FROM PUBLIC, anon, authenticated`. All writes and private B2B reads require server `service_role`.

---

## Cloud Deployment & Non-Destructive Supabase Upgrade

### Option A — Upgrading an Existing Live Supabase Database (Zero Data Loss)
If your Supabase project already has v1/v2 tables and live reviews:
1. Open **Supabase SQL Editor → New Query**.
2. Paste and run **[`supabase/migrations/002_auth_and_seed_users.sql`](./supabase/migrations/002_auth_and_seed_users.sql)** (adds `public.app_users`, `dish_reviews.reviewer_user_id`, the 5 seed users, and hardened `service_role` RLS policies).
3. Paste and run **[`supabase/migrations/003_delivery_radius_and_photos.sql`](./supabase/migrations/003_delivery_radius_and_photos.sql)** (non-destructively adds `restaurants.hero_image_url`, `restaurants.direct_delivery_radius_km`, and `menu_items.is_featured`, and populates all 11 venue hero photos + delivery radii and all 48 dish photos without touching `dish_reviews`).

### Option B — Fresh Supabase Install
1. Paste and run **[`supabase/schema.sql`](./supabase/schema.sql)** in Supabase SQL Editor.
2. Paste and run **[`supabase/seed.sql`](./supabase/seed.sql)** to populate all 11 Sydney & Melbourne venues, 48 dishes, 5 auth accounts, reviews, recipes, alerts, and campaigns.

### Vercel Environment Variables (see [`.env.example`](./.env.example))

| Variable | Recommended Production Value | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` | Supabase project endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `<your-anon-key>` | Public read-only catalog key |
| `SUPABASE_SERVICE_ROLE_KEY` | `<your-service-role-key>` | Server-only key for auth, writes & B2B queries |
| `AUTH_SESSION_SECRET` | Output of `openssl rand -hex 32` (`>= 32` chars) | Signs `bottomup_session` cookies (auto-derives domain-separated HMAC from `SUPABASE_SERVICE_ROLE_KEY` if omitted) |
| `ENABLE_DEMO_RESET` | `false` (or `true` for resettable demos) | Guards `POST /api/demo/reset` when `NODE_ENV=production` |
