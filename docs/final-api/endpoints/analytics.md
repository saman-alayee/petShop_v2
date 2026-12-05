# Endpoint Module — Analytics (Admin & Provider Dashboards)

Admin command center (`/admin`) and provider dashboards (`/dashboard`, `/dashboard/analytics`).
**Every widget is derived client-side today** by `src/features/dashboard/domain/selectors.ts` from the
full `DashboardData`. This file is the **canonical registry of widget shapes** (entities.md §11 defers
here). Activity feed: [activity.md](activity.md). Money/units: [COMMON_CONVENTIONS.md](../COMMON_CONVENTIONS.md).

> **No backend exists. No aggregation endpoint exists.** The wire `analyticsSchema` is a **generic**
> `{ from, to, metrics[{key,value,unit}], series[{date,value}] }` envelope that **does not match any
> specific widget** (**OQ-ANALYTICS, critical**). The backend must either return these typed widget
> shapes or expose the raw inputs for client derivation. **Do not assume one endpoint populates all
> widgets** — each dashboard composes many selectors. Date ranges are **preset-only** in the UI
> (7/30/90/180/365 days); the demo clock is anchored at `2026-10-22T12:00:00Z`.

---

## 1. Shared inputs

**`DateRange`** (`domain/time.ts:29`): `{ from: string, to: string }` — **inclusive ISO dates
`YYYY-MM-DD`**. `defaultDateRange(days = 90)`. `assertDateRange` rejects malformed/inverted ranges.
`previousDateRange(range)` = the equally-long preceding window (for `change`/`periodChange`).
**UI presets:** 7 / 30 / 90 / 180 / 365 days (Confirmed; admin-home + provider analytics). Custom
ranges are **not** exposed in the UI (**OQ-ANALYTICS**: backend may accept arbitrary `from`/`to`).

**`FinancialTotals`** (`finance.ts:117`, Confirmed): `{ gmvToman, completedSalesToman, netSalesToman,
refundsToman, commissionToman, sellerEarningsToman, completedOrders, refundedOrders, cancelledOrders,
openOrders }` — money integer Toman, counts integer. Derived by `financialTotals(orders, range?)`
(realized statuses only; cancelled/open counted separately).

**`periodChange(current, previous)`** → `number | null` (null when `previous === 0`, else
`(current − previous) / previous` — a **fraction**, not a percent; the UI formats it).

**`TrendGranularity`** = `day | week | month`; `impliedGranularity(range)`: ≤31 days → day, ≤120 →
week, else month (Confirmed). Buckets are zero-filled across the range.

---

## 2. Admin dashboard — `/admin` (admin-home.tsx)

Composes `adminMetrics`, `orderTrend`, `orderStatusDistribution`, `sellerPerformance`,
`categoryPerformance`, `productPerformance`, `activityFeed`, recent orders. **8 KPI cards + charts +
tables + activity feed + reset-demo action.**

### 2.1 `adminAnalytics` — proposed `GET /admin/analytics` (Unconfirmed shape contract)

| | |
| --- | --- |
| UI feature | `/admin` KPIs, trend/donut/ranking charts, recent orders |
| Auth / Role | admin |
| Confidence | **Confirmed** (widget shapes); endpoint **Unconfirmed — OQ-ANALYTICS** |

**Request — query:** `from?`, `to?` (ISO date; default 90-day preset), `granularity?` (**Inferred** —
UI implies it from range). **Response (proposed composite):** the widgets below. The backend may
return one composite or per-widget endpoints; **the UI-required shapes are fixed**.

**`AdminMetrics`** (`selectors.ts:118`, Confirmed):
`{ activeSellers, activeShelters, activeProducts, activePetListings, pendingPayoutsToman,
pendingPayoutCount, awaitingReviewProducts, awaitingReviewPets, awaitingReviewShelters,
walletLiabilityToman, financials: FinancialTotals, totalOrdersInRange }`.
- `activeProducts` = content-state `active` **and** ≥1 variant in stock.
- `activePetListings` = content-state `active` **and** sale/adoption status `available`.
- `walletLiabilityToman` = Σ over sellers of `max(0, available) + pendingEarnings + reserved`.
- `awaitingReview*` = content-state `review` counts.

### 2.2 Trend chart — `orderTrend(orders, range, sellerId?)` → `TrendPoint[]`

**`TrendPoint`** (`selectors.ts:33`, Confirmed): `{ key, date: ISO, gmvToman, netSalesToman,
commissionToman, orders }`. Buckets keyed by `demoDateKey`/`demoMonthKey`; only **realized** orders
with `completedAt` in range contribute. Zero-filled.

### 2.3 Donut — `orderStatusDistribution(orders, range?)` → `{ status: OrderStatus, count }[]`

Only statuses with `count > 0` (Confirmed). Reference date = `cancelledAt ?? completedAt ?? createdAt`.

### 2.4 Ranking tables

- **`sellerPerformance(data, range)` → `SellerPerformanceRow[]`** (`selectors.ts:306`, Confirmed):
  `{ seller: DemoSeller, totalProducts, activeProducts, orders, completedOrders, cancelledOrders,
  gmvToman, netSalesToman, refundsToman, commissionToman, sellerEarningsToman,
  averageOrderValueToman: number|null, change: number|null }`. Sorted `netSalesToman` desc, then
  `completedOrders` desc. `averageOrderValue = round(netSales / completedOrders)` (null if 0).
- **`categoryPerformance(data, {sellerId?, range?})` → `{ categoryName, netSalesToman, units }[]`**
  (Confirmed; only `netSalesToman > 0`, sorted desc).
- **`productPerformance(data, {sellerId?, range?})` → `ProductPerformanceRow[]`** (`selectors.ts:253`,
  Confirmed): `{ productId, title, sellerId, sellerName, categoryName, unitsSold, orders,
  netSalesToman, stockCount, state: "active"|"review"|"hidden", inStock }`. Refund share allocated
  pro-rata by item subtotal; sorted `netSalesToman` desc then `unitsSold` desc.

### 2.5 Recent orders / activity

Recent orders = scoped `DemoOrder[]` ([orders.md](orders.md)); activity feed = `ActivityItem[]`
([activity.md](activity.md)). **Reset demo** = `clearDemoOverrides()` ([API_OVERVIEW §3.16](../API_OVERVIEW.md)) —
demo-only, no production equivalent.

**Errors:** `401`, `403` (non-admin), `422` invalid range. **Frontend integration:** date-range presets
re-run selectors; charts via `@visx`; `useSyncExternalStore` re-renders on demo writes. **Cache:**
invalidate on order/payout/content/report mutations.

---

## 3. Admin reports CSV export — `/admin/reports` (Confirmed client-side)

| | |
| --- | --- |
| Method / Path | `GET /admin/analytics/export` (proposed) |
| UI feature | `/admin/reports` "Export CSV" button |
| Source | `features/dashboard/data/reports.ts` — **client-side CSV generation** |
| Auth / Role | admin |
| Confidence | **Confirmed** (client-side); server endpoint **Inferred** |

**Today:** the browser builds the CSV from the filtered report rows, with **formula-injection
escaping** (cells prefixed `= + - @` are neutralized) and a **UTF-8 BOM**. **No server export
endpoint exists.** **Proposed:** `GET /admin/analytics/export?…filters` → `200 text/csv` with the same
escaping/BOM. **OQ-ANALYTICS:** whether export is server-side; the escaping rule must be preserved
(security standard, AGENTS.md §13.9). **Errors:** `401/403/422`.

---

## 4. Provider dashboard — `/dashboard` (provider-home.tsx)

Dispatches **`SellerHome`** (workspace kind `seller`) vs **`ListingHome`** (`pet_lister` /
`shelter_operator`). Proposed `GET /me/analytics` (Unconfirmed shape — **OQ-ANALYTICS**).

### 4.1 Seller home — `sellerMetrics(data, sellerId, range)` → `SellerMetrics`

**`SellerMetrics`** (`selectors.ts:75`, Confirmed): `{ totalProducts, activeProducts,
lowStockProducts, outOfStockProducts, pendingReviewProducts, hiddenProducts, orders, completedOrders,
cancelledOrders, financials: FinancialTotals, previousNetSalesToman, wallet: WalletSummary,
awaitingPayoutsToman }`.
- `lowStock` = `0 < Σ stock ≤ LOW_STOCK_THRESHOLD (5)`; `outOfStock` = all variants out/0.
- `awaitingPayoutsToman` = Σ requested/approved payout amounts.
- Seller trend = `orderTrend(orders, range, sellerId)`; inventory donut =
  **`inventoryDistribution(data, sellerId?)` → `{ label: "inStock"|"lowStock"|"outOfStock", value }[]`**
  (only `value > 0`); product table = `productPerformance({sellerId, range})`.

### 4.2 Listing home — `listingMetrics(data, providerId, kind)` → `ListingMetrics`

**`ListingMetrics`** (`selectors.ts:401`, Confirmed): `{ total, active, pendingReview, reserved,
completedOutcomes, unavailable, hidden, views, favorites, inquiries, incomplete }`.
- `active` = status `available`; `completedOutcomes` = `sold`/`adopted`; `unavailable` =
  `temporarily_unavailable`; `incomplete` = missing description/images or `health.status === "unknown"`.
- **`listingTrend(pets, range)` → `ListingTrendPoint[]`** (`selectors.ts:211`, Confirmed):
  `{ key, date: ISO, added, outcomes }` (added = `listedAt` in range; outcomes = `soldAt`/`adoptedAt`).
- **`listingPerformance(data, providerId, kind)` → `ListingPerformanceRow[]`** (`selectors.ts:368`,
  Confirmed): `{ id, title, kind: "sale"|"adoption", status, views, favorites, inquiries, image,
  location, state }`. Counters come from the listing record — **never fabricated**.
- **`petStatusDistribution(data, providerId, kind)` → `{ label, value }[]`** (Confirmed).

### 4.3 Shelter performance (admin) — `shelterPerformance(data)` → `ShelterPerformanceRow[]`

**`ShelterPerformanceRow`** (`selectors.ts:454`, Confirmed): `{ shelter: ShelterDetail, animals,
available, adopted, pending, views, inquiries, state }`. `pending` = `application_review`/`home_visit`.
**No production UI caller today (Confirmed):** `shelterPerformance` is exercised only by
`domain.test.ts`; no admin component renders it. It is a **proposed** admin widget read model.

### 4.4 Provider analytics page — `/dashboard/analytics`

`provider-analytics.tsx` renders the seller vs listing widgets above with date-range presets.
**Errors:** `401`, `403` (provider role; seller-only widgets denied to listers). **Frontend
integration:** workspace-scoped (`getProviderDemoDataFor`); selectors re-run on range change.

---

## 5. Status-count helpers (Confirmed)

- `payoutStatusCounts(payouts)` → `{ status: PayoutStatus, count }[]` (count > 0). **Consumed only by
  the unused `data/panels` facade today** (`data/panels/admin/finance.ts:10`); no live finance component
  calls it.
- `articleStatusCounts(articles)` → `{ published, draft, archived }` — **live** (`admin-blog.tsx:82`).
- `reportStatusCounts(reports)` → `{ new, reviewing, resolved, dismissed, open }` — **live**
  (`moderation-center.tsx:188`).

These are small aggregations the backend may fold into the respective list responses
([finance.md](finance.md), [blog.md](blog.md), [moderation.md](moderation.md)).

---

## 6. Wire `analyticsSchema` vs widget shapes (OQ-ANALYTICS, critical)

Wire `analyticsSchema = { from: ISO date, to: ISO date, metrics: [{ key, value: number, unit:
"count"|"toman"|"percent" }], series: [{ date: ISO date, value: number }] }`. This **generic envelope
cannot represent** the typed widgets above (`AdminMetrics`, `SellerMetrics`, `TrendPoint`,
`ProductPerformanceRow`, `ListingMetrics`, etc.) without loss. **Recommendation:** define **typed
per-dashboard response schemas** (this file is the contract) and keep the generic envelope only for
ad-hoc metric queries, if needed. The backend must also decide: server-side aggregation vs returning
raw inputs; preset vs arbitrary ranges; granularity control; export. All logged as **OQ-ANALYTICS**.

---

## 7. Open questions for this module

- **OQ-ANALYTICS (critical):** generic wire envelope vs typed widgets; aggregation location; range/
  granularity controls; CSV export server-side.
- **OQ-DATE-1:** demo anchor clock vs real `now`; ISO date ranges; Jalali display.
- **OQ-MONEY-2:** Toman totals + BigInt commission rounding consistency across widgets.

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).