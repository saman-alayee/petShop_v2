# Endpoint Module — Shopping (Favorites, Cart, Adoption List)

The `/Cart`, `/Favorites`, `/Adoption` surfaces. **These are fully client-side today** (zustand +
`localStorage`, key `pet-shop-shopping-v1`, version 4). The `/me/*` contracts below are **proposed**
server-sync equivalents. Canonical shapes: [entities.md §12](../schemas/entities.md) (`ShopItem`,
`CartLine`, `FavoriteItem`, `AdoptionItem`, `CardSnapshot`), [requests.md §9](../schemas/requests.md),
[enums.md §8](../schemas/enums.md). Full client flow: [workflows/shopping-local.md](../workflows/shopping-local.md).

> **LOCAL-ONLY.** No HTTP today. `src/features/shopping/store.ts` persists to `localStorage`
> (`skipHydration: true`, `ShoppingHydrator` rehydrates). The wire DTOs (`favoriteSchema`,
> `cartSchema`, `adoptionSchema`) carry **ids only**; the client keeps **display snapshots**
> (`CardSnapshot`) so saved lists rebuild cards without refetching (**OQ-SHOP-1**). Composite client
> keys (`favoriteId`, `cartLineId`) are **not** wire ids. Routes are `robots: {index:false, follow:true}`.

---

## 1. Client state model (Confirmed — the source of truth today)

| Concept | Client shape | Composite key | Wire equivalent |
| --- | --- | --- | --- |
| Favorite | `FavoriteItem` (union `product\|pet\|shelter\|blog` + `CardSnapshot`) | `favoriteId = "${type}::${id}"` | `favoriteSchema {type, entityId, id, createdAt}` |
| Cart line | `CartLine {item: ShopItem, quantity}` | `cartLineId = "${id}::${variantId ?? "default"}"` | `cartLineSchema {productId, variantId, quantity, id, title, unitPriceToman, inStock}` |
| Cart | `CartLine[]` + `cartSubtotal` | — | `cartSchema {version, lines, subtotalToman}` |
| Adoption save | `AdoptionItem` (+ `CardSnapshot`, `status?`) | `adoptionId = id` | `adoptionSchema {petId, savedAt}` |

**Rules (Confirmed, `model.ts`):** `addCartLine` rejects `inStock === false`, clamps quantity to
`stockCount`; `setCartQuantity` removes the line when quantity < 1 or stock < 1; `parseShoppingData`
accepts versions `[1,2,3,4]`, dedupes by composite key, validates `isSafeHref` (`startsWith("/") &&
!startsWith("//")`). **Only products are purchasable** — pets/shelters are favorited or saved for
adoption, **never added to a commercial cart** (owner rule). The adoption list is a **saved selection**,
not a formal adoption application.

---

## 2. Favorites — `/me/favorites` (Inferred; LOCAL-ONLY today)

| Op | Method / Path | Client action | Conf |
| --- | --- | --- | --- |
| `listFavorites` | `GET /me/favorites` | hydrate `favorites[]` | I |
| `addFavorite` | `PUT /me/favorites/{type}/{entityId}` | `toggleFavorite` (add) | I |
| `removeFavorite` | `DELETE /me/favorites/{type}/{entityId}` | `toggleFavorite`/`removeFavorite` | I |

**Request:** path `type` ∈ `product|pet|shelter|blog`, `entityId`. Wire `favoriteInputSchema =
{type, entityId}`. **Response:** `200` list of `favoriteSchema` (ids) — but the UI needs the
**`CardSnapshot`** to rebuild cards (**OQ-SHOP-1**): either the backend returns a projection
(title/image/href/price/card fields) or the client refetches each entity. **Errors:** `401`,
`404` unknown entity, `409` duplicate (**Inferred**; client dedupes silently today).
**Frontend integration:** `/Favorites` tabs are **client state** (no tab query params); skeletons
until `hydrated`; favorite buttons are siblings outside the card link.

---

## 3. Cart — `/me/cart` (Inferred; LOCAL-ONLY today)

| Op | Method / Path | Client action | Conf |
| --- | --- | --- | --- |
| `getCart` | `GET /me/cart` | hydrate `cart[]` | I |
| `addLine` / `replaceCart` | `PUT /me/cart` | `addToCart` / `setQuantity` | I |
| `removeCartLine` | `DELETE /me/cart/{lineId}` | `removeFromCart` | I |
| `clearCart` | `DELETE /me/cart` | `clearCart` | I |

**Request:** wire `cartLineInputSchema = {productId, variantId, quantity: 1–999}`. **`lineId` is the
composite `cartLineId`** (`${id}::${variantId ?? "default"}`) — the backend must accept a composite key
or a server-issued line id (**OQ-SHOP-1 / OQ-ID-1**). **Response:** `200` `cartSchema {version, lines,
subtotalToman}`; each line `{id, title, unitPriceToman, inStock}`. **Stock/price revalidation:** the
client clamps to `stockCount` and rejects out-of-stock; the backend must re-validate price/stock at
sync time (**Inferred**). **Errors:** `401`, `404` product/variant, `409` insufficient stock
(**Inferred**), `422` quantity bounds. **No checkout/payment endpoint exists** — out of scope (owner
rule). **Frontend integration:** `/Cart` quantity steppers, subtotal via `cartSubtotal`, skeletons
until hydrated.

---

## 4. Adoption list — `/me/adoption-list` (Inferred; LOCAL-ONLY today)

| Op | Method / Path | Client action | Conf |
| --- | --- | --- | --- |
| `listAdoption` | `GET /me/adoption-list` | hydrate `adoption[]` | I |
| `saveAdoption` | `PUT /me/adoption-list/{petId}` | `toggleAdoption` (add) | I |
| `removeAdoption` | `DELETE /me/adoption-list/{petId}` | `toggleAdoption`/`removeAdoption` | I |

**Request:** path `petId`. Wire `adoptionSchema = {petId, savedAt}`. **Response:** `200` list of
`adoptionSchema`; the UI keeps `AdoptionItem` + `CardSnapshot` + optional `status` (6-value shopping
`AdoptionStatus`) — **OQ-SHOP-1 / OQ-SHELTER-ADOPTION-STATUS**. **Errors:** `401`, `404` unknown pet.
**This is a saved selection, not an application** — no adoption-application processing exists (out of
scope). **Frontend integration:** `/Adoption` list rebuilds pet cards from snapshots; skeletons until
hydrated.

---

## 5. Server-sync divergences (OQ-SHOP-1)

The client stores **rich display snapshots** (`CardSnapshot`: price/oldPrice/discount/expires/avatar/
brand/volume/breed/gender/age/adoptionStatus/kind/isFree/address/phone/author/slug) so saved lists
render without refetching. The wire DTOs store **ids only**. The backend must choose:
1. Return a **projection** with each favorite/cart/adoption entry (title, image, href, card fields), or
2. Return ids and have the client **batch-refetch** entities, or
3. Keep shopping **client-only** (no server sync) — the current reality.

Also: composite keys vs server ids; cart `version`/optimistic concurrency; stock/price revalidation;
anonymous→authenticated merge on sign-in (a session now exists — authentication is implemented,
[final-auth-system/](../final-auth-system/README.md); merge semantics undecided). All logged as
**OQ-SHOP-1**.

---

## 6. Open questions for this module

- **OQ-SHOP-1:** snapshots vs ids; composite keys; server-sync strategy; anonymous merge.
- **OQ-ID-1:** cart line id (composite vs server-issued).
- **OQ-SHELTER-ADOPTION-STATUS:** shopping `AdoptionStatus` (6) vs shelter (3) vs pet adoption (6).
- **Session note:** authentication is implemented ([final-auth-system/](../final-auth-system/README.md))
  and excluded from this specification; shopping merge/sync remains **OQ-SHOP-1**.

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).