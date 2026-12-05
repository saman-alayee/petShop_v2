# Endpoint Module — Orders

Seller (`/me`) and admin (`/admin`) order list/detail and status transitions. Canonical shapes:
[entities.md §5](../schemas/entities.md) (`DemoOrder`, `DemoOrderItem`, `OrderFinancials`),
[requests.md §5](../schemas/requests.md) (`OrderTransition`), [responses.md §3.3](../schemas/responses.md),
[enums.md §6](../schemas/enums.md). Full lifecycle: [workflows/order-lifecycle.md](../workflows/order-lifecycle.md).

> **No backend exists.** Orders are demo-repository records (`src/features/dashboard/types.ts`,
> `data/demo-repository.ts updateOrderStatus`). **No storefront checkout/order-placement exists** —
> orders are seeded demo data; the only writes are **status transitions**. Money is integer **Toman**;
> commission is integer **basis points**. Financials are **derived** (`domain/money.ts orderFinancials`).

---

## 1. `meListOrders` / `adminListOrders` — order lists

| | |
| --- | --- |
| Method / Path | `GET /me/orders` (seller); `GET /admin/orders` (admin) — proposed |
| UI feature | `/dashboard/orders` (seller-only), `/admin/orders` |
| Source | `selectScopedOrders(data, sellerId?)`; `order-list.tsx` / `admin-orders.tsx` |
| Auth / Role | seller (own) / admin (all) |
| Confidence | **Confirmed** (data + scoping); paths **Inferred** |

**Request — query:** search text, `status?` filter (`OrderStatus`), sort (sortable `DataTable`),
pagination (**Inferred** — client-side table today). **Response:** `200` page envelope of
**`DemoOrder`** ([entities.md §5](../schemas/entities.md)): `{ id, number, sellerId, buyerName,
items: DemoOrderItem[], status, createdAt, updatedAt, completedAt?, cancelledAt?, refundedAt?,
refundToman, commissionRateBps }`. `DemoOrderItem = { productId, variantId, productTitle,
variantLabel, quantity, unitPriceToman }`. Seller list is scoped to `sellerId === providerId`.

**Errors:** `401`, `403` (seller-only route; customer denied). **Frontend integration:** TanStack
`DataTable` with search/status-filter/sort; `aria-current` nav; demo repository via
`useSyncExternalStore`. **Cache:** invalidate on transition.

---

## 2. `meGetOrder` / `adminGetOrder` — order detail

| | |
| --- | --- |
| Method / Path | `GET /me/orders/{id}`; `GET /admin/orders/{id}` — proposed |
| UI feature | `/dashboard/orders/[id]`, `/admin/orders/[id]` — line items, financials, transitions, audit history |
| Source | `order-detail.tsx` / `admin-orders.tsx`; `orderFinancials(order)` |
| Auth / Role | seller (own) / admin |
| Confidence | **Confirmed** |

**Request — path:** `id`. **Response:** `200` `DemoOrder` **plus derived `OrderFinancials`**
([entities.md §5.1](../schemas/entities.md)): `{ subtotalToman, refundToman, netSalesToman,
commissionToman, sellerEarningsToman }`. **Derivation (Confirmed, `domain/money.ts`):**
`subtotal = Σ(unitPriceToman × quantity)`; `commission = BigInt(netSales × bps + 5000) / 10000`
(rounded); `netSales = subtotal − refund`; `sellerEarnings = netSales − commission`. The detail also
renders the order's **audit history** (`DemoAuditEntry[]` filtered by `entityId`, [activity.md](activity.md)).
`404` unknown id. **Errors:** `401`, `403` (not owner), `404`.

---

## 3. `meTransitionOrder` / `adminTransitionOrder` — status transition (Confirmed)

| | |
| --- | --- |
| Method / Path | `PATCH /me/orders/{id}/status`; `PATCH /admin/orders/{id}/status` — proposed |
| UI feature | order-detail status action (admin: confirm dialog) |
| Mutation | `updateOrderStatus(orderId, nextStatus, {admin?, providerId?, note?})` (`demo-repository.ts:317`) |
| Auth / Role | seller (own, limited) / admin (any valid) |
| Confidence | **Confirmed** |

**Request body:** wire `OrderTransition = { status: OrderStatus, note?: string ≤500 }`.

**Transition graph (Confirmed, `ORDER_TRANSITIONS`):**
`pending → [confirmed, cancelled]`; `confirmed → [shipped, cancelled]`; `shipped → [completed]`;
`completed → [refunded]`; `cancelled → []`; `refunded → []`.

**Authority (Confirmed):**
- **Provider (seller):** only `pending→confirmed` and `confirmed→shipped`, and only when
  `providerId === order.sellerId`. Any other transition → `forbidden`.
- **Admin:** any graph-valid transition (`admin: true` bypasses the provider restriction).

**Side-effects (Confirmed):**
- `completed` → sets `completedAt = now` (starts the 7-day wallet hold).
- `cancelled` → sets `cancelledAt = now`, **`refundToman = 0`**.
- `refunded` → sets `refundedAt = now`, **`refundToman = orderSubtotalToman(order)`** (full refund).
- Writes an audit entry: `actor: admin|provider`, `action: "order.{nextStatus}"`,
  `summary: "{number}: {old} → {new}"`, `reason: note`.

**Response:** `MutationResult` → HTTP mapping ([responses.md §3.3](../schemas/responses.md)):
`{ok:true}` → `200` (updated `DemoOrder`); `notFound→404`, `forbidden→403`,
`invalidTransition→409` (**OQ-IDEMP-1**: conflict vs 422 — recommend 409), `invalidInput→422`.

**Errors:** `401`, `403` (wrong role/owner or provider attempting an admin-only transition),
`404`, `409` invalid transition, `422` unknown status. **Frontend integration:** admin uses
`window.confirm` before transition; on success the demo repository notifies listeners → detail/list/
financials/wallet re-render. **Financial side-effects propagate to the wallet/ledger**
([finance.md](finance.md)) — completing/refunding an order changes `WalletSummary`. **Cache:**
invalidate order detail, order lists, wallet, analytics.

---

## 4. Wire `orderSchema` vs `DemoOrder`

Wire `orderSchema = {...lifecycle, number, sellerId, buyerName, status, items[], refundToman,
commissionRateBps}`. `DemoOrder` adds the **transition timestamps** `completedAt?/cancelledAt?/
refundedAt?` (the wire lacks them) — these drive financial realization and the ledger
(**OQ-LEDGER-1**). The backend must persist these timestamps. `OrderFinancials` is **derived**, not a
wire field — the backend may compute server-side or return the inputs for client derivation.

---

## 5. Open questions for this module

- **OQ-LEDGER-1:** transition timestamps absent from wire; required for wallet/ledger derivation.
- **OQ-IDEMP-1:** invalid-transition status (409 vs 422); transition idempotency/concurrency
  (`version`/`If-Match` — proposed, not implemented).
- **OQ-PAGE-1 / OQ-SORT-1:** order list pagination/sort (client-side table today).
- **OQ-MONEY-2:** confirm Toman + basis-points commission rounding (`BigInt`, +5000/10000).

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).