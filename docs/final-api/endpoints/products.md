# Endpoint Module — Products

Public product catalog/detail/related plus seller (`/me`) and admin (`/admin`) CRUD.
Canonical shapes: [entities.md §1](../schemas/entities.md) (`PetFoodProduct`, `SellerInfo`,
`ProductVariant`, `Rating`), [requests.md §1](../schemas/requests.md) (`ProductDraft` +
`productInputSchema`), [responses.md §1–§3](../schemas/responses.md), [enums.md §2](../schemas/enums.md),
[shared.md](../schemas/shared.md). Query/filter/sort/pagination rules:
[COMMON_CONVENTIONS.md](../COMMON_CONVENTIONS.md) and [workflows/catalog-query.md](../workflows/catalog-query.md).

> **No backend exists.** Paths are proposals from fetcher TODOs (`src/lib/api/products.ts`,
> `src/lib/api/catalogs.ts`) and demo-repository mutations. Money is integer **Toman**
> (`ProductVariant.price`). Detail responses must be the **rich `PetFoodProduct`** aggregate, not the
> flat `productSchema` — see **OQ-PRODUCT-1 (critical)**.

---

## 1. `listProducts` — public catalog

| | |
| --- | --- |
| Method / Path | `GET /products` (proposed) |
| Module | Products |
| UI feature | `/Products/ProductsList`, `/Products/ProductsList/[slug]` (species), `/Products` hub |
| Fetcher | `getProductCatalog(request: CatalogRequest)` → `CatalogItem[]` (`catalogs.ts`); `getProductListings()` (`products.ts`) |
| Auth / Role | public |
| Confidence | **Confirmed** (fetcher TODO `/products?`); envelope/pagination **Inferred** (client-side today) |

**Request — query params** (`CatalogRequest`, confirmed fields):
`query?`, `categories?: string[]`, `species?: string[]`, `genders?: string[]`, `kinds?: string[]`,
`cities?: string[]`, `priceMin?`, `priceMax?`, `sort?`, `speciesPath?`. Wire `pageQuerySchema` adds
`page` (default 1), `pageSize` (default 12, max 100). **Divergences:** UI sends comma-joined lists;
wire expects repeated keys (**OQ-FILTER-1**). UI sort allowlist is the 7-value `CatalogSortValue`;
wire `pageQuerySchema.sort` has 9 values (**OQ-SORT-1**). Catalog is **unpaginated client-side** today
(**OQ-PAGE-1**). `speciesPath` pins the `[slug]` route and is re-injected on every update.

**Response:** `200` with the page envelope `{ items, page, pageSize, total }`
([responses.md §2](../schemas/responses.md)); each item is a **`CatalogItem` projection**
(`id, href, title, imageSrc, subtitle?, price?, oldPrice?, currency?, chips[], category?, species?,
gender?, kind?, city?, rating?, ratingCount?, isFreeShipping?, original: ProductCardData`). The
`original` field carries the full card dataset so the UI rebuilds `ProductCard` without refetching.
Empty result → `items: []`, `total: 0` (UI shows `CatalogEmptyState` with reset). **Inferred:** the
backend may return full `PetFoodProduct[]` and let the client project; the UI-required minimum is the
`CatalogItem` shape.

**Errors:** `422` invalid query (unknown sort/filter, non-finite price) → `problem` with `errors[]`;
`400` malformed params. See [ERROR_HANDLING.md](../ERROR_HANDLING.md).

**Frontend integration:** server component `await`s the fetcher, passes `CatalogItem[]` to
`CatalogListView`; client store (`lib/catalog/use-catalog-state.ts`) owns URL sync
(`history.pushState/replaceState`, not the router). Filters apply instantly; no refetch per keystroke
today. **Cache:** ISR `revalidate = 300`; after a product mutation, revalidate the catalog list tag.

---

## 2. `getProduct` — public detail

| | |
| --- | --- |
| Method / Path | `GET /products/{id}` (proposed; fetcher TODO) |
| UI feature | `/Products/[id]` (detail), purchase card, gallery, variants, specs, related |
| Fetcher | `getProduct(id)` → `PetFoodProduct \| null` (`products.ts`); matches **id or slug** |
| Auth / Role | public |
| Confidence | **Confirmed** |

**Request — path:** `id` (normalized: `decodeURIComponent(id).trim().toLowerCase()` in try/catch →
`""` on malformed). The fetcher matches either `product.id` or `product.slug` (**OQ-ID-1 / OQ-SLUG-1**:
the backend must decide whether the path segment is an id or a slug, or accept both).

**Response:** `200` with the **full `PetFoodProduct`** ([entities.md §1](../schemas/entities.md)):
`id, slug, title, brand{id,name}, category{id,name}, subCategory{id,name}, seller: SellerInfo,
shortDescription, description, images[], petTarget{petType,lifeStage[],breedSize[]},
food{type,form,nutritionalCompleteness}, origin{country,importStatus}, specifications[{label,value}],
variants: ProductVariant[], badges?, rating: Rating, qaItems?, commentitems?`.
`404` → fetcher returns `null` → page calls `notFound()` (real localized 404, never soft-404).

**Errors:** `404 NOT_FOUND` (unknown id/slug). No auth errors (public).

**Frontend integration:** `generateStaticParams` from `getProductIdentifiers()`; ISR 300; page builds
`Product` JSON-LD + metadata from the aggregate. `SelectedVariantProvider` holds the chosen variant
(client). Purchase card reads `variants[].price/stockCount/inStock`. **Do not fabricate** ratings or
stock the data lacks. **Cache:** revalidate the detail tag on update/delete.

---

## 3. `getRelatedProducts` — public related list

| | |
| --- | --- |
| Method / Path | `GET /products/{id}/related?limit=8` (proposed; fetcher TODO) |
| UI feature | related-products carousel on `/Products/[id]` |
| Fetcher | `getRelatedProducts(id, limit = 8)` → `ProductCardData[]` (`products.ts:33`) |
| Auth / Role | public |
| Confidence | **Confirmed** (signature); selection rule **Inferred** |

**Request:** path `id`; query `limit` (default **8**, confirmed). **Response:** `200` array of
**`ProductCardData`** card projections (the carousel renders cards directly). **Demo behavior
(Confirmed — `products.ts:38-39`):** the anchor `id` is **ignored** (`void id`) and the fetcher returns
a static `mockRelatedProducts.slice(0, max(0, limit))` — there is no per-anchor selection today.
Selection logic (same category/species, exclude self) is **not evidenced** — backend decision
(**BQ-02**). `404` if the anchor product is unknown (or `200 []` — **Inferred**). **Frontend
integration:** rendered below the fold via `LazyMount`; no client refetch.

---

## 4. Seller CRUD — `/me/products` (Inferred paths; Confirmed mutations)

The provider panel (`/dashboard/products`) reads/writes the **demo repository**, not HTTP. The
mutations below are Confirmed (`demo-repository.ts`); the REST mapping is Inferred. Scoping is
**UX, not security** (`domain/ownership.ts`) — the backend must enforce ownership server-side.

| Op | Method / Path | Trigger / component | Demo mutation | Conf |
| --- | --- | --- | --- | --- |
| `meListProducts` | `GET /me/products` | `ManagementList` (`/dashboard/products`) | `getProviderDemoDataFor` scoped products | I |
| `meCreateProduct` | `POST /me/products` | `ListingForm` (`/dashboard/products/new`) | create product | I |
| `meGetProduct` | `GET /me/products/{id}` | `RecordPreview` (`/dashboard/products/[id]`) | scoped read | I |
| `meUpdateProduct` | `PUT /me/products/{id}` | `ListingForm` (`…/[id]/edit`) | update product | I |
| `meDeleteProduct` | `DELETE /me/products/{id}` | `ManagementList` delete (confirm) | scoped delete | I |

**Request body (create/update):** the actual form is **`ProductDraft`**
([requests.md §1.2](../schemas/requests.md)): `title, slug, variantId, sellerName, processingDays,
returnPolicy, expirationDate, shortDescription, description, image, price, stockCount`.
**Single-variant** draft; the wire `productInputSchema` expects a `variants[]` array (min 1) plus
`categoryId, brandName, species` — the form inherits template values for those (**OQ-PRODUCT-1**).
`price` is integer **Toman**. Validation: `productDraftSchema` (zod, `onBlur`); image is a local blob
preview stripped before persistence (no upload path — see [media.md](media.md), **OQ-UPLOAD-1**).

**Response:** create/update → `200/201` with the saved `PetFoodProduct` (or `MutationResult` —
[responses.md §3](../schemas/responses.md)); delete → `204` or `{ ok: true }`.
`MutationResult.reason` maps to HTTP: `notFound→404`, `forbidden→403`, `invalidInput→422`,
`unsupported→422` (canonical map — [responses.md §3.3](../schemas/responses.md); **OQ-IDEMP-1**).

**Errors:** `401` unauthenticated, `403` not the owner / wrong role, `404` unknown id,
`422` validation (duplicate slug, price/stock bounds), `409` slug conflict (**Inferred**).

**Frontend integration:** `ListingForm` shows `pending` + 180 ms simulated delay; submit disabled when
`pending || (editing && !isDirty)`; `role="alert"` error / `role="status"` success. After success the
demo repository notifies `useSyncExternalStore` listeners → list/detail re-render. Wired client should
invalidate `/me/products` list + the detail tag. **Create is gated by workspace kind** (seller only).

---

## 5. Admin CRUD — `/admin/products` (Inferred paths; Confirmed mutations)

Same shapes as §4 but **admin** role, **unscoped** (all sellers). Routes: `/admin/products`,
`/admin/products/new`, `/admin/products/[id]`, `/admin/products/[id]/edit`. `ManagementList` provides
search + preview + edit + delete (confirm) + create; `ListingForm` is shared with the provider panel.

| Op | Method / Path | Conf |
| --- | --- | --- |
| `adminListProducts` | `GET /admin/products` | I |
| `adminCreateProduct` | `POST /admin/products` | I |
| `adminGetProduct` | `GET /admin/products/{id}` | I |
| `adminUpdateProduct` | `PUT /admin/products/{id}` | I |
| `adminDeleteProduct` | `DELETE /admin/products/{id}` | I |

Admin may also set **content state** (`active|review|hidden`) via moderation
([moderation.md](moderation.md), `setContentState`). **Errors:** `401/403` (non-admin), `404`, `422`,
`409`. **Frontend integration:** identical to §4; admin list is unscoped. Visibility
(`productSchema.visibility`) is the wire analogue of `ContentModerationState.state` — **OQ-PRODUCT-1**.

---

## 6. Open questions for this module

- **OQ-PRODUCT-1 (critical):** flat `productSchema` cannot populate `PetFoodProduct`; single-variant
  draft vs `variants[]`; `visibility` vs content-state. Backend must return the rich aggregate.
- **OQ-ID-1 / OQ-SLUG-1:** detail path accepts id or slug — pick one canonical identifier.
- **OQ-PAGE-1 / OQ-FILTER-1 / OQ-SORT-1:** server pagination, comma-list vs repeated-key filters,
  per-resource sort allowlist.
- **OQ-UPLOAD-1:** product image is a local blob preview; no server upload contract.
- **OQ-MONEY-2:** product price is Toman (consistent), but confirm against pet Rial (**OQ-MONEY-1**).

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).