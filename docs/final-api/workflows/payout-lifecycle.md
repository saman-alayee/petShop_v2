# Workflow — Payout Lifecycle

Seller payout request → admin approve/reject → pay, with fund reservation. Operations:
[finance.md §1, §4–§6](../endpoints/finance.md). Wallet/ledger derivation:
[schemas/entities.md](../schemas/entities.md) (WalletSummary, LedgerEntry, DemoPayout),
`domain/finance.ts`. Authority: [AUTHORIZATION.md](../AUTHORIZATION.md).

> **Demo-local today.** `requestPayout` (`demo-repository.ts:379`) and `updatePayoutStatus`
> (`demo-repository.ts:352`) mutate `DemoPayout` records and write audit entries. The wallet is
> **derived** (`walletSummary`), so reservation and paid-out totals are computed from payout status,
> never stored as a mutable balance. Money is integer **Toman**; commission is integer **basis points**.

---

## 1. States and transition graph (Confirmed)

`PayoutStatus = requested | approved | paid | rejected`.

```
requested ──► approved ──► paid      (paid, rejected terminal)
     │            │
     └─► rejected◄┘
```

`requested → [approved, rejected]`; `approved → [paid, rejected]`; `paid → []`; `rejected → []`.

---

## 2. Fund reservation model (Confirmed, derived)

`walletSummary` (`domain/finance.ts`) computes, for a seller:

- **available** = Σ ledger entries with `availableAt <= asOf` (sale credits after the 7-day hold, minus
  refund debits and paid-out debits).
- **reserved** = Σ `amountToman` of payouts in `requested` **or** `approved` status with
  `requestedAt <= asOf`.
- **`availableToman = available − reserved`** → **can be negative** (**OQ-WALLET-1**).
- **pendingEarningsToman** = Σ entries with `availableAt > asOf` (still in hold).
- **paidOutToman** = Σ `payout_paid` ledger debits (absolute).

So requesting/approving a payout **reserves** funds (reduces `availableToman`); paying it converts the
reservation into a `payout_paid` debit (reduces `available`, increases `paidOutToman`, clears reserved);
rejecting it **releases** the reservation (payout no longer counted in reserved).

---

## 3. Step A — Seller requests a payout (Confirmed)

1. **UI:** `/dashboard/wallet` payout-request form (**seller-only**; the wallet/ledger pages are hidden
   for `pet_lister`/`shelter_operator` workspaces).
2. **Request:** `POST /me/payouts`, body `PayoutInput = { amountToman: money }`.
3. **Validation (Confirmed, in order):**
   - `providerId === sellerId` → else `forbidden` (`403`).
   - `isIntegerToman(amount) && amount > 0` → else `invalidInput` (`422`). The form enforces integer +
     positive before submit.
   - `amount ≤ wallet.availableToman` → else `insufficientFunds` (`409`, **OQ-IDEMP-1**).
4. **Mutation:** create `DemoPayout { id: crypto.randomUUID(), sellerId, amountToman,
   status: "requested", requestedAt: now }`; audit `{actor: provider, action: "payout.requested"}`.
5. **Response:** `{ok:true}` → `201` created `DemoPayout`. **Post-success:** `reservedToman` increases,
   `availableToman` decreases; wallet KPIs + payout table re-render. **Cache:** wallet, payouts, ledger.

---

## 4. Step B — Admin decides (Confirmed)

1. **UI:** `/admin/finance` payout actions (approve / reject / mark paid).
2. **Request:** `PATCH /admin/payouts/{id}`, body `PayoutDecision = { status: "approved"|"paid"|"rejected",
   note: 1–500 }`.
3. **Authority:** non-admin → `forbidden` (`403`). Validate the edge against the graph → else
   `invalidTransition` (`409`).
4. **Fund check (Confirmed):** `paid` requires `wallet.availableToman ≥ 0` → else `insufficientFunds`
   (`409`). (Approve/reject do not re-check funds; the reservation already holds the amount.)
5. **Side-effects:** `decidedAt = now`; `paid` also sets `paidAt = now`; `note → decisionNote`. Audit
   `{actor: admin, action: "payout.{nextStatus}"}`.
6. **Response:** `{ok:true}` → `200` updated `DemoPayout`. **Post-success:**
   - `approved` → still reserved (no ledger change).
   - `paid` → ledger gains `payout_paid` debit `−amountToman` (`at = paidAt`); `paidOutToman` increases;
     reservation cleared.
   - `rejected` → reservation released; `availableToman` restored.
   **Cache:** payouts, wallet, ledger, analytics, activity feed.

---

## 5. Failure behavior

- **Insufficient funds** (request `> available`, or pay when `available < 0`): `insufficientFunds` →
  `409`; UI shows the validation error, no state change.
- **Non-integer / non-positive amount:** `invalidInput` → `422`.
- **Wrong role/owner:** `forbidden` → `403` (seller cannot decide; non-owner cannot request).
- **Invalid edge** (e.g. `paid→approved`, `requested→paid`): `invalidTransition` → `409`.
- **Missing payout:** `notFound` → `404`.
- **Concurrency:** no `version`/idempotency key (**OQ-IDEMP-1**). Two concurrent requests could each
  pass the `≤ available` check before either reserves — the backend must serialize reservation
  (transaction / row lock) to prevent over-draw. This is a **backend decision**, not implemented today.

## 6. Open questions
OQ-WALLET-1, OQ-LEDGER-1, OQ-IDEMP-1, OQ-MONEY-2, OQ-DATE-1. See [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).