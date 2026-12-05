# Shared Schemas

Primitive building blocks used across every contract. **Defined once here; referenced elsewhere.**
Source of truth: `src/lib/api/schemas.ts` (wire) and the domain types (UI). Zod v4 idioms
(`z.iso.datetime()`, `z.iso.date()`, `z.email()`, `z.url()`, `z.strictObject`).

---

## `id`

```ts
const id = z.string().min(1).max(120);
```
Opaque string identifier. Backend chooses format. Frontend normalizes with
`decodeURIComponent(id).trim().toLowerCase()` before lookup (see COMMON_CONVENTIONS §2).

## `money`

```ts
const money = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
// describe: "Integer Toman (1 Toman = 10 IRR); never a formatted string."
```
**Integer Toman**, non-negative. Never a float, never a formatted string. Commission uses basis
points, not this type. Pet-sale Rial divergence: see COMMON_CONVENTIONS §3 / OQ-MONEY-1.

## `timestamp`

```ts
const timestamp = z.iso.datetime(); // ISO 8601 UTC, e.g. "2026-10-22T12:00:00Z"
```
Date-only fields use `z.iso.date()` (`YYYY-MM-DD`). Display localization (Jalali, Asia/Tehran) is a
frontend concern. See COMMON_CONVENTIONS §4.

## `localPath` and `image`

```ts
const localPath = z.string().max(2000)
  .regex(/^\/(?!\/)[^%?#\\\x00-\x20\x7F]*$/)        // starts with single /, no // % ? # \ control/space
  .regex(/^(?!.*(?:^|\/)\.{1,2}(?:\/|$))/);          // no . or .. segments (traversal guard)

const image = localPath.startsWith("/media/");
// describe: "Server-issued /media/ asset path; externally supplied URLs are not fetched by the API."
```
Wire images are **`/media/` paths only**. `blob:`/`https:`/`StaticImageData` are client-preview
artifacts, never wire values. See COMMON_CONVENTIONS §5, [endpoints/media.md](../endpoints/media.md).

## `lifecycle`

```ts
const lifecycle = {
  id,
  createdAt: timestamp,
  updatedAt: timestamp,
  version: z.number().int().min(1),
};
```
Spread into persisted wire entities (`Product`, `Pet`, `Shelter`, `Article`, `Order`, `Payout`,
`Report`, `Comment`, `Question`, `Audit`). `version` supports optimistic concurrency (If-Match → 412).

**Divergence (OQ-DATE-1):** the UI requires **event-specific timestamps** beyond
`createdAt`/`updatedAt` — e.g. order `completedAt`/`cancelledAt`/`refundedAt`, payout
`requestedAt`/`decidedAt`/`paidAt`, report `decidedAt`, listing `listedAt`/`soldAt`/`adoptedAt`.
These are Confirmed UI requirements (drive trends/activity/financials in `domain/selectors.ts`) and
must be added to the wire entities. They are documented per-entity in
[schemas/entities.md](entities.md).

## `problem` (error envelope)

```ts
const problemSchema = z.object({
  type: z.string().max(200),
  title: z.string().min(1).max(200),
  status: z.number().int().min(400).max(599),
  code: z.string().min(1).max(80),
  detail: z.string().max(1000).optional(),
  requestId: id,
  errors: z.array(z.object({
    field: z.string().min(1).max(160),
    code: z.string().min(1).max(80),
  })).max(100).optional(),
});
```
A **proposed** RFC 9457-style `application/problem+json` body. This is a recommendation, not an
implemented universal format — the client currently **discards non-success bodies** (only status,
`x-request-id`, `Retry-After` survive; see ERROR_HANDLING.md). Example:

```json
{
  "type": "about:blank",
  "title": "Validation failed",
  "status": 422,
  "code": "VALIDATION",
  "requestId": "example-request",
  "errors": [{ "field": "quantity", "code": "OUT_OF_RANGE" }]
}
```

## Page envelope

**Wire (proposed, API_CONTRACT.md example):**
```json
{ "items": [], "page": 1, "pageSize": 12, "total": 0 }
```

**UI (`src/lib/catalog/types.ts`):**
```ts
interface CatalogPage<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
}
```
Recommendation: backend returns `{ items, page, pageSize, total }`; client derives
`totalPages = ceil(total / pageSize)`. 1-based pages, default size 12 (blog 9), max 100. Empty →
200 with `total: 0`. See COMMON_CONVENTIONS §6, OQ-PAGE-1.

## `pageQuery` (list query params)

```ts
const pageQuerySchema = z.strictObject({
  q: z.string().max(200).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(12),
  cat: z.array(z.string().min(1).max(80)).max(20).optional(),
  species: z.array(z.string().min(1).max(80)).max(20).optional(),
  gender: z.array(z.enum(["male", "female"])).optional(),
  kind: z.array(z.enum(["sale", "adoption"])).optional(),
  city: z.array(z.string().min(1).max(80)).max(20).optional(),
  min: money.optional(),
  max: money.optional(),
  sort: z.enum(["newest","oldest","price-asc","price-desc","name-asc",
                "rating-desc","popular","reading-asc","reading-desc"]).default("newest"),
});
```
**Wire arrays = repeated query keys.** The UI sends comma-joined lists; the boundary adapter must
map them (OQ-FILTER-1). `reading-asc/desc` are valid **only** for blog (OQ-SORT-1). Unsupported
filters/sorts for a resource → **422**.

## Acknowledgement

```ts
const Acknowledgement = z.strictObject({ accepted: z.boolean() });
```
Generic mutation ack. For entity mutations the
UI expects the **updated entity** back, not a bare ack — see per-endpoint contracts. Authentication
flows are out of scope — see [final-auth-system/](../final-auth-system/README.md).

---

## Cross-cutting rules

- **`strictObject` everywhere:** unknown fields are rejected (422). The backend must not accept
  client-supplied `ownerId`, `sellerId`, `role`, price, or ownership flags — these are derived from
  the session and persisted relationships (AUTHORIZATION.md).
- **Optional vs nullable:** the wire distinguishes `.optional()` (field may be absent) from
  `.nullable()` (field present, value `null`). E.g. `articleSchema.publishedAt` is
  `timestamp.nullable()` (always present, null when unpublished); `payoutSchema.decisionNote` is
  `.optional()`. The UI domain types use `?` (optional) extensively; the backend should preserve the
  distinction documented per-entity. See DATA_MODEL.md §3.
- **No `any`:** every wire field has a precise zod type. The frontend has zero `any`/`@ts-ignore`
  (AGENTS.md §19); the contract preserves that.