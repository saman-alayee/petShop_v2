# Workflow — Catalog Query (URL-synced filter / sort / search / pagination)

How the storefront catalogs (products, pets, shelters, shelter-animals, blog) turn URL state into a
list request. Operations: [products.md §1](../endpoints/products.md), [pets.md §1](../endpoints/pets.md),
[shelters.md §1, §3](../endpoints/shelters.md), [blog.md §1](../endpoints/blog.md). Filter universes:
[categories.md](../endpoints/categories.md). Query DTO: [requests.md](../schemas/requests.md)
(`CatalogRequest`); page envelope: [responses.md §2](../schemas/responses.md); conventions:
[COMMON_CONVENTIONS.md](../COMMON_CONVENTIONS.md).

> **Client-side today (Confirmed).** The fetchers return the **full** mock list; filtering, sorting,
> search, and pagination all happen **in the browser** (`lib/catalog/use-catalog-state.ts` +
> `PaginationProvider`). There is **no per-keystroke refetch** and **no server pagination** yet
> (**OQ-PAGE-1**). The URL is the **single source of truth**. This workflow documents both the current
> client behavior and the proposed server query contract the backend must honor.

---

## 1. URL state model (Confirmed)

- A **zustand store per `scope`** lives in a module-level `Map` (`use-catalog-state.ts`); blog has its
  own (`lib/blog/use-blog-state.ts`). No app-wide store.
- **Mount-only effect** reads `window.location.search` and subscribes to `popstate`. Writes go through
  **`history.pushState` / `replaceState`**, deliberately **not** the Next router, so `template.tsx`
  does not re-run the route-enter animation on every filter change.
- **URL param contract** (`lib/catalog/filters.ts`): `q, cat, species, gender, kind, city, min, max,
  sort, page`.
  - Multi-selects are **comma-joined** in the URL (`cat=a,b,c`).
  - `page` is **omitted when 1**; `sort` is **omitted when default**.
  - **Pinned route fields** (e.g. `speciesPath` on `/Products/ProductsList/[slug]`, `city` on
    `/Shelters/SheltersList/[slug]`) are **re-injected on every update/reset** and **excluded from
    `hasActiveFilters`** (they define the route, not a user filter).
- **Sanitization (Confirmed):** `normalizeSelection`, `sanitizeList`, finite **non-negative** prices,
  a **sort allowlist**, integer `page ≥ 1`. Malformed values are dropped, not trusted.

---

## 2. Steps — user changes a filter / sort / search / page

1. **UI:** desktop `aside sticky top-24 hidden w-60 lg:block` + mobile `Sheet side="right"` **share one
   filter panel and one state** (`CatalogListView`). `CatalogFilterPanel` applies instantly;
   `CatalogToolbar` submits search; `SortDropdown` changes sort; `PaginationProvider` changes page.
2. **State write:** the store updates the selection, serializes to the URL contract above, and calls
   `history.pushState/replaceState`. `popstate` (back/forward) re-reads the URL into the store.
3. **Client derivation (today):** the full list is filtered by `q` (text), `cat/species/gender/kind/
   city` (membership), `min/max` (price range), then sorted by the allowlisted `sort`, then paginated.
   Empty result → `CatalogEmptyState` with a **reset** action (clears non-pinned params).
4. **Proposed server request:** `GET /products` (or `/pets`, `/shelters`, `/shelters/pets`,
   `/blog/posts`) with `CatalogRequest` query: `query?`, `categories?[]`, `species?[]`, `genders?[]`,
   `kinds?[]`, `cities?[]`, `priceMin?`, `priceMax?`, `sort?`, `speciesPath?`, `page` (default 1),
   `pageSize` (default **12**, blog **9**, max **100**).
5. **Proposed response:** page envelope `{ items, page, pageSize, total }`; each item a **`CatalogItem`
   projection** carrying `original` (the full card dataset) so cards rebuild without refetch. Empty →
   `items: []`, `total: 0`.

**Header autocomplete (Confirmed — `HeaderSearch.tsx`):** the header search also offers debounced
(300 ms) live suggestions by calling `getProductCatalog`/`getPetCatalog`/`getShelterCatalog` in parallel
and taking the top N per group. This is entirely client-side and reuses the same list fetchers — there
is **no separate suggest endpoint**. Submitting still navigates to `/Products/ProductsList?q=`.

---

## 3. Boundary mapping the backend must implement (Confirmed divergences)

| UI behavior | Wire contract | OQ |
| --- | --- | --- |
| Multi-selects **comma-joined** (`cat=a,b`) | **repeated keys** (`cat=a&cat=b`) | **OQ-FILTER-1** — map at the boundary |
| Sort allowlist = **7-value** `CatalogSortValue` | `pageQuerySchema.sort` = **9 values** | **OQ-SORT-1** — reconcile allowlists |
| **Client-side** pagination (full list) | server `page`/`pageSize`, 1-based, default 12 / blog 9 / max 100 | **OQ-PAGE-1** |
| Pinned `speciesPath`/`city` re-injected | path-scoped filter | backend must treat pinned route segment as a fixed filter |
| Unsupported filter/sort silently dropped client-side | **`422`** on unknown filter/sort | **OQ-SORT-1 / OQ-FILTER-1** |

**Do not assume uniform pagination** — blog uses page size 9, catalogs 12; the backend must accept a
per-resource default and a `pageSize` cap of 100. Prices: catalogs use **Toman** display strings
(`formatPrice` converts Rial→Toman ÷10); the wire money is integer **Toman** (**OQ-MONEY-1** for pets).

---

## 4. Filter universes (facets)

The selectable values come from derived facet endpoints ([categories.md](../endpoints/categories.md)):
`listCategories`/`listPetSpecies` (`{slug, count}`), `listShelterCities` (`{city, count}`),
`listShelterPetSpecies` (`{slug, count}`), `listBlogCategories` (`string[]`, no counts). These are
**derived from the catalog data**, not a managed category CRUD (no such UI exists — **OQ-FACET-1**).
The backend may return facet counts alongside the list or via these endpoints.

---

## 5. Failure & edge behavior

- **Malformed params:** sanitized client-side (dropped). Server: `400` malformed, `422` unknown
  sort/filter or non-finite price → `problem` with `errors[]` ([ERROR_HANDLING.md](../ERROR_HANDLING.md)).
- **Empty result:** `items: []`, `total: 0` → `CatalogEmptyState` + reset (not an error).
- **Out-of-range page:** client clamps to integer ≥ 1; server should clamp or `422` (backend decision).
- **Cache:** catalog/detail routes are ISR `revalidate = 300`; after a listing mutation, revalidate the
  catalog list tag. URL-synced client state is **not** cached across navigations (store per scope).

## 6. Open questions
OQ-PAGE-1, OQ-FILTER-1, OQ-SORT-1, OQ-FACET-1, OQ-MONEY-1, OQ-PATH-1, OQ-ID-1, OQ-SLUG-1.
See [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).