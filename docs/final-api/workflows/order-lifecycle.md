# Workflow — Order Lifecycle

Order status transitions and their financial side-effects. Operations:
[orders.md §1–§3](../endpoints/orders.md). Financial derivation:
[finance.md §1–§3](../endpoints/finance.md), [schemas/entities.md](../schemas/entities.md) (Order,
OrderFinancials, LedgerEntry). Authority: [AUTHORIZATION.md](../AUTHORIZATION.md).

> **Demo-local today.** `updateOrderStatus(orderId, nextStatus, {admin?, providerId?, note?})`
> (`demo-repository.ts:317`) mutates the in-memory `DemoOrder`, writes an audit entry, and notifies
> listeners. The wallet/ledger are **derived** from order state (`domain/finance.ts`), never stored —
> replaying a transition cannot double-credit. The backend must persist the transition timestamps
> (`completedAt/cancelledAt/refundedAt`) that the wire `orderSchema` lacks (**OQ-DATE-1 / OQ-LEDGER-1**).

---

## 1. States and transition graph (Confirmed)

`OrderStatus = pending | confirmed | shipped | completed | cancelled | refunded`.

```
pending ──► confirmed ──► shipped ──► completed ──► refunded
   │            │
   └─► cancelled◄┘        (cancelled and refunded are terminal)
```

`ORDER_TRANSITIONS` (Confirmed): `pending → [confirmed, cancelled]`; `confirmed → [shipped, cancelled]`;
`shipped → [completed]`; `completed → [refunded]`; `cancelled → []`; `refunded → []`.
An edge not in this map → `invalidTransition`.

---

## 2. Authority (Confirmed)

| Actor | Allowed transitions | Ownership guard |
| --- | --- | --- |
| **Provider (seller)** | only `pending→confirmed`, `confirmed→shipped` | `providerId === order.sellerId`, else `forbidden` |
| **Admin** | any graph-valid edge (`admin:true` bypasses the provider restriction) | none (admin sees all orders) |

A seller attempting `shipped→completed`, `completed→refunded`, or any cancellation → `forbidden`
(those are admin-only in the demo). **Frontend scoping is UX, not security** — the backend must
re-check role + ownership per operation ([AUTHORIZATION.md](../AUTHORIZATION.md)).

---

## 3. Steps (provider confirm/ship; admin any)

1. **UI:** `/dashboard/orders/[id]` (seller) or `/admin/orders/[id]` (admin) → status action. Admin
   wraps the transition in `window.confirm`; the seller action is limited to the two allowed edges.
2. **Request:** `PATCH /me/orders/{id}/status` or `PATCH /admin/orders/{id}/status`, body
   `OrderTransition = { status: OrderStatus, note?: string ≤500 }` ([requests.md](../schemas/requests.md)).
3. **Mutation (Confirmed):** validate the edge against `ORDER_TRANSITIONS`; validate authority; then:
   - `completed` → `completedAt = now` (starts the **7-day** wallet hold, `MONEY_HOLD_DAYS`).
   - `cancelled` → `cancelledAt = now`, **`refundToman = 0`**.
   - `refunded` → `refundedAt = now`, **`refundToman = orderSubtotalToman(order)`** (full subtotal refund).
   - `updatedAt = now`; write audit `{actor: admin|provider, action: "order.{nextStatus}",
     summary: "{number}: {old} → {new}", reason: note}`.
4. **Response:** `MutationResult` → HTTP ([responses.md §3.3](../schemas/responses.md)): `{ok:true}` →
   `200` updated `DemoOrder`; `notFound→404`, `forbidden→403`, `invalidTransition→409`
   (**OQ-IDEMP-1**: recommend 409), `invalidInput→422`.
5. **Post-success (Confirmed):** repository notifies listeners → order detail, order lists, financial
   KPIs, wallet, and analytics re-render. **Cache invalidation:** order detail + lists + wallet +
   ledger + analytics + activity feed.

---

## 4. Financial side-effects (Confirmed, derived)

`buildSellerLedger` (`domain/finance.ts`) replays realized orders into signed ledger entries:

| Transition | Ledger effect | Timing |
| --- | --- | --- |
| `→ completed` | `sale_credit` = `subtotalToman − grossCommission` (positive) | `at = completedAt`, `availableAt = completedAt + 7d` |
| `→ refunded` | `refund_debit` = `−(refundToman − refundCommission)` (negative) | `at = refundedAt`, available immediately |
| `→ cancelled` | none (`refundToman = 0`, not realized) | — |

`isRealizedStatus` gates which orders contribute. `walletSummary` sums entries by `availableAt <= asOf`
into `availableToman`, later entries into `pendingEarningsToman`; `availableToman = available − reserved`
(**can be negative** — **OQ-WALLET-1**). `OrderFinancials` (subtotal, commission, refund, netSales,
sellerEarnings) is **derived**, not a wire field; the backend may compute server-side or return inputs.

**Commission:** integer **basis points** (`commissionRateBps`, 800 = 8%, max 10000). Money is integer
**Toman** throughout the panel (contrast: public pet sale price is Rial — **OQ-MONEY-1**).

---

## 5. Failure behavior

- **Invalid edge / unknown status:** `invalidTransition` / `invalidInput` → `409` / `422`; UI keeps the
  prior state, no optimistic update.
- **Wrong owner / role:** `forbidden` → `403`; seller cannot perform admin-only edges.
- **Missing order:** `notFound` → `404` → detail page `notFound()` / `recordNotFound`.
- **Concurrency / replay:** no `version`/`If-Match`/idempotency key today (**OQ-IDEMP-1**). Because the
  ledger is derived from final state, a duplicate transition request must be rejected by the graph
  (e.g. `completed→completed` is invalid) rather than double-credited.

## 6. Open questions
OQ-DATE-1, OQ-LEDGER-1, OQ-IDEMP-1, OQ-WALLET-1, OQ-MONEY-1. See [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).