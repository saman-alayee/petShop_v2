# Endpoint Module — Providers & Sellers

Admin provider registry (`/admin/users`), seller comparison + detail (`/admin/sellers`), and the
provider workspace switcher. Canonical shapes: [entities.md §10](../schemas/entities.md)
(`DemoSeller`, `DemoProviderRecord`), [responses.md §2,§4](../schemas/responses.md),
[enums.md §1](../schemas/enums.md). Seller analytics: [analytics.md](analytics.md).

> **No backend exists.** Providers/sellers are demo-repository records. **Provider scoping in the
> shell/repository is UX, not security** (`domain/ownership.ts`) — the backend must enforce ownership
> server-side. Pet listers / shelter operators are **derived from listings**, not stored as seller
> rows. There is **no provider/seller CRUD UI** (the registry is read-only) — do not invent write
> endpoints.

---

## 1. `adminListProviders` — provider registry (Confirmed)

| | |
| --- | --- |
| Method / Path | `GET /admin/providers` (proposed) |
| UI feature | `/admin/users` — `ProvidersList` (read-only demo workspace list) |
| Source | `demoProviderRecords()` → `demoProviderRecordsFor(data)` (`demo-repository.ts:189`) |
| Auth / Role | admin |
| Confidence | **Confirmed** (shape); path **Inferred** |

**Request:** none (or search/pagination — **Inferred**). **Response:** `200` array of
**`DemoProviderRecord`** ([entities.md §10.2](../schemas/entities.md)): `{ id, name, kind: "seller"|
"pet_lister"|"shelter_operator", sourceLabel }`. **Derivation (Confirmed):** sellers come from
`data.sellers`; pet listers / shelter operators are derived from pet listings
(`sale.seller` / `adoption.shelter`). `sourceLabel` is a UI-derived display string (**Inferred** —
backend may return it or the client derives it). Wire `providerSchema = { id, name, kind, city,
status, joinedAt, commissionRateBps? }` is richer (matches `DemoSeller` + kind).

**Errors:** `401`, `403` (non-admin). **Frontend integration:** read-only table; the workspace
switcher key is **`${kind}:${id}`** (Confirmed). **No create/update/delete** — role management is out
of scope (owner rule). **Cache:** invalidate when listings/sellers change.

---

## 2. `adminListSellers` — seller comparison (Confirmed)

| | |
| --- | --- |
| Method / Path | `GET /admin/sellers` (proposed) |
| UI feature | `/admin/sellers` — seller comparison `DataTable` |
| Source | `sellerPerformance(data, range)` (`selectors.ts:322`) → `SellerPerformanceRow[]` |
| Auth / Role | admin |
| Confidence | **Confirmed** (shape); path **Inferred** |

**Request — query:** `range?` (`DateRange {from,to}`, default 90 days), sort, pagination
(**Inferred**). **Response:** `200` array of **`SellerPerformanceRow`**
([analytics.md](analytics.md)): `{ seller: DemoSeller, totalProducts, activeProducts, orders,
completedOrders, cancelledOrders, gmvToman, netSalesToman, refundsToman, commissionToman,
sellerEarningsToman, averageOrderValueToman: number|null, change: number|null }`. Sorted by
`netSalesToman` desc then `completedOrders` desc. `change` = `periodChange(netSales, previousRange)`
(null when previous = 0). **`DemoSeller`** = `{ id, name, status: "active"|"pending"|"suspended",
city, joinedAt, commissionRateBps }`.

**Errors:** `401`, `403`, `422` invalid range. **Frontend integration:** sortable comparison table;
date-range presets. **All values derived client-side today** — the backend may return the rows or the
raw inputs (**OQ-ANALYTICS**).

---

## 3. `adminGetSeller` — seller detail (Confirmed)

| | |
| --- | --- |
| Method / Path | `GET /admin/sellers/{id}` (proposed) |
| UI feature | `/admin/sellers/[id]` — KPIs, orders, payouts, product performance, wallet link |
| Source | `admin-sellers.tsx`: `walletSummary`, `productPerformance({sellerId, range})`, `financialTotals`, scoped orders/payouts |
| Auth / Role | admin |
| Confidence | **Confirmed** (data); path **Inferred** |

**Request — path:** `id`; query `range?`. **Response:** `200` composite (**Inferred** envelope):
- `seller: DemoSeller`
- `wallet: WalletSummary` ([finance.md §1](finance.md))
- `financials: FinancialTotals` ([analytics.md](analytics.md))
- `products: ProductPerformanceRow[]` (top 10 with `netSalesToman > 0 || stockCount > 0`, Confirmed)
- `orders: DemoOrder[]` (scoped), `payouts: DemoPayout[]` (scoped)

`404` unknown seller. **Errors:** `401`, `403`, `404`. **Frontend integration:** read-only detail;
wallet link → `/admin/sellers/{id}/wallet` ([finance.md §2](finance.md)). **No seller edit UI.**

---

## 4. Provider workspace switcher (Confirmed; client-side)

The provider shell (`dashboard-shell.tsx`) renders a workspace `<select>` of `DemoProviderRecord`s;
`selectDemoProvider(key)` persists `${kind}:${id}` to `pet-marketplace.dashboard-provider.v1`;
`getProviderDemoDataFor(data, key)` returns the **scoped** `DashboardData` (seller → own products/
orders/payouts/audit; pet_lister → own sale pets; shelter_operator → own adoption pets/shelters).
**This is UX scoping, not authorization** — a seller can still open `/dashboard/pets` (renders
scoped/empty). The backend must enforce per-operation ownership ([AUTHORIZATION.md](../AUTHORIZATION.md)).
**No wire endpoint** — the switcher is a client concern; the proposed `/me/*` operations infer the
provider from the session, not a client-selected key.

**Workspace discovery (BQ-08):** the demo derives workspace records from listings
(`demoProviderRecords`) and persists the active key in `localStorage`. A backend must define how the
client obtains the signed-in user's workspaces (proposed `GET /me/workspaces`) and how the active
workspace is communicated per request — owner decision, see
[BACKEND_OPEN_QUESTIONS.md BQ-08](../BACKEND_OPEN_QUESTIONS.md).

---

## 5. Open questions for this module

- **OQ-ANALYTICS:** seller comparison/detail rows are derived client-side; backend aggregation shape.
- **OQ-ID-1:** provider workspace key `${kind}:${id}` vs a server provider id.
- **Session identity:** authentication is implemented ([final-auth-system/](../final-auth-system/README.md),
  out of scope here); workspace membership/discovery is **BQ-08**
  ([BACKEND_OPEN_QUESTIONS.md](../BACKEND_OPEN_QUESTIONS.md)).
- **Ownership enforcement:** frontend scoping ≠ security (server-side checks required).

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).