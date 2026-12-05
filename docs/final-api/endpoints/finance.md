# Endpoint Module — Finance (Wallet, Payouts, Ledger)

Seller wallet/ledger/payouts (`/me`) and admin payout decisions + seller-wallet read (`/admin`).
Canonical shapes: [entities.md §9](../schemas/entities.md) (`WalletSummary`, `LedgerEntry`) and
[entities.md §6](../schemas/entities.md) (`DemoPayout`), [requests.md §6](../schemas/requests.md)
(`PayoutInput`, `PayoutDecision`), [responses.md §3.4,§4](../schemas/responses.md),
[enums.md §6](../schemas/enums.md). Full flow: [workflows/payout-lifecycle.md](../workflows/payout-lifecycle.md).

> **No backend exists.** Wallet/ledger are **derived client-side** (`domain/finance.ts`); payouts are
> demo-repository records. **Two critical gaps:** the wire `walletSchema` has **different field names**
> and forbids the **negative `availableToman`** the UI produces (**OQ-WALLET-1**); and **no ledger
> endpoint/schema exists** despite `/dashboard/wallet/transactions` rendering it (**OQ-LEDGER-1**).
> Money is integer **Toman**; ledger amounts are **signed**. Hold period = **7 days** (`MONEY_HOLD_DAYS`).

---

## 1. `getWallet` — seller wallet summary (Confirmed shape)

| | |
| --- | --- |
| Method / Path | `GET /me/wallet` (proposed) |
| UI feature | `/dashboard/wallet` KPIs (seller-only) |
| Source | `walletSummary(orders, payouts, sellerId, asOf)` (`finance.ts:89`) |
| Auth / Role | seller (own) |
| Confidence | **Confirmed** (shape); path **Inferred** |

**Request:** none (seller inferred from session). **Response:** `200` **`WalletSummary`**
([entities.md §9.1](../schemas/entities.md)): `{ sellerId, availableToman, pendingEarningsToman,
reservedToman, paidOutToman, netEarningsToman, salesToman, refundsToman }` — all integer Toman.
**`availableToman` can be NEGATIVE** (`available − reserved`).

**Derivation (Confirmed):** from the derived ledger (§3): `available` = Σ ledger amounts with
`availableAt ≤ asOf` minus `reserved`; `reserved` = Σ requested/approved payouts with
`requestedAt ≤ asOf`; `pendingEarnings` = Σ ledger amounts with `availableAt > asOf` (7-day hold);
`paidOut` = Σ |payout_paid|; `netEarnings` = Σ all ledger amounts; `sales`/`refunds` = Σ realized-order
netSales/refund. `asOf` = `walletAsOf()` (max of demo anchor and now).

**Wire divergence (OQ-WALLET-1, critical):** wire `walletSchema = { sellerId, earnedToman,
refundedToman, commissionToman, reservedToman, paidToman, availableToman }` — **all non-negative
`money`**, renames `paidOutToman→paidToman`, adds `earnedToman`/`commissionToman`, and **lacks**
`pendingEarningsToman`/`netEarningsToman`/`salesToman`. The backend must return the `WalletSummary`
shape (or the UI changes — owner decision). **Errors:** `401`, `403` (seller-only).

---

## 2. `adminGetSellerWallet` — admin read-only wallet (Inferred)

| | |
| --- | --- |
| Method / Path | `GET /admin/sellers/{id}/wallet` (proposed) |
| UI feature | `/admin/sellers/[id]` wallet link (read-only) |
| Source | `walletSummary(...)` for the target seller |
| Auth / Role | admin |
| Confidence | **Confirmed** (shape); path **Inferred** |

**Response:** `200` `WalletSummary` for `{id}`. Same divergence as §1. **Errors:** `401/403/404`.
Admin finance also shows **aggregate wallet liability** (`adminMetrics.walletLiabilityToman` =
Σ max(0, available) + pending + reserved across sellers — [analytics.md](analytics.md)).

---

## 3. `listLedger` — seller transactions (Confirmed shape; **no wire endpoint**)

| | |
| --- | --- |
| Method / Path | `GET /me/wallet/transactions` (proposed — **OQ-LEDGER-1**) |
| UI feature | `/dashboard/wallet/transactions` ledger table (seller-only) |
| Source | `buildSellerLedger(orders, payouts)` (`finance.ts:31`) — **derived, never stored** |
| Auth / Role | seller (own) |
| Confidence | **Confirmed** (shape); endpoint **Unconfirmed — Backend decision required** |

**Request:** query pagination/date-range (**Inferred**). **Response:** `200` array of **`LedgerEntry`**
([entities.md §9.2](../schemas/entities.md)): `{ id, sellerId, type: "sale_credit"|"refund_debit"|
"payout_paid", amountToman: SIGNED int, at: timestamp, availableAt: timestamp, orderId?, payoutId? }`.

**Derivation (Confirmed):**
- `sale_credit` = `subtotal − grossCommission` at `completedAt`, `availableAt = completedAt + 7 days`.
- `refund_debit` = `−(refund − refundCommission)` at `refundedAt`, available immediately.
- `payout_paid` = `−amount` at `paidAt`, available immediately.
- Sorted by `at` then `id`. Derived (not stored) so **replaying a sale cannot double-credit**.

**Gap (OQ-LEDGER-1, critical):** **no wire schema or proposed endpoint exists** for the ledger; wire
`money` is non-negative but ledger amounts are **signed**. The backend must add a ledger/transactions
listing contract with a signed-integer amount type. **Errors:** `401`, `403`. **Frontend integration:**
seller-only table; recomputed from orders/payouts on every render today.

---

## 4. `meListPayouts` / `adminListPayouts` — payout lists (Confirmed)

| | |
| --- | --- |
| Method / Path | `GET /me/payouts` (seller); `GET /admin/payouts` (admin) — proposed |
| UI feature | `/dashboard/wallet` payouts table; `/admin/finance` payout queue |
| Source | `selectScopedPayouts(data, sellerId?)`; `payoutStatusCounts` |
| Auth / Role | seller (own) / admin (all) |
| Confidence | **Confirmed** |

**Request — query:** `status?` filter (`PayoutStatus`), pagination (**Inferred**). **Response:** `200`
page envelope of **`DemoPayout`** ([entities.md §6](../schemas/entities.md)): `{ id, sellerId,
amountToman, status: "requested"|"approved"|"paid"|"rejected", requestedAt, decidedAt?, paidAt?,
decisionNote? }`. Wire `payoutSchema = {...lifecycle, sellerId, amountToman, status, decisionNote?}`
— lacks the `requestedAt/decidedAt/paidAt` timestamps (the wire uses `createdAt/updatedAt`);
**OQ-LEDGER-1** (timestamps drive the ledger). **Errors:** `401`, `403`.

---

## 5. `requestPayout` — seller payout request (Confirmed)

| | |
| --- | --- |
| Method / Path | `POST /me/payouts` (proposed) |
| UI feature | `/dashboard/wallet` payout-request form (seller-only) |
| Mutation | `requestPayout(sellerId, amountToman, providerId)` (`demo-repository.ts:379`) |
| Auth / Role | seller (own) |
| Confidence | **Confirmed** |

**Request body:** wire `PayoutInput = { amountToman: money }`. **Validation (Confirmed):**
`providerId === sellerId` (else `forbidden`); `isIntegerToman(amount) && amount > 0` (else
`invalidInput`); `amount ≤ wallet.availableToman` (else `insufficientFunds`). **Response:**
`MutationResult` `{ok:true}` → `201` with the created `DemoPayout` (`status: "requested"`,
`requestedAt: now`, id = `crypto.randomUUID()`); `forbidden→403`, `invalidInput→422`,
`insufficientFunds→409` (**OQ-IDEMP-1**: recommend 409/422 — backend decision). Audit:
`actor: provider`, `action: "payout.requested"`. **Errors:** `401`, `403`, `422`, `409`.
**Frontend integration:** integer + insufficient-funds validation in the form; on success the wallet
`reservedToman` increases and `availableToman` decreases. **Cache:** invalidate wallet, payouts, ledger.

---

## 6. `decidePayout` — admin approve/reject/pay (Confirmed)

| | |
| --- | --- |
| Method / Path | `PATCH /admin/payouts/{id}` (proposed) |
| UI feature | `/admin/finance` payout actions |
| Mutation | `updatePayoutStatus(payoutId, nextStatus, {admin?, note?})` (`demo-repository.ts:352`) |
| Auth / Role | admin only |
| Confidence | **Confirmed** |

**Request body:** wire `PayoutDecision = { status: "approved"|"paid"|"rejected", note: 1–500 }`.
**Transition graph (Confirmed):** `requested → [approved, rejected]`; `approved → [paid, rejected]`;
`paid → []`; `rejected → []`. **Authority:** non-admin → `forbidden`. **Fund check (Confirmed):**
`paid` requires `wallet.availableToman ≥ 0` (else `insufficientFunds`). **Side-effects:** sets
`decidedAt = now`; `paid` also sets `paidAt = now`; `note` → `decisionNote`. Audit: `actor: admin`,
`action: "payout.{nextStatus}"`.

**Response:** `MutationResult` → `{ok:true}` `200` (updated `DemoPayout`); `forbidden→403`,
`notFound→404`, `invalidTransition→409`, `insufficientFunds→409`. **Errors:** `401`, `403`, `404`,
`409`, `422`. **Frontend integration:** admin finance KPIs + payout table; on `paid` the ledger gains a
`payout_paid` debit and `paidOutToman` increases. **Cache:** invalidate payouts, wallet, ledger,
analytics.

---

## 7. Open questions for this module

- **OQ-WALLET-1 (critical):** wire wallet field names + non-negative constraint vs UI `WalletSummary`
  (negative `availableToman`, `pendingEarnings`/`netEarnings`/`sales`).
- **OQ-LEDGER-1 (critical):** no ledger endpoint/schema; signed amounts; payout timestamps absent from wire.
- **OQ-IDEMP-1:** `insufficientFunds`/`invalidTransition` HTTP status; payout concurrency.
- **OQ-MONEY-2:** Toman + 7-day hold + BigInt commission rounding.

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).