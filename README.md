# BottomUp 🇦🇺 — Rate the Dish, Not Just the Sign

**BottomUp** is an Australia-first (Sydney & Melbourne, `$AUD`) dish-level culinary discovery, transparent delivery/direct basket optimizer, social recipe companion, and B2B restaurant intelligence platform built with **Next.js 16 (App Router, TypeScript, Tailwind CSS)** and **Supabase PostgreSQL** (with an automatic zero-credential local persistence engine).

---

## Why BottomUp Exists: Solving the "Daal Makhni Paradox"

Aggregate venue ratings average decor, cocktails, acoustics, and 40+ dishes into one blunt number — causing diners to order a **3.3★ watery Daal Makhni ($26)** from a glamorous **4.6★** dining room while walking right past a **4.9★ 24-hour charcoal-smoked Daal Makhni ($19.50)** at a **3.9★** neighbourhood canteen 2.6 km away. Meanwhile, delivery apps quietly pad menu prices by **14–18%** on top of service and delivery fees, taxing independent Australian kitchens up to **30% per order**.

### Four Integrated Product Pillars

1. **🍲 Dish-First Culinary Discovery (`Diner View → Rank by Dish / Browse Restaurants`)**
   - Individual plate ratings across **Taste**, **Portion**, **Value ($AUD)**, and **Spice Accuracy**
   - Real-time **Paradox Badges** (`✨ +1.0★ Hidden Gem`, `🔥 Venue Standout`, `⚠️ -1.3★ Below Venue Avg`)
   - **5 km Haversine Local Peer Benchmarks** & live persisted dish review composer
2. **🛵 Transparent Delivery Price Comparison & Multi-Partner Smart Cart**
   - Exposes exact landed `$AUD` costs across **BottomUp Direct (0% Commission)**, **UberEats**, **DoorDash**, and **Menulog** (menu markups, `%` service fees, delivery fees, small-basket fees, and Uber One / DashPass toggles)
   - Compares **Best Single-App** vs **Multi-Partner Split Optimization** (e.g., *Crown St Butter Chicken + Glebe Point Charcoal Daal + Garlic Naans*)
   - **Smart Order Transfer & 1-Click Direct Checkout** sending commission-free orders straight to the kitchen
3. **🎬 "Cook vs Order" YouTube & Social Recipe Companion**
   - Curated **YouTube Masterclasses**, **YouTube Shorts**, **Instagram Reels**, and **TikTok** chef secrets (`youtube-nocookie.com` privacy-enhanced embeds)
   - Compares tonight's takeaway landed price against **Aussie Home Batch Cost (`$AUD/serve`)** with Coles/Woolworths/local spice-grocer tips, dynamic serving scaler, and 1-click Aussie shopping list copy
4. **📊 "BottomUp for Restaurants" B2B Monetization Suite (`For Restaurants (B2B)`)**
   - **Pillar 1 — Dish-Level Diagnostics & Early-Warning Alerts**: Identifies menu-drag dishes and monthly `$AUD` revenue at risk before aggregate venue ratings drop
   - **Pillar 2 — 5 km Competitor Dish Radar**: Benchmarks dish rank, rating gap, `$AUD` pricing, and rival winning sentiment tags within 5.0 km
   - **Pillar 3 — Live-Synced 0%-Commission Direct Configurator & 30% App Tax ROI Calculator**: Instant B2B → B2C storefront sync, break-even order calculator vs `$199/mo` BottomUp Pro, and live direct order feed showing both diner fees saved and 30% kitchen margin retained
   - **Pillar 4 — "Recipe Improved" Win-Back Campaign Launcher**: Publishes verified **`✨ Chef Updated Recipe + Promo Code`** badges on Dish Cards & Drawers and invites past `< 4★` reviewers back to re-taste

---

## Quick Start (100% Live Locally — Zero External Keys Required)

```bash
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**.

- **Zero-Config Local Persistence**: Out of the box, BottomUp automatically seeds and persists all reads and mutations (dish reviews, recipe submissions & upvotes, direct orders, B2B alert triage, direct ordering toggles, win-back campaigns, and demo resets) to `/data/db.json` (`schemaVersion: 4`) from `src/lib/db/seed.ts`.
- **Verify Lint & Production Build**:
  ```bash
  npm run lint
  npm run build
  ```

---

## Security Architecture (OWASP & Supabase RLS Hardened)

- **Strict Server-Only Boundaries**: `src/lib/security.ts`, `src/lib/db/supabase-client.ts`, `src/lib/db/json-store.ts`, and `src/lib/db/repository.ts` enforce `import "server-only"` so service credentials and filesystem stores never enter client bundles.
- **API Defense-in-Depth (`src/lib/security.ts`)**:
  - Same-origin CSRF verification (`Origin` & `Sec-Fetch-Site` enforcement) on all write routes
  - Bounded sliding-window per-IP rate limiting (`429 Too Many Requests` + `Retry-After`)
  - Bounded JSON payload parsing (`413`) with `__proto__` / `constructor` / `prototype` key stripping
  - Timing-safe `crypto.timingSafeEqual` SHA-256 verification for `B2B_OWNER_ACCESS_TOKEN` (`Authorization: Bearer <token>` or `x-b2b-owner-token`)
  - Strict `https://` hospitality domain allowlisting (`bottomup.com.au`, `square.site`, `toasttab.com`, `mryum.com`, `meandu.app`, `bopple.app`, etc.) blocking `javascript:`, credentials, and private/loopback SSRF targets
- **Browser & Embed Hardening (`next.config.ts` & `src/lib/url-safety.ts`)**:
  - `Content-Security-Policy` restricting `frame-src` to `https://www.youtube-nocookie.com`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and production HSTS
  - Client-side `toSafeExternalHttpsUrl` and `isSafeDishImageUrl` guards on every outbound link, `window.open` handoff, and `<img>` / sandboxed `<iframe>` sink

---

## Free-Tier Cloud Deployment Guide (GitHub + Supabase + Vercel)

You can deploy BottomUp to production for **$0/month** using GitHub, Supabase Free Tier, and Vercel Hobby:

### 1. Push to GitHub
```bash
git init
git add .
git commit -m "feat: BottomUp dish discovery, smart cart, cook companion & B2B suite"
git branch -M main
git remote add origin https://github.com/<your-username>/bottomup.git
git push -u origin main
```

### 2. Provision Database on Supabase (Free Tier)
1. Create a new project at [supabase.com](https://supabase.com) (choose **Sydney `ap-southeast-2`** for lowest Australian latency).
2. Open **SQL Editor → New Query**, paste the full contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**. This creates all 8 tables with URL/range `CHECK` constraints, Haversine 5 km geo functions, automatic `SECURITY DEFINER` dish-rating triggers, and least-privilege Row Level Security (RLS) policies.
3. Navigate to **Project Settings → API** and copy:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **Anon Public Key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - **Service Role Secret** (`SUPABASE_SERVICE_ROLE_KEY` — server-only, never prefix with `NEXT_PUBLIC_`)

### 3. Deploy to Vercel (Hobby Free Tier)
1. Import your GitHub repository at [vercel.com/new](https://vercel.com/new).
2. Add the following **Environment Variables** (see [`.env.example`](./.env.example)):

| Variable | Recommended Production Value | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` | Supabase project endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `<your-anon-key>` | Least-privilege RLS read/insert key |
| `SUPABASE_SERVICE_ROLE_KEY` | `<your-service-role-key>` | Server-only key for authorized B2B updates |
| `B2B_OWNER_ACCESS_TOKEN` | Output of `openssl rand -hex 32` | Protects `/api/b2b/*` mutations with timing-safe token check |
| `ALLOW_PUBLIC_B2B_DEMO` | `false` (or `true` for open pitch demos) | Controls whether `/api/b2b/*` is open when token is unset |
| `ENABLE_DEMO_RESET` | `false` (or `true` for resettable demos) | Guards `POST /api/demo/reset` when `NODE_ENV=production` |

3. Click **Deploy**. In production, restaurant owners (or demo presenters) can click **`🔐 Production Token`** in the top-right of **`📊 For Restaurants (B2B)`** to unlock B2B mutations for their browser session.
