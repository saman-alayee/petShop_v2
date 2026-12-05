# Workflow — Shopping (Local Favorites / Cart / Adoption + Proposed Server Sync)

The client-side shopping lists and the proposed `/me` sync contract. Operations:
[shopping.md §1–§5](../endpoints/shopping.md). State model: `features/shopping/store.ts`,
`features/shopping/model.ts`. Entities: [schemas/entities.md](../schemas/entities.md). Session:
authentication is implemented (NextAuth) and specified in
[final-auth-system/](../final-auth-system/README.md) — out of scope here.

> **LOCAL-ONLY today (Confirmed).** Shopping is a **zustand + `localStorage`** store — key
> **`pet-shop-shopping-v1`**, `version: 4`, `skipHydration: true`, `partialize`. There is **no server
> sync, no checkout, and no payment** (owner rule). The `/me/*` contracts below are **Inferred
> proposals** for when a backend + session exist. **Only products are purchasable**; pets/shelters are
> favorited or saved for adoption, **never added to a commercial cart**.

---

## 1. Hydration gate (Confirmed)

1. `ShoppingHydrator` (mounted in the locale layout) calls `persist.rehydrate()` on the client.
2. A **`hydrated` flag** gates the UI; lists render **skeletons** (`shopping-skeletons.tsx`) until
   hydrated — never read `localStorage` during render (SSR mismatch).
3. `safeStorage` **deletes corrupt or unknown-version** data. `parseShoppingData` accepts versions
   `[1,2,3,4]`, **dedupes by composite key**, and validates `isSafeHref`
   (`startsWith("/") && !startsWith("//")`).

---

## 2. Identity schemes (Confirmed, `model.ts`)

| Concept | Composite key | Stored shape |
| --- | --- | --- |
| Favorite | `favoriteId = "${type}::${id}"` | `FavoriteItem` (union `product\|pet\|shelter\|blog`) + **`CardSnapshot`** |
| Cart line | `cartLineId = "${id}::${variantId ?? "default"}"` | `CartLine {item: ShopItem, quantity}` |
| Adoption save | `adoptionId = id` (entity id) | `AdoptionItem` + `CardSnapshot` + optional `status` |

Favorites/adoption store a **`CardSnapshot`** (price/oldPrice/discount/avatar/brand/breed/gender/age/
adoptionStatus/kind/address/phone/author/slug…) so saved lists **rebuild cards without refetching**.

---

## 3. Steps — favorite / cart / adoption mutations (Confirmed client behavior)

**Favorite (any entity type):**
1. **UI:** favorite button — a **sibling outside the card link** (never a nested interactive element).
   `/Favorites` tabs are **client state** (no tab query params).
2. `toggleFavorite` adds/removes by `favoriteId`, storing the `CardSnapshot`. Dedupe is silent.
3. **Proposed sync:** `PUT /me/favorites/{type}/{entityId}` / `DELETE …` → `200` `favoriteSchema[]`.

**Cart (products only):**
1. **UI:** purchase-card "add to cart" (variant-aware); `/Cart` quantity steppers + subtotal.
2. `addCartLine` **rejects `inStock === false`**, **clamps quantity to `stockCount`**;
   `setCartQuantity` **removes the line** when quantity < 1 or stock < 1; `cartSubtotal` derives the
   total. `clearCart` empties it.
3. **Proposed sync:** `PUT /me/cart` (`cartLineInputSchema {productId, variantId, quantity: 1–999}`),
   `DELETE /me/cart/{lineId}`, `DELETE /me/cart`. `lineId` is the **composite `cartLineId`** — the
   backend must accept a composite key or issue a server line id (**OQ-SHOP-1 / OQ-ID-1**). The backend
   must **re-validate price/stock at sync time** (client clamping is not authoritative).

**Adoption save (pets):**
1. **UI:** save-for-adoption button; `/Adoption` list rebuilds pet cards from snapshots.
2. `toggleAdoption` adds/removes by `adoptionId`. **This is a saved selection, not an application** —
   no adoption-application processing exists (out of scope).
3. **Proposed sync:** `PUT /me/adoption-list/{petId}` / `DELETE …` → `200` `adoptionSchema {petId,
   savedAt}`.

**Post-success (all):** the persisted store notifies subscribers → buttons/lists/subtotal re-render;
`localStorage` is updated via `partialize`. **No network request occurs today.**

---

## 4. Proposed server-sync strategy (OQ-SHOP-1, backend decision)

The client stores **rich display snapshots**; the wire DTOs store **ids only**. The backend must choose:
1. Return a **projection** with each entry (title, image, href, card fields), **or**
2. Return ids and have the client **batch-refetch** entities, **or**
3. Keep shopping **client-only** (the current reality).

Also unresolved: composite keys vs server ids; cart `version` / optimistic concurrency; stock/price
revalidation; **anonymous→authenticated merge on sign-in** (the session now exists — authentication
is implemented, [final-auth-system/](../final-auth-system/README.md); merge semantics undecided,
**OQ-SHOP-1**).

---

## 5. Failure & edge behavior

- **Out of stock / quantity bounds:** client rejects/clamps; server (proposed) `409` insufficient stock,
  `422` quantity bounds.
- **Unknown entity / variant:** server (proposed) `404`; client snapshots may reference a since-deleted
  entity — the backend must define orphan handling (**OQ-ID-1**).
- **Corrupt / unknown-version storage:** `safeStorage` deletes it; UI re-hydrates empty.
- **Unauthenticated:** all `/me/*` proposals require a session → `401`; today shopping works
  anonymously and locally. Authentication is implemented
  ([final-auth-system/](../final-auth-system/README.md)) but no business backend consumes the session
  yet.
- **No checkout/payment:** explicitly out of scope — do **not** add pets/shelters to a commercial cart
  or invent a payment endpoint (owner rule).

## 6. Open questions
OQ-SHOP-1, OQ-ID-1, OQ-SHELTER-ADOPTION-STATUS. Authentication is implemented
([final-auth-system/](../final-auth-system/README.md)) and excluded from this specification.
See [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).