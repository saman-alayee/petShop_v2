# Authorization

Roles, ownership rules, per-operation access, and status-transition authority. Evidence:
`src/lib/auth/policy.ts` (`authorize`), `src/lib/api/schemas.ts` (`roleSchema`),
`src/features/dashboard/data/demo-repository.ts` (ownership + transition guards),
`src/features/dashboard/domain/ownership.ts`, the two `(dashboard)` layouts,
`docs/backend-api/AUTHORIZATION_MATRIX.md`. AGENTS.md §5, §9.

> **Frontend scoping is UX, not security.** `domain/ownership.ts` says so explicitly: a `seller` can
> still open `/dashboard/pets`; it renders scoped/empty data. Hiding a sidebar link is not access
> control. Real enforcement must be **server-side per operation** once an API exists. The rules below
> are the contract the backend must enforce — the client guards are a preview of them.

---

## 1. Roles (Confirmed — `roleSchema`)

`customer | seller | pet_lister | shelter_operator | admin`.

| Role | Panel access | Scope |
| --- | --- | --- |
| `customer` | none | storefront only; denied both panels |
| `seller` | `/dashboard/*` | own products, orders, payouts, wallet, analytics |
| `pet_lister` | `/dashboard/*` | own **sale** pet listings (`sale.seller.id`) |
| `shelter_operator` | `/dashboard/*` | own **adoption** pet listings (`adoption.shelter.id`) + own shelters |
| `admin` | `/admin/*` (+ cross-link to `/dashboard`) | everything; **bypasses ownership** |

Anonymous visitors browse the storefront; there is no authenticated customer panel.

---

## 2. The decision function (Confirmed — `policy.ts:11`)

`authorize(state, roles, ownerId?, now = Date.now()) → AccessDecision`. Evaluation order:
1. `state.status === "unavailable"` → **`unavailable`**
2. `state.status !== "authenticated"` → **`unauthenticated`**
3. `sessionSchema.safeParse` fails → **`unauthenticated`**
4. `Date.parse(expiresAt) ≤ now` → **`expired`**
5. `session.status === "suspended"` → **`suspended`**
6. `!roles.includes(session.role)` → **`forbidden`**
7. `ownerId !== undefined && role !== "admin" && ownerId !== (providerId ?? userId)` → **`forbidden`**
8. otherwise → **`allowed`**

`AccessDecision` = `allowed | unavailable | unauthenticated | expired | suspended | forbidden`.
**Admin bypasses ownership** (step 7). Ownership compares against `providerId ?? userId`. This is the
**single decision function**; the backend should mirror its order and semantics. `requireAccess()`
wraps it (throws `AUTH_<DECISION>`) but is unused by app code.

**Proposed HTTP mapping (Inferred):** `unavailable`→503, `unauthenticated`→401, `expired`→401,
`suspended`→403, `forbidden`→403, `allowed`→proceed. The client maps 401→`UNAUTHENTICATED`,
403→`FORBIDDEN` (`errors.ts`).

---

## 3. Ownership rules (Confirmed — `demo-repository.ts`)

Provider scoping (`getProviderDemoDataFor`) — the backend must enforce the same filters server-side:

| Provider kind | Owned records | Filter |
| --- | --- | --- |
| `seller` | products, orders, payouts, sellers, content states, audit | `product.seller.id === provider.id`; `order.sellerId === provider.id`; `payout.sellerId === provider.id`; audit by owned product/order/payout ids |
| `pet_lister` | pets (sale), content states, audit | `pet.kind === "sale" && pet.sale.seller.id === provider.id` |
| `shelter_operator` | pets (adoption), shelters, content states, audit | `pet.kind === "adoption" && pet.adoption.shelter.id === provider.id`; `shelter.id === provider.id` |

- `deleteProviderDemoRecord(kind, id)` checks the record is in the **scoped** set before deleting;
  returns `false` (→ forbidden) otherwise.
- `requestPayout(sellerId, amount, providerId)` requires `providerId === sellerId` (→ forbidden).
- `updateOrderStatus` non-admin requires `providerId === order.sellerId` (→ forbidden).
- The listing form gates create by workspace kind: `workspaceSaleDenied`, `workspaceAdoptionDenied`,
  `adoptionShelterRequired` (a shelter operator must have a shelter to create an adoption listing).

**Server-managed identity:** the client must **never** supply `ownerId`/`sellerId`/`role`/`price` as
trusted input. The backend derives ownership from the authenticated session (`providerId ?? userId`),
not from the request body (shared.md cross-cutting rules). The demo form sets `seller.id = admin ?
"platform" : provider.id` — a client convenience the backend must replace with session-derived owner.

---

## 4. Per-operation access matrix

Public = no auth. `/me/*` = authenticated provider, scoped to self. `/admin/*` = admin only.
Cross-referenced with `docs/backend-api/API_CONTRACT.md` and `AUTHORIZATION_MATRIX.md`.

### 4.1 Public (storefront)
| Operation | Access |
| --- | --- |
| `GET /products`, `/products/{id}`, `/products/{id}/related` | public |
| `GET /pets`, `/pets/{id}` | public |
| `GET /shelters`, `/shelters/{id}`, `/shelters/{id}/pets` | public |
| `GET /catalog/categories` (species/cities) | public |
| `GET /blog/posts`, `/blog/posts/{id}` | public (published only) |
| `GET /content/{type}/{id}/comments`, `/questions` | public (read) |
| `POST /reports` | public (anonymous in demo) |

### 4.2 Provider self-service (`/me/*`)
| Operation | Roles | Ownership |
| --- | --- | --- |
| `GET/POST/PUT/DELETE /me/products[/{id}]` | seller | own products |
| `GET/POST/PUT/DELETE /me/pets[/{id}]` | pet_lister, shelter_operator | own listings (sale / adoption resp.) |
| `GET/PUT/DELETE /me/shelters[/{id}]` | shelter_operator | own shelters; **no create** |
| `GET /me/orders`, `/me/orders/{id}`; `PATCH /me/orders/{id}/status` | seller | own orders; limited transitions (§5) |
| `GET /me/payouts`; `POST /me/payouts` | seller | own payouts |
| `GET /me/wallet`, `/me/wallet/transactions` | seller | own wallet/ledger |
| `GET /me/analytics` | seller, pet_lister, shelter_operator | own metrics |
| `PUT/DELETE /me/favorites/{type}/{entityId}`; `GET /me/favorites` | any authenticated | self |
| `GET/PUT/DELETE /me/cart`; `GET/PUT/DELETE /me/adoption-list` | any authenticated | self |

**Note:** favorites/cart/adoption are **client-only today** (no role gate in the UI — anonymous
visitors use them via localStorage). The `/me/*` server contract implies authentication; the backend
must decide whether anonymous shopping sync is allowed (OQ-SHOP-1). The wire roles for these are
**Inferred**.

### 4.3 Admin (`/admin/*`)
| Operation | Roles |
| --- | --- |
| `GET/POST/PUT/DELETE /admin/products[/{id}]` | admin |
| `GET/POST/PUT/DELETE /admin/pets[/{id}]` | admin |
| `GET/POST/PUT/DELETE /admin/shelters[/{id}]` | admin (create allowed) |
| `GET/POST/PUT/DELETE /admin/articles[/{id}]` | admin |
| `GET /admin/orders`, `/admin/orders/{id}`; `PATCH /admin/orders/{id}/status` | admin (any transition) |
| `GET /admin/payouts`; `PATCH /admin/payouts/{id}` (decide) | admin |
| `GET /admin/providers` | admin |
| `GET /admin/reports`; `PUT /admin/reports/{id}/assignment`, `/decision`; `POST /admin/reports/{id}/restore` | admin |
| `PUT /admin/content/{type}/{id}/state` | admin |
| `GET /admin/analytics`, `/admin/activity` | admin |
| `POST /admin/demo/reset` (`clearDemoOverrides`) | admin — **demo-only, no production equivalent** |

---

## 5. Status-transition authority (Confirmed — `demo-repository.ts`, `domain/money.ts`)

### 5.1 Orders
`ORDER_TRANSITIONS`: pending→[confirmed,cancelled], confirmed→[shipped,cancelled],
shipped→[completed], completed→[refunded], cancelled→[], refunded→[].
- **Provider (seller):** only `pending→confirmed` and `confirmed→shipped`. Any other → `forbidden`.
- **Admin:** any valid transition. Invalid transition (either actor) → `invalidTransition`.
- Financial side-effects on transition: entities.md §5, [workflows/order-lifecycle.md](workflows/order-lifecycle.md).

### 5.2 Payouts
`payoutTransitions`: requested→[approved,rejected], approved→[paid,rejected], paid→[], rejected→[].
- **Admin only** (`updatePayoutStatus` returns `forbidden` for non-admin).
- →`paid` additionally requires `wallet.availableToman ≥ 0` (else `insufficientFunds`).
- **Provider** may only **request** (`requestPayout`), not decide.

### 5.3 Reports / moderation
- `assignDemoReport`: not allowed on resolved/dismissed (→ `invalidTransition`); admin.
- `resolveDemoReport`: not allowed on resolved/dismissed; note 5–500; content decisions
  (hidden/restricted/removed/restored) require the target to exist (→ `unsupported`); admin.
- `restoreReportedContent`: requires status resolved + decision hidden/restricted + the **owning
  report** (`current.reportId === reportId`) + state hidden/review; admin. A newer decision or
  already-restored state must not be overwritten (→ `invalidTransition`).
- `setContentState`: admin (or provider actor for own content — Inferred); target must exist.

### 5.4 Articles
`saveArticle` / `deleteArticle`: admin only. Publish/unpublish/archive are status changes within
`saveArticle`; duplicate slug → `invalidInput`.

---

## 6. Frontend integration & states

- **Permission-denied:** layouts render `<AuthStatus title="access-denied" />` (fail closed). Mutation
  `forbidden` → localized `actionForbidden` message (`role="alert"`).
- **Role-dependent UI:** `dashboard-shell.tsx` filters sidebar links by workspace kind; `ProviderWallet`
  / order pages render `SellerOnlyFallback` for non-sellers. **Hiding a link is not access control** —
  the backend must still enforce §4–5 per request.
- **Suspended/expired:** `authorize` returns `suspended`/`expired`; the UI renders the corresponding
  `AuthStatus` card (`/account/suspended`, `/account/session-expired`). No automatic refresh.
- **Ownership errors:** a provider acting on another's record gets `forbidden` (403). The backend must
  re-check ownership server-side even when the UI hides the action.