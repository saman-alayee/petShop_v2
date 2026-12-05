# Response Schemas — envelopes, pagination, and projections

Canonical response wrappers. Entity bodies are defined once in [entities.md](entities.md); this file
defines **how they are wrapped** (single resource, list/page, acknowledgement, problem) and the
**list projections** the UI actually renders. Primitives: [shared.md](shared.md).

> All responses are JSON, `Content-Type: application/json`. The client (`src/lib/api/client.ts`)
> **requires** a JSON content type and a **mandatory zod schema** per request; a non-JSON or
> schema-invalid body → `INVALID_RESPONSE`. Money is integer Toman; dates ISO 8601; images `/media/`
> paths; enums canonical keys (locale-agnostic). See [COMMON_CONVENTIONS.md](../COMMON_CONVENTIONS.md).

---

## 1. Single-resource response

A detail endpoint returns the **entity object directly** (no envelope), matching the fetcher return
types: `getProduct → PetFoodProduct | null`, `getPetDetails → PetDetails | null`,
`getShelter → ShelterDetail | null`, `getBlogPost → BlogPost | null`.

- **200** + entity body when found.
- **404** + `problem` when not found. The fetchers currently return `null` and the page calls
  `notFound()`; once wired, a 404 maps to `ApiError("NOT_FOUND")` → `notFound()`. **Never a soft 404
  or fabricated content** (AGENTS.md §16).
- The entity must be the **rich shape** (entities.md), not the flat wire DTO. This is the central
  divergence — see OQ-PRODUCT-1 / OQ-PET-1 / OQ-SHELTER-1 / OQ-BLOG-1.

Detail responses include `lifecycle` (`id, createdAt, updatedAt, version`) for optimistic concurrency
(`If-Match`/ETag → 412 on stale). The domain entities carry their own timestamps (`metadata.createdAt`
for shelter, `listedAt`/`updatedAt` for pet listings, `createdAt`/`updatedAt` for orders); the backend
should expose a consistent `version` for mutations (Inferred — no UI version field exists today).

---

## 2. List / page response

### 2.1 Proposed envelope (API_CONTRACT.md example)
```json
{ "items": [ /* entity or projection */ ], "page": 1, "pageSize": 12, "total": 0 }
```
- `page` 1-based; `pageSize` default 12 (blog 9), max 100; `total` = total matching items.
- The UI's `CatalogPage` adds `totalPages`; recommendation: backend returns `{items,page,pageSize,
  total}` and the client derives `totalPages = ceil(total/pageSize)` (OQ-PAGE-1).
- **Empty result → 200** `{ items: [], page: 1, pageSize: 12, total: 0 }`, never 404
  (`CatalogEmptyState` renders).

### 2.2 Current reality (Confirmed — divergence)
The catalog fetchers (`getProductCatalog`, `getPetCatalog`, `getShelterCatalog`,
`getShelterPetCatalog`) return **unpaginated `CatalogItem[]`**; the client filters/sorts/paginates
(`applyFilters`/`sortItems`/slice in views). `getBlogPostPreviews` returns **`BlogListItem[]`**
(unpaginated). The backend must implement **server-side** query/filter/sort/page; the UI will switch
to passing query params and consuming the envelope. **Do not assume the current arrays are the wire
contract** — they are the pre-API client shape. OQ-PAGE-1.

### 2.3 List projections (what the UI renders per item)

**`CatalogItem`** (`src/lib/catalog/types.ts`) — the shared list view-model for products/pets/
shelters/shelter-pets:
`{ id, href, title, imageSrc, subtitle?, price?(Toman), oldPrice?, currency?, chips: string[],
category?, species?, gender?, kind?, city?, isFree?, rating?, ratingCount?, location?, isVerified?,
isFreeShipping?, original: CatalogCardData }`.
- `original` carries the **raw card data** (`ProductCardData | PetCardData | SheltersCardData`) so the
  section's card renders without field reconstruction. The backend list response must supply enough
  to build these cards (the card types are in TYPE_INDEX). `href` is a frontend concern (locale +
  canonical id); the backend returns ids/slugs, the client builds hrefs.
- `price` is **Toman** (`CATALOG_CURRENCY = "IRT"` is a display label — OQ-MONEY-2). Pet sale
  `original.price` originates in Rial and is converted at the adapter (OQ-MONEY-1).

**`BlogListItem`** (`src/lib/blog/types.ts`) — blog list projection:
`{ id, href, title, excerpt, imageSrc, authorName?, authorAvatarUrl?, readingTimeMinutes?, category?,
publishedAt?(ISO), publishedAtDisplay? }`. `publishedAtDisplay` is a **frontend** Jalali string; the
backend returns `publishedAt` ISO only (the `FA_DATE_TO_ISO` map in `blog.ts` is removed when wired).

**Card data types** (`src/components/common/card/types.ts`): `ProductCardData`, `PetCardData`,
`SheltersCardData` (note `_id`/`__v` legacy fields — OQ-ID-1), `BlogCardData`. These are view-models;
the backend list projection should map to them via the existing adapters, not replace them.

---

## 3. Mutation responses

### 3.1 Create / update
Return the **full created/updated entity** (201 for create, 200 for update) so the UI can re-render
without a refetch. The demo `save()` currently returns `MutationResult` (`{ok:true}`) and the client
re-reads the repository; once wired, returning the entity is the natural contract (Inferred).
- Validation failure → **422** + `problem` with `errors[]` (field-level).
- Duplicate slug → **409** + `problem` (the demo returns `invalidInput`; the backend should use 409
  for uniqueness conflicts — Inferred, OQ-SLUG-1).
- Stale version → **412** (If-Match).

### 3.2 Delete
Return **204** (no body) or `Acknowledgement { accepted: true }`. The demo `deleteDemoRecord` /
`deleteArticle` return void / `MutationResult`. UI uses `window.confirm` before delete.

### 3.3 Status transitions / decisions
Return the **updated entity** (order/payout/report) or `Acknowledgement`. The demo returns
`MutationResult`; the UI maps `reason` to a localized message:
| `MutationResult.reason` | Proposed HTTP | UI message key |
| --- | --- | --- |
| `notFound` | 404 | (not-found) |
| `forbidden` | 403 | `actionForbidden` |
| `invalidTransition` | 409 | (invalid transition) |
| `insufficientFunds` | 409 | `insufficientFunds` |
| `invalidInput` | 422 | `invalidAmount` / `invalidField` |
| `unsupported` | 422 | (unsupported target) |
This mapping is **Inferred** (the demo is client-side; no HTTP exists). The backend should adopt
consistent statuses; see [ERROR_HANDLING.md](../ERROR_HANDLING.md).

### 3.4 Payout request
Return the created `DemoPayout` (201) or `Acknowledgement`. Insufficient funds → 409; invalid amount
→ 422; non-owner → 403.

---

## 4. Aggregation responses (analytics / wallet / activity)

These are **derived client-side today** (no endpoint). The proposed responses must match the widget
shapes, **not** the generic wire `analyticsSchema`:
- **Wallet** → `WalletSummary` (entities.md §9.1), not wire `walletSchema` (OQ-WALLET-1).
- **Ledger/transactions** → `LedgerEntry[]` (signed amounts) — **no wire schema exists** (OQ-LEDGER-1).
- **Admin/provider metrics** → `AdminMetrics` / `SellerMetrics` / `ListingMetrics` (selectors.ts).
- **Trends** → `TrendPoint[]` / `ListingTrendPoint[]` with granularity day/week/month.
- **Performance tables** → `ProductPerformanceRow[]` / `SellerPerformanceRow[]` /
  `ShelterPerformanceRow[]` / `ListingPerformanceRow[]`.
- **Activity feed / audit** → `ActivityItem[]` / `DemoAuditEntry[]`.
Full field lists: [endpoints/analytics.md](../endpoints/analytics.md),
[endpoints/activity.md](../endpoints/activity.md), [endpoints/finance.md](../endpoints/finance.md).
The generic `analyticsSchema { from, to, metrics[{key,value,unit}], series[{date,value}] }` is
**insufficient** for these widgets — OQ-ANALYTICS (critical). The backend must decide per-widget
endpoints vs one aggregate endpoint vs client-side derivation from raw records.

---

## 5. Problem (error) response

See [shared.md](shared.md) `problemSchema` and [ERROR_HANDLING.md](../ERROR_HANDLING.md). Proposed
RFC 9457-style body: `{ type, title, status, code, detail?, requestId, errors?[{field,code}] }`.
**This is a labeled recommendation, not an existing universal format** — the client reads
`x-request-id`/`retry-after` headers and maps status → `ApiErrorCode`; it does not currently parse a
problem body. The backend should adopt the problem format and the client should be extended to read
`errors[]` for field-level display (Inferred).

---

## 6. Upload response

Wire `uploadSchema` = `{ id, status: pending|ready|rejected, uploadUrl?: https URL, assetPath?:
/media/ path, expiresAt: timestamp }` — a **presigned-upload** shape. **No UI integration exists**
(the picker is blob-only). Proposed flow: POST `/media/uploads` (metadata) → `uploadUrl` → client
PUTs bytes → GET `/media/uploads/{id}` polls `status`/`assetPath`. **Unconfirmed** — OQ-UPLOAD-1,
[endpoints/media.md](../endpoints/media.md).

---

## 7. Response field provenance rule

Every field in a response must be traceable to (a) a rendered UI field, (b) a fetcher return type, or
(c) a demo-repository record. Fields the UI does not consume are **not** invented. Server-managed
fields (`ownerId`, `visibility`, `lifecycle.version`, counters) are added by the backend and mapped
to UI concepts (ownership, content state, concurrency) — documented per entity, never silently
substituted for a domain field the UI needs.