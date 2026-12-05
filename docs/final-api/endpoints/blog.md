# Endpoint Module — Blog

Public published posts (storefront) plus the admin article CMS. Canonical shapes:
[entities.md §4](../schemas/entities.md) (**three representations**), [requests.md §4](../schemas/requests.md)
(`articleDraftSchema` + `articleInputSchema` + `saveArticle`), [responses.md §1–§3](../schemas/responses.md),
[enums.md §5](../schemas/enums.md). Blog list conventions: [workflows/catalog-query.md](../workflows/catalog-query.md).

> **No backend exists.** Storefront fetcher TODOs: `/blog/posts`, `/blog/posts/{id}` (`src/lib/api/blog.ts`).
> Admin CMS writes the demo repository (`saveArticle`/`deleteArticle`). **Critical:** there are **three
> article representations** that must be reconciled — storefront `BlogPost` (content **blocks**),
> `BlogListItem` (projection), and admin `DemoArticle` (**plain-text** body) — plus the flat wire
> `articleSchema` (**OQ-BLOG-1, critical**). Status enums differ (**OQ-BLOG-STATUS**).

---

## 1. `listBlogPosts` — public published list

| | |
| --- | --- |
| Method / Path | `GET /blog/posts` (proposed; fetcher TODO `/blog/posts?`) |
| UI feature | `/Blog` hub + blog list (category filter, search, sort, pagination) |
| Fetcher | `getBlogPostPreviews({ categories?, query? })` → `BlogListItem[]` (`blog.ts`) |
| Auth / Role | public (published only) |
| Confidence | **Confirmed** (fetcher); pagination **Inferred** |

**Request — query:** `categories?: string[]`, `query?`, `sort?` (`BlogSortValue` =
`newest|oldest|reading-asc|reading-desc`), `page` (default 1), `pageSize` (**9** — `BLOG_PAGE_SIZE`,
distinct from catalog's 12). **OQ-SORT-1:** blog sort allowlist differs from catalog/wire.
**OQ-PAGE-1:** client-side pagination today.

**Response:** `200` page envelope of **`BlogListItem`** ([entities.md §4](../schemas/entities.md)):
`{ id, href, title, excerpt, imageSrc, authorName?, authorAvatarUrl?, readingTimeMinutes?, category?,
publishedAt? (ISO), publishedAtDisplay? }`. **Date quirk (Confirmed):** `blog.ts` holds a
`FA_DATE_TO_ISO` map (6 Jalali→ISO conversions) that is **removed when the API is wired** — the backend
must return ISO `publishedAt`; the client formats Jalali for `fa`. Empty → blog empty state.

**Errors:** `422` invalid query/sort. **Frontend integration:** blog URL store
(`lib/blog/use-blog-state.ts`), URL is source of truth; ISR 300. **Public source today (Confirmed —
`blog.ts`):** the storefront list/detail read **static demo mocks** (`blogPostsMock` previews +
`blogPostMock` detail); admin CMS articles (`DemoArticle`) are **not surfaced publicly** today.
Unifying the public feed with the CMS is part of **OQ-BLOG-1**. **Only `published`** posts appearing
publicly (drafts/archived admin-only) is the **proposed backend rule**, not a current client filter.
Preview cards without a detail record link to `/Blog?cat=…` via `blogPreviewHref` (`blog.ts:58`) rather
than a `/Blog/[id]` detail page.

---

## 2. `getBlogPost` — public detail

| | |
| --- | --- |
| Method / Path | `GET /blog/posts/{id}` (proposed; fetcher TODO) |
| UI feature | `/Blog/[id]` — rich article body, author, related posts, comments, Q&A |
| Fetcher | `getBlogPost(id)` → `BlogPost \| null` (matches id or slug) |
| Auth / Role | public |
| Confidence | **Confirmed** |

**Request — path:** `id` (normalized; id or slug — **OQ-ID-1 / OQ-SLUG-1**).

**Response:** `200` with the **storefront `BlogPost`** ([entities.md §4.1](../schemas/entities.md)):
`{ id, slug, title, excerpt, coverImage: BlogPostImage, category: BlogPostCategory, tags: BlogPostTag[],
author: BlogPostAuthor, status, publishedAt, updatedAt?, readingTimeMinutes,
content: BlogPostContentBlock[], seo: BlogPostSeo, stats: BlogPostStats, relatedPosts: RelatedBlogPost[] }`.
**`content` is a discriminated union of blocks:** `paragraph | heading(level 2|3|4) | image | quote |
list | callout | video`. This is **not** the plain-text `DemoArticle.body` nor the wire `articleSchema.body`
string (**OQ-BLOG-BODY, critical**). `404` → `null` → `notFound()`.

**Errors:** `404 NOT_FOUND`. **Frontend integration:** `generateStaticParams` + ISR 300; page builds
`BlogPosting` JSON-LD; comments/QA sections read engagement data ([engagement.md](engagement.md)).
**Stats (views/likes) must come from the record** — never fabricated.

---

## 3. `listBlogCategories` — see [categories.md §5](categories.md)

`getBlogPostFilterCategories()` → `string[]`. Proposed `GET /blog/categories`.

---

## 4. Admin article CMS — `/admin/articles` (Confirmed mutations; Inferred paths)

Routes: `/admin/blog` (list), `/admin/blog/new`, `/admin/blog/[id]` (editor),
`/admin/blog/[id]/preview`. Editor: `admin-article-editor.tsx`; list: `admin-blog.tsx`;
preview: `admin-article-preview.tsx`. **All admin role.** The editor uses `articleDraftSchema`
(`onBlur`) and has **no `<form>` element** — buttons call `persist()` → `trigger()` + `getValues()`.

| Op | Method / Path | Trigger | Demo mutation | Conf |
| --- | --- | --- | --- | --- |
| `adminListArticles` | `GET /admin/articles` | `admin-blog.tsx` (filters: status/category/query) | `selectScopedArticles` (all) | I |
| `adminCreateArticle` | `POST /admin/articles` | editor "save"/"publish" (new) | `saveArticle` (no existing) | C |
| `adminGetArticle` | `GET /admin/articles/{id}` | editor load | scoped read | I |
| `adminUpdateArticle` | `PUT /admin/articles/{id}` | editor save/draft/publish/unpublish/archive | `saveArticle` (existing) | C |
| `adminDeleteArticle` | `DELETE /admin/articles/{id}` | editor/list delete (confirm) | `deleteArticle` | C |
| `adminPreviewArticle` | `GET /admin/articles/{id}/preview` | `/admin/blog/[id]/preview` | read | I |

**Request body (create/update):** the editor produces a **`DemoArticle`**
([requests.md §4.2](../schemas/requests.md)): `{ id, slug, title, excerpt, body (PLAIN TEXT),
coverImage, author (STRING), category (STRING), tags: string[], status, createdAt, updatedAt,
publishedAt?, seoTitle, metaDescription, canonicalUrl? }`. Validation in `saveArticle`
(`demo-repository.ts:585`, Confirmed):
- `title.trim().length ≥ 2`, `slug.trim().length ≥ 2` **and** `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`.
- `body.trim().length ≥ 10` — **wire `articleInputSchema` requires ≥ 50** (**OQ-BLOG-BODY**).
- **Duplicate slug** (case-insensitive, excluding self) → `invalidInput`.
- Normalizes: trims fields, dedupes/trims `tags`, `seoTitle` falls back to `title`.
- `publishedAt` is set to `now` on first publish and **preserved** thereafter; cleared logic keeps the
  original when republishing.

**Status transitions (Confirmed via `saveArticle` audit action):** the `status` field drives
`article.created` (new), `article.published` (→published), `article.unpublished` (published→other),
`article.updated` (otherwise). **`DemoArticle.status` ∈ `draft|published|archived`** (3 —
`ARTICLE_STATUSES`); the **storefront `BlogPostStatus` adds `scheduled`** (4) — **OQ-BLOG-STATUS**.
There is **no separate publish endpoint**; publish/unpublish/archive are `status` values on update.

**Response:** `MutationResult` `{ok:true}` or `{ok:false, reason:"invalidInput"|"notFound"}` →
HTTP `200/201`, `422`, `404` ([responses.md §3](../schemas/responses.md)). Delete also removes
`contentStates["article:{id}"]` (Confirmed). **Errors:** `401/403` (non-admin), `404`, `422`
(validation/duplicate slug → **409** recommended, **OQ-SLUG-1**).

**Frontend integration:** editor shows live preview; `role="alert"`/`role="status"` notices; the
`form.reset(defaults, { keepFieldsRef: true })` fix (Confirmed) keeps RHF fields registered under
React Compiler. After save, the demo repository notifies listeners → list/editor re-render. Wired
client invalidates `/admin/articles` + the public `/blog/posts` cache when status changes to/from
published. **Known defect history:** typed-input reset bug fixed with `keepFieldsRef` (see
`docs/admin-panels/ADMIN_PANELS_TESTING_REPORT.md`).

---

## 5. The three representations (OQ-BLOG-1, critical)

| Representation | Body shape | Status enum | Used by |
| --- | --- | --- | --- |
| Storefront `BlogPost` | `content: BlogPostContentBlock[]` (rich blocks) | `draft\|scheduled\|published\|archived` | `/Blog/[id]` public detail |
| `BlogListItem` | projection (no body) | — | `/Blog` list |
| Admin `DemoArticle` | `body: string` (**plain text**) | `draft\|published\|archived` | admin CMS |
| Wire `articleSchema` | `body: string` (50–30000) | `draft\|published\|archived` | proposed DTO |

The backend must decide a **canonical article body** (rich blocks vs plain text) and a **canonical
status enum**, then map to each surface. The admin editor currently edits plain text while the public
page renders blocks — **these cannot both be satisfied by one flat string without a transformation
contract**. Logged as **OQ-BLOG-1 / OQ-BLOG-BODY / OQ-BLOG-STATUS / OQ-BLOG-TAGS** (tags are
`BlogPostTag[]` objects on the storefront vs `string[]` in admin/wire).

---

## 6. Open questions for this module

- **OQ-BLOG-1 (critical) / OQ-BLOG-BODY:** three body representations; rich blocks vs plain text.
- **OQ-BLOG-STATUS:** 3-value admin/wire vs 4-value storefront (`scheduled`).
- **OQ-BLOG-TAGS:** `BlogPostTag[]` vs `string[]`; category object vs string.
- **OQ-SORT-1 / OQ-PAGE-1:** blog sort allowlist + page size 9.
- **OQ-DATE-1:** `FA_DATE_TO_ISO` shim removed when wired; backend returns ISO.
- **OQ-ID-1 / OQ-SLUG-1 / OQ-IDEMP-1:** identifier + duplicate-slug conflict status.

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).