# Common Conventions

Canonical naming, identifier, unit, date, image, pagination, filtering, sorting, and concurrency
rules for the proposed API. Each rule cites the frontend evidence that establishes it. Where the
existing wire schema (`src/lib/api/schemas.ts`) and the UI disagree, the divergence is flagged and
logged in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md).

---

## 1. Naming

| Concern | Convention | Evidence |
| --- | --- | --- |
| Endpoint paths | Public resources bare (`/products`, `/pets`, `/shelters`, `/blog/posts`); authenticated self-service under `/me/*`; admin under `/admin/*`. | `docs/backend-api/API_CONTRACT.md` operation table. |
| Path casing | lowercase, plural resource nouns, kebab-case multi-word segments (`/me/adoption-list`, `/blog/posts`). | API_CONTRACT.md. |
| Field casing | `camelCase` for all JSON fields (`priceToman`, `commissionRateBps`, `shortDescription`). | `schemas.ts`, domain types. |
| Enum values | lowercase `snake_case` for multi-word (`pet_lister`, `shelter_operator`, `application_review`, `home_visit`, `temporarily_unavailable`, `no_action`); single words lowercase (`active`, `draft`). Sort/filter values use kebab-case (`price-asc`, `rating-desc`). | `schemas.ts`, `src/types/*`, `src/lib/catalog/filters.ts`. |
| Operation IDs | camelCase verb+noun (`listProducts`, `meCreateProduct`, `adminTransitionOrder`). | API_CONTRACT.md. |
| DTO suffix | Wire types end in `Dto` (`ProductDto`, `PetDto`, `ShelterDto`, `ArticleDto`); inputs end in `Input` (`ProductInput`). | `schemas.ts` exports + `contractSchemas`. |

**Path inconsistency to resolve (Unconfirmed):** the catalog fetchers carry TODO paths that differ
from the proposed table:

| Fetcher (`src/lib/api/catalogs.ts`) | TODO path in code | API_CONTRACT.md path |
| --- | --- | --- |
| `getPetCatalog` | `/pets/list` | `/pets` |
| `getShelterPetCatalog` | `/shelters/pets` | `/shelters/{id}/pets` |

Recommendation: adopt the API_CONTRACT.md paths (`/pets`, `/shelters/{id}/pets`) as canonical and
update the fetcher TODOs when wiring. Logged as OQ-PATH-1.

---

## 2. Identifiers

- **Wire `id`:** `z.string().min(1).max(120)` (`schemas.ts:3`). Opaque string; the backend chooses the
  format (UUID, slug, or numeric-string). The frontend never assumes a numeric id.
- **UI id types are mixed (divergence):**
  - `BaseCardData.id: number | string` (`src/components/common/card/types.ts`).
  - `SheltersCardData._id` + `__v: number` — a **Mongo-style legacy** shape (`_id`, `createdAt`,
    `updatedAt`, `__v`) used only by the shelter card adapter. The rich `ShelterDetail.id` is a plain
    string. Recommendation: canonical shelter id is `id: string`; `_id`/`__v` are view-adapter
    artifacts, not wire fields. Logged as OQ-ID-1.
- **Normalization (Confirmed):** every fetcher normalizes a user-supplied id with
  `decodeURIComponent(id).trim().toLowerCase()` inside try/catch returning `""` on malformed input
  (`src/lib/api/*`, `identifiers.test.ts`). The backend must match ids case-insensitively after
  percent-decoding, or reject malformed encodings with 404.
- **Pet id ≠ listing id (Confirmed):** `PetDetails.pet.id` is the animal's id; `sale.id` /
  `adoption.id` are separate listing ids with a `petId` foreign key (`src/types/pet.ts`). Routes
  `/Pets/{id}` resolve by `pet.id`, `sale.slug`, or `adoption.slug` (`getPetDetails`). The wire
  `petSchema` collapses these into one flat record with a single `id` — a divergence (OQ-PET-1).
- **Composite client keys (Confirmed, `src/features/shopping/model.ts`, `domain/money.ts`):**
  | Key | Format | Used for |
  | --- | --- | --- |
  | `favoriteId` | `${type}::${id}` | favorites dedupe (`type` ∈ product/pet/shelter/blog) |
  | `cartLineId` | `${id}::${variantId ?? "default"}` | cart line identity |
  | `adoptionId` | entity id | saved-adoption list |
  | `contentKey` | `${entityType}:${id}` | moderation content-state map |
  These are **client-side** keys. The wire favorites/cart/adoption DTOs use `{type, entityId}` /
  `{productId, variantId}` / `{petId}` instead. The backend should not adopt the `::`/`:` composite
  strings as wire ids.
- **Slugs:** URL-safe lowercase kebab (`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, `schemas.ts:26,48`). Unique per
  resource. Pet/shelter slugs are generated client-side from the name in `listing-form.tsx:145,186`
  (Persian names fall back to the id because the regex strips non-ASCII). **Unconfirmed:** server
  slug generation/uniqueness for non-Latin names — OQ-SLUG-1.

---

## 3. Money, currency, and units

This is the most error-prone area. **Three different unit conventions coexist.**

| Layer | Field | Unit | Evidence |
| --- | --- | --- | --- |
| Wire DTO | `money` = `z.number().int().min(0).max(MAX_SAFE_INTEGER)` | **integer Toman** (1 Toman = 10 IRR) | `schemas.ts:5` describe string |
| Wire DTO | `commissionRateBps` | **integer basis points** (800 = 8%, max 10000) | `schemas.ts:64,74`; `domain/money.ts` `MAX_COMMISSION_BPS` |
| Domain — product | `ProductVariant.price`, `oldPrice` | **Toman** (number) | `src/types/product.ts:51`; card layer formats as Toman |
| Domain — pet sale | `PetTransactionInfo.price` | **RIAL / IRR** (number) | `src/types/pet.ts` comment: "قیمت به ریال — تبدیل به تومان فقط موقع نمایش" |
| View — cards | `BaseCardData.price`, `oldPrice` | **formatted Toman string** | `card/types.ts`; `parsePrice` in `src/lib/price.ts` |
| View — catalog | `CatalogItem.price` | number, `CATALOG_CURRENCY = "IRT"` | `src/lib/catalog/types.ts` comment: "prices stored/mapped in Toman" |
| Dashboard | `CURRENCY_TOMAN = "IRT"`, all `*Toman` fields | **integer Toman** | `domain/money.ts`, `domain/finance.ts` |
| Formatting | `formatPrice` | **Rial → Toman (÷10)** | `src/lib/number.ts` |

**Rules for the backend:**
1. All wire money fields are **integer Toman**, non-negative, ≤ `Number.MAX_SAFE_INTEGER`. Never a
   formatted string, never a float. (Confirmed by `schemas.ts`.)
2. Commission is **integer basis points**, never a percentage float. (Confirmed.)
3. **The pet-sale price unit must be reconciled.** The UI stores `PetTransactionInfo.price` in Rial
   and divides by 10 only for display, while `petInputSchema.priceToman` is Toman. The listing form
   even labels the pet price input `priceRial` (`listing-form.tsx:235`) but the product input
   `priceToman` (`:221`). **Do not silently change the frontend semantics.** Recommendation: the wire
   contract uses Toman everywhere; the adapter converts Rial→Toman at the boundary. This requires an
   owner decision because it changes what the pet form submits. Logged as **OQ-MONEY-1** (critical).
4. `CatalogItem.currency = "IRT"` is a **display label** (Toman is colloquially labeled IRT in this
   app); the numeric value is Toman. Do not interpret "IRT" as Rial in the wire contract. OQ-MONEY-2.
5. **Zero vs positive:** wire `money` allows 0; dashboard product/pet sale drafts require price ≥ 1
   (`schemas.ts` `productDraftSchema`/`petDraftSchema`); payout requests require > 0
   (`demo-repository.requestPayout`). Adoption pets are free (`price: "0"`, `isFree: true`). The
   backend must enforce per-context minimums, not a blanket rule. (Confirmed.)
6. **Financial precision:** integer Toman snapshots on order lines (`unitPriceToman`); commission
   computed with BigInt rounding (`domain/money.ts commissionFor`); refunds are integer Toman.
   Ledger amounts are **signed** (`LedgerEntry.amountToman`, `domain/finance.ts`). Wallet
   `availableToman` **can be negative** in the UI (`available − reserved`), but wire `walletSchema`
   declares it `money` (non-negative) — divergence **OQ-WALLET-1**.

---

## 4. Dates and times

| Concern | Convention | Evidence |
| --- | --- | --- |
| Wire timestamps | `z.iso.datetime()` — ISO 8601 UTC string (e.g. `2026-10-22T12:00:00Z`). | `schemas.ts:6` |
| Wire date-only | `z.iso.date()` — `YYYY-MM-DD` (birthDate, expirationDate, analytics from/to). | `schemas.ts:29,35,81` |
| Display timezone | `Asia/Tehran` | `src/i18n/request.ts` |
| Display calendar | Jalali for `fa`, Gregorian for `en` (`formatDate`). | `src/lib/date.ts` |
| Mock localized dates | Blog previews/comments/QA store **Jalali strings** (`۱۴۰۲/۰۸/۱۵`); `blog.ts` has a `FA_DATE_TO_ISO` map removed when the API connects. | `src/data/blog-posts.ts`, `Comments.ts`, `qa-mock.ts`, `src/lib/api/blog.ts` |
| Demo clock | Deterministic anchor `DEMO_ANCHOR = 2026-10-22T12:00:00Z`. | `domain/time.ts` |

**Rules:** the wire always uses ISO 8601 (UTC datetime, or `YYYY-MM-DD` for date-only). Localization
to Jalali and Tehran time is a **frontend display concern**, never a wire format. The backend must
not return Jalali strings. `publishedAt`, `createdAt`, `updatedAt`, `listedAt`, `requestedAt`,
`decidedAt`, `paidAt`, `completedAt`, `cancelledAt`, `refundedAt`, `availableAt`, `at`, `expiresAt`
are all ISO datetimes. (Confirmed by domain types + `schemas.ts`.)

**Divergence:** wire `lifecycle` provides only `createdAt`/`updatedAt`; the UI order/payout/report
models use **event-specific timestamps** (`completedAt`, `cancelledAt`, `refundedAt`, `requestedAt`,
`decidedAt`, `paidAt`, `decidedAt`). These drive trends, activity feeds, and financials
(`domain/selectors.ts`). The backend must return them. OQ-DATE-1.

---

## 5. Images and files

- **Wire `image`:** `localPath.startsWith("/media/")` — a **server-issued `/media/` asset path only**.
  Externally supplied URLs are **not fetched** by the API (`schemas.ts:7-8`). `localPath` guards
  against traversal (`..`), protocol-relative (`//`), `%`, `?`, `#`, backslash, control chars, and
  whitespace; max 2000 chars.
- **UI image types (divergence):** `string | StaticImageData` (Next.js static import) in domain/card
  types; `blob:` URLs from `LocalImagePicker` (`listing-form.tsx:47`); remote `https:` hosts
  allowlisted in `next.config.ts` (`images.unsplash.com`, `github.com`). The demo repository persists
  whatever string the form provides, including `blob:` (which does not survive reload).
- **Rule:** the wire contract accepts/returns **only `/media/` paths**. `blob:` and remote `https:`
  are **client-preview artifacts**, not wire values. The form schemas (`features/dashboard/schemas.ts
  imageUrl`) deliberately allow `"" | relative | https | blob:` for local previews; this is a
  documented intentional divergence from the wire `image` schema. Upload integration is **Unconfirmed**
  (no UI upload call exists) — see [endpoints/media.md](endpoints/media.md), OQ-UPLOAD-1.
- **Upload constraints (Confirmed client-side):** `accept="image/*"`, MIME must start `image/`,
  size ≤ 5 MB (`5 * 1024 * 1024`), single file per picker (`listing-form.tsx:47`). Wire
  `uploadInputSchema` narrows contentType to `image/jpeg|png|webp` and size ≤ 5242880. The backend
  must enforce magic-byte checks and quarantine per `BACKEND_IMPLEMENTATION_NOTES.md`.

---

## 6. Pagination

| Concern | Wire | UI | Evidence |
| --- | --- | --- | --- |
| Page index | 1-based, `page` default 1 | 1-based | `schemas.ts:19`; `catalog/filters.ts:36` |
| Page size | `pageSize` default **12**, max **100** | catalog **12** (`CATALOG_PAGE_SIZE`), blog **9** (`BLOG_PAGE_SIZE`) | `schemas.ts:19`; `catalog/types.ts`, `blog/types.ts` |
| Envelope | `{ items, page, pageSize, total }` (example) | `CatalogPage { items, total, page, totalPages, pageSize }` | API_CONTRACT.md example; `catalog/types.ts` |
| Server vs client | assumes server pagination | **catalog fetchers return UNPAGINATED arrays; pagination is client-side** | `src/lib/api/catalogs.ts` returns `CatalogItem[]`; `applyFilters`/`sortItems`/slice in views |

**Rules:**
1. Pagination is **1-based**, default size 12, max 100. Blog uses 9. (Confirmed.)
2. The response envelope must include `total` (total matching items) so the UI can compute
   `totalPages`. The UI's `CatalogPage` adds `totalPages`; the backend may return it or let the client
   derive it (`ceil(total/pageSize)`). Recommendation: return `{ items, page, pageSize, total }` and
   let the client derive `totalPages` (matches the API_CONTRACT.md example). OQ-PAGE-1.
3. **Do not assume uniform pagination.** The current catalog fetchers return full arrays and the
   client filters/sorts/paginates (`catalog/filters.ts` header comment explicitly says this moves
   server-side when the API connects). The backend must implement server-side query/filter/sort/page;
   the UI will switch from client-side to passing query params. (Confirmed intent.)
4. Empty result: `{ items: [], page: 1, pageSize: 12, total: 0 }` — **200**, not 404. (Confirmed by
   API_CONTRACT.md example + `CatalogEmptyState`.)

---

## 7. Filtering and search

**URL query contract (Confirmed, `src/lib/catalog/filters.ts:73-119`):**

| Param | Meaning | Type | Notes |
| --- | --- | --- | --- |
| `q` | free-text search | string | trimmed; matched against title+subtitle+chips client-side |
| `cat` | categories | comma-joined list | `?cat=food,treats` |
| `species` | species | comma-joined list | `?species=dog,cat` |
| `gender` | genders | comma-joined list | male/female |
| `kind` | listing kind | comma-joined list | sale/adoption |
| `city` | cities | comma-joined list | |
| `min` | price floor | number | non-negative finite; Toman |
| `max` | price ceiling | number | non-negative finite; Toman |
| `sort` | sort value | enum | omitted when default (`newest`) |
| `page` | page index | integer ≥ 1 | omitted when 1 |

**Wire vs UI divergence (Confirmed):**
- The UI serializes lists as **comma-joined strings** (`selectionToQueryParams`). The wire
  `pageQuerySchema` expects **arrays** (`z.array(...)`), i.e. **repeated query keys**
  (`?species=dog&species=cat`). API_CONTRACT.md states: "Array API filters use repeated query keys; UI
  comma-list filters require mapping." **The boundary adapter must split comma-lists into repeated
  keys.** OQ-FILTER-1.
- `normalizeSelection` sanitizes: trims/dedupes list entries, drops non-strings, requires finite
  non-negative prices, validates sort against an allowlist, coerces page to integer ≥ 1. The backend
  must apply equivalent validation and **reject unsupported filters/sorts with 422**, not silently
  ignore them (API_CONTRACT.md). (Confirmed.)
- **Pinned route fields:** `/Products/ProductsList/[slug]` pins `species`, `/Shelters/SheltersList/[slug]`
  pins `city`, etc. Pinned values are re-injected as a **union** on every update/reset and excluded
  from `hasActiveFilters` (`seedCatalogSelection`, `filters.ts:169-182`). The backend receives them as
  ordinary filter values; the "pinning" is a frontend UX concern. (Confirmed.)
- **Filter option counts** are computed from the **universe** (all items), not the filtered page, so
  options never disappear; count=0 options are disabled, not removed (`filters.ts:202-314`). Price
  tiers are `free` (max 0), `low` (max/3), `mid` (2·max/3). **Unconfirmed:** whether the backend
  returns facet counts or the client keeps computing them — OQ-FACET-1.

---

## 8. Sorting

**Canonical sort values (Confirmed, `catalog/filters.ts:55-68`, `blog/types.ts`):**

| Value | Meaning | Sections |
| --- | --- | --- |
| `newest` | default, listing order | all |
| `oldest` | reverse | catalog (not offered in product/pet/shelter UI dropdowns) |
| `price-asc` / `price-desc` | price | products, pets, shelter-pets |
| `name-asc` | title localeCompare | products, shelters |
| `rating-desc` | rating | products, pets, shelters, shelter-pets |
| `popular` | ratingCount | products, shelters |
| `reading-asc` / `reading-desc` | reading time | **blog only** |

**Divergence:** the wire `pageQuerySchema.sort` enum includes **all nine** values
(`schemas.ts:23`), but `CatalogSortValue` (catalog) excludes `reading-asc/desc` — those are blog-only
(`BlogSortValue`). Per-section dropdowns offer subsets (`buildProductSortOptions` 6, `buildPetSortOptions`
4, `buildShelterSortOptions` 3, `buildShelterPetSortOptions` 4). **The backend must reject a sort
value that is invalid for the specific resource with 422** (e.g. `reading-asc` on `/products`).
OQ-SORT-1.

---

## 9. Idempotency, concurrency, and retries

From `docs/backend-api/BACKEND_IMPLEMENTATION_NOTES.md` and `ERRORS_AND_VALIDATION.md` (proposed
server rules; the client implements the retry/timeout half):

- **Optimistic concurrency:** wire `lifecycle.version` (integer ≥ 1). Mutations should carry
  `If-Match` (ETag); stale version → **412**. (Proposed; `schemas.ts:9`.)
- **Idempotency:** mutations (payout request, order transition, report submit) should accept an
  idempotency key retained ≥ 24 h: same key+payload → original response; same key+changed payload →
  **409**. (Proposed; no UI key exists today — OQ-IDEMP-1.)
- **Client retries (Confirmed, `src/lib/api/client.ts`):** opt-in 0/1/2, **GET/HEAD only**, on
  `NETWORK` or 429/502/503/504; backoff `retryAfterMs ?? 250·2^attempt`; aborted if delay > 2000 ms;
  **mutations never retried**. Timeout 10 s. `credentials: "omit"`, `cache: "no-store"`,
  `redirect: "error"`. The backend must honor `Retry-After` on 429/503 and expose `x-request-id`.
- **Atomic transitions:** status changes + audit must be transactional; financial mutations recheck
  fund availability under lock (see [workflows/payout-lifecycle.md](workflows/payout-lifecycle.md)).

---

## 10. Localization

- Every URL is locale-prefixed (`/fa`, `/en`); `localePrefix: "always"`, default `fa` (RTL).
- The wire API is **locale-agnostic**: it returns canonical values (enum keys, ISO dates, integer
  Toman, `/media/` paths). All translation (Persian/English labels, Jalali dates, Toman formatting)
  happens in the frontend via `next-intl` (`messages/fa.json`, `messages/en.json`).
- **Exception (divergence):** some mock data embeds localized strings (Jalali dates, Persian category
  names, `specifications[].label` which is intentionally free-text per `product.ts:61-67`). The
  backend should return canonical keys + ISO dates; free-text seller-entered labels (specifications)
  remain as-entered. OQ-I18N-1.