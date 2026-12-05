# API Final Audit Report — Backend Handoff Validation

**Audit date:** 2026-11-28 · **Branch:** `last-check` · **HEAD:** `ea04ab2` ("six auth")
**Scope:** independent, endpoint-by-endpoint re-verification of every non-auth document under
`docs/final-api/` against the actual frontend source, immediately before backend development.
**Mandate:** documentation-only. No application source, component, service, type, schema, or business
logic was modified. The finalized authentication set in [`final-auth-system/`](final-auth-system/) was
**not** modified, rewritten, renamed, moved, deleted, or reorganized.

> **Verdict in one line:** the specification is a **complete, source-traced extraction** and is
> internally consistent after this audit's corrections, but it is **NOT backend-ready** — **10 critical
> open questions** plus the **critical ownership decision (BQ-07)** still change request/response shapes.
> A backend may start on the confirmed read surfaces and the orders/moderation/activity mutations while
> those decisions are resolved; it cannot implement product/pet/shelter detail responses, analytics,
> finance, media, or shopping sync without guessing.

This report supersedes parts of the dated [API_AUDIT_REPORT.md](API_AUDIT_REPORT.md) (2026-11-26); that
file is preserved as a historical record with a superseding banner. The living decision register is
[BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md); the full analysis is
[OPEN_QUESTIONS.md](OPEN_QUESTIONS.md).

---

## 1. Scope, sources, and method

### 1.1 Sources of truth (in order)

1. **Runtime UI code** — what is rendered, submitted, filtered, displayed, and which fetcher each
   surface actually calls (verified by import/consumer grep, not by filename).
2. **Fetchers and demo mutations** — `src/lib/api/*`, `src/features/dashboard/data/demo-repository.ts`,
   `src/features/dashboard/domain/selectors.ts`, `src/lib/report/*`, `src/lib/qa/*`,
   `src/features/shopping/*`.
3. **Schemas** — form schemas and wire DTOs (`src/lib/api/schemas.ts`, domain `schemas.ts` files).
4. **Existing docs** — verified against 1–3; corrected only where they disagreed with source.

### 1.2 Areas inspected (verified, not estimated)

| Area | Evidence |
| --- | --- |
| Routes/layouts | all **50** `src/app/**/page.tsx` (22 storefront + 17 admin + 10 provider + `[...rest]`); `(main)`/`(dashboard)` layouts; `src/proxy.ts`; `sitemap.ts`/`robots.ts` |
| Storefront views/components | landing previews/newsletter/category tiles; products/pets/shelters/blog hubs + detail pages; catalog list shell + filter/sort/pagination; purchase cards (`PetSaleCard`, `PetAdoptionCard`, `MobileStickyCTA`); header search; cart/favorites/adoption |
| Panels | dashboard shell; admin home/orders/sellers/finance/listings/reports/moderation/blog/activity; provider home/orders/analytics/wallet/listings; `listing-form`, `admin-article-editor`, `report-center`, `moderation-center` |
| Data layer | `lib/api/{products,pets,shelters,blog,catalogs,schemas,client,errors,detail-hrefs}.ts`; `lib/report/*`; `lib/qa/index.ts`; `lib/catalog|blog` URL state |
| Domain | `features/dashboard/types.ts`; `domain/{seed,selectors,finance,money,ownership,time}.ts`; `data/demo-repository.ts`; `data/panels/*` facade |
| Types | `src/types/{product,pet,shelter}.ts`; card `types.ts`; shopping `model.ts` |
| Docs | every non-auth file under `docs/final-api/` (foundations, schemas, endpoints, workflows); `final-auth-system/` **directory name only** |

Three independent source inventories (lib/data layer, storefront, panels) were cross-checked against the
documentation; every "exported but unused" claim below was confirmed by a consumer grep.

### 1.3 Not inspected / not run (honest limitations)

- Anything **inside** `final-auth-system/` (by mandate) — auth is implemented NextAuth, out of scope.
- `docs/backend-api/openapi.yaml` (orphaned business spec outside this package; generator scripts missing).
- Real devices, Safari/Firefox, production hosting; browser rendering (no UI changed).
- `npm run typecheck` / `lint` / `test` / `build` were **not** run as part of this documentation audit
  (no source changed). The auth OpenAPI parity gate (`src/lib/api/openapi-parity.test.ts`) was inspected
  read-only to confirm the finalized auth spec is test-gated; see §6.

---

## 2. Operation counts (verified)

| Dimension | Count | Basis |
| --- | --- | --- |
| UI routes inventoried (`page.tsx`) | **50** | `find src/app -name page.tsx` |
| Business endpoint modules | **14** (+1 auth pointer stub = 15 files) | `endpoints/*.md` |
| Proposed non-auth operations | **93** | endpoint inventory §4 below; matches [API_AUDIT_REPORT.md §4](API_AUDIT_REPORT.md) |
| Demo-only operations | **1** (`clearDemoOverrides`) | no production equivalent |
| Live non-auth endpoints | **0** | `src/lib/api/client.ts` throws `NOT_CONFIGURED` before any `fetch` |
| Open questions (analysis) | **35** (10 critical / 14 major / 11 minor) | [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) |
| Decision register (Part A) | **13** (1 critical / 7 major / 5 minor) | [BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md) — BQ-13 added this audit |
| Non-auth documentation files | **39** | 38 prior + this report |

**Counting basis.** Counts are **per operation**. The [API_OVERVIEW.md §3](API_OVERVIEW.md) tables
combine some verbs (`POST/PUT/DELETE`) into single rows, so table row counts differ from operation
counts; §2 of that file was aligned to this inventory during this audit. The activity feed
(`GET /admin/activity`) is counted **once** under Activity, not Analytics (the duplicate `adminActivity`
row was removed — see §3.2).

---

## 3. Findings and corrections applied

Every correction below was verified against source before editing. No endpoint was invented; no
frontend semantics were changed.

### 3.1 Inaccurate contracts corrected

| # | File | Finding (verified evidence) | Correction |
| --- | --- | --- | --- |
| F1 | `endpoints/products.md` §4 | `unsupported→400` contradicted the canonical map | `unsupported→422` ([responses.md §3.3](schemas/responses.md)) |
| F2 | `endpoints/blog.md` §4 | duplicate-slug `409` cited **OQ-IDEMP-1** | recited to **OQ-SLUG-1** (the slug-uniqueness question) |
| F3 | `endpoints/moderation.md` §4–§5; `workflows/moderation.md` §4–§5 | `unsupported→400/409`; restore error list omitted 422 | canonical `unsupported→422` (OQ-IDEMP-1 marker retained); restore errors `401/403/404/409/422` |
| F4 | `endpoints/products.md` §3 | `getRelatedProducts` return typed `PetFoodProduct[]`; selection implied | return is **`ProductCardData[]`** (`products.ts:36`); demo **ignores the anchor id** (`void id`) and returns a static `mockRelatedProducts.slice` (`products.ts:38-39`); selection rule open (BQ-02) |
| F5 | `endpoints/pets.md` §3; `COVERAGE_MATRIX.md` §1; `API_OVERVIEW.md` §3.2; BQ-03 | `getFeaturedPets` presented as the landing/hub carousel fetcher | **exported but no UI consumer** (grep: definition only at `pets.ts:50`); carousels use `getPetCards()` (`catalogs.ts:393`); endpoint kept as a labeled **proposal** |
| F9 | `BACKEND_OPEN_QUESTIONS.md` BQ-12; `API_AUDIT_REPORT.md` banner | CSV-export path written both `/admin/analytics/export` and `/admin/reports/export` | canonical proposed path = **`GET /admin/analytics/export`** ([analytics.md §3](endpoints/analytics.md)); path recorded as undecided in BQ-12 |
| P1 | `endpoints/moderation.md` §6; `workflows/moderation.md` §6; `API_OVERVIEW.md` §3.11 | `setContentState` called "the manual visibility control behind listing preview/edit" | **no UI caller** (grep: definition only at `demo-repository.ts:402`); moderation flows through `resolveReport`/`restoreContent`; labeled proposed |
| P2 | `endpoints/analytics.md` §4.3, §5 | `shelterPerformance` shown as a live admin widget; status-counts "used by finance/blog/moderation" | `shelterPerformance` exercised only by `domain.test.ts` (line cite corrected `443→454`); `payoutStatusCounts` consumed only by the unused `data/panels` facade; `articleStatusCounts`/`reportStatusCounts` are live |
| P3 | `endpoints/blog.md` §1 | "Only published posts appear publicly" implied a live CMS filter | storefront reads **static mocks** (`blogPostsMock`/`blogPostMock`); CMS articles **not surfaced publicly** today; published-only is the proposed backend rule (OQ-BLOG-1); `blogPreviewHref` fallback noted |
| P4 | `endpoints/engagement.md` §3 | `getQAItems()` presented as the Q&A fetcher | **exported but no UI caller**; Q&A views import `mockQAItems` directly (layering debt, mirrors comments §1) |
| M1 | `endpoints/categories.md` §2 | "Same conventions as §1" | pet species **seeds every `petCategories` slug at 0** (`catalogs.ts:422-424`); empty catalog → all species at 0, not `[]` |
| M2 | `endpoints/pets.md` §2 | related-pets source unstated | related pets selected client-side from `getPetCards()` (`pet-details/index.tsx:44`); no separate endpoint |
| M3 | `workflows/catalog-query.md` §2; `COVERAGE_MATRIX.md` §4 | header autocomplete unstated | `HeaderSearch` debounced (300 ms) suggestions reuse the three catalog fetchers client-side; no suggest endpoint |

### 3.2 Duplicates / contradictions resolved

- **Duplicate operation (F8).** `API_OVERVIEW.md` §3.12 listed `adminActivity` at `GET /admin/activity`,
  duplicating `activityFeed` (§3.13 / [activity.md §1](endpoints/activity.md)) — the **same** operation
  (confirmed: activity.md §1 covers `/admin/activity` with range/kind/text filters). The duplicate row
  was removed and replaced with a cross-reference; Analytics count corrected `4→3`. This matches the
  already-correct treatment in [API_AUDIT_REPORT.md §4.12](API_AUDIT_REPORT.md).
- **Count inconsistency.** `API_OVERVIEW.md` §2 per-module counts (Products 11, Pets 11, Blog 9,
  Engagement 7, Shopping 9, Analytics 4) disagreed with the authoritative per-operation inventory.
  Aligned to **12 / 12 / 8 / 6 / 10 / 3** (total still **93**); added a per-operation counting note.
- **Error-map drift.** `unsupported` mapped to `400`/`400/409` in three places vs the canonical `422`
  ([responses.md §3.3](schemas/responses.md)); unified (F1/F3), retaining OQ-IDEMP-1 where the map is
  still proposed.
- **Export-path drift.** Two proposed paths for one operation (F9); canonicalized to analytics.md §3.

### 3.3 Missing coverage addressed (no invented endpoints)

- **F7 / BQ-13 — inert pet purchase & contact-seller CTAs.** `PetSaleCard.tsx:56-62` (disabled button,
  no `onClick`), `MobileStickyCTA.tsx:17-24`, `PetAdoptionCard.tsx:164` render honest unavailable notices
  with no operation. Previously absent from every inventory. Now recorded as **NOT-APPLICABLE (inert)**
  in [API_OVERVIEW.md §3.16](API_OVERVIEW.md) and `COVERAGE_MATRIX.md` §1, noted in `pets.md` §2, and
  tracked as **BQ-13 (Minor)**. Purchase remains out of scope (AGENTS.md §19.14); contact/inquiry scope
  is an owner decision (cross-referenced to BQ-09 `inquiryCount`). **No endpoint was proposed.**

### 3.4 Data-model inconsistencies (recorded, not silently merged)

The central divergence stands: the UI consumes **rich nested aggregates** while the wire DTOs in
`schemas.ts` are **flat**. These are logged as critical questions, not "fixed":

- **CQ-01/02/03/04/05** — `PetFoodProduct`/`PetDetails`/`ShelterDetail`/`BlogPost` vs flat
  `productSchema`/`petSchema`/`shelterSchema`/`articleSchema`. The UI-required shape wins
  ([schemas/entities.md](schemas/entities.md)); the flat DTO cannot populate the detail pages.
- **Money** — wire integer **Toman**; pet sale price **Rial** in the UI (OQ-MONEY-1); "IRT" display
  convention (OQ-MONEY-2). Three conventions documented in [COMMON_CONVENTIONS.md](COMMON_CONVENTIONS.md).
- **Enums** — shelter status (4 domain vs 2 wire), verification (3 vs 4), pet adoption status (6) vs
  shelter `AdoptionStatus` (3), taxonomies (`Species` vs `AnimalType`), article status (3 vs 4). All in
  [schemas/enums.md](schemas/enums.md) with OQ ids.
- **Wallet/ledger** — wire wallet diverges (CQ-07); **no ledger DTO/endpoint** (CQ-08 / OQ-LEDGER-1).
- **Report** — nested `DemoReport` vs flat `reportSchema`; note min **5 (UI) vs 1 (wire)** (OQ-REPORT-1);
  audit `actor` name string vs wire `actorId` (OQ-AUDIT-ACTOR).
- **Analytics** — generic `analyticsSchema` envelope cannot represent the typed widgets (CQ-09).
- **Shopping** — rich `CardSnapshot` vs id-only DTOs; composite keys; sync undecided (OQ-SHOP-1).

---

## 4. Matrix B — Endpoint inventory (authoritative)

**All endpoints below are _proposed_** — no business backend exists; paths derive from fetcher TODOs and
demo-repository mutations. `Conf`: C = Confirmed shape, I = Inferred path/envelope, U = Unconfirmed
(backend decision), L = Local-only today. The **Authoritative Documentation** column is the single spec
per operation (reference, not copy).

| Module | Operation | HTTP Method | Endpoint (proposed) | Authoritative Documentation | Status |
| --- | --- | --- | --- | --- | --- |
| Products | listProducts | GET | `/products` | [products.md §1](endpoints/products.md) | DOCUMENTED (C; OQ-PAGE/FILTER/SORT) |
| Products | getProduct | GET | `/products/{id}` | [products.md §2](endpoints/products.md) | DOCUMENTED (C; CQ-01) |
| Products | getRelatedProducts | GET | `/products/{id}/related` | [products.md §3](endpoints/products.md) | DOCUMENTED (C shape; rule BQ-02) |
| Products | meListProducts | GET | `/me/products` | [products.md §4](endpoints/products.md) | DOCUMENTED (I) |
| Products | meCreateProduct | POST | `/me/products` | [products.md §4](endpoints/products.md) | DOCUMENTED (I; BQ-06/07) |
| Products | meGetProduct | GET | `/me/products/{id}` | [products.md §4](endpoints/products.md) | DOCUMENTED (I) |
| Products | meUpdateProduct | PUT | `/me/products/{id}` | [products.md §4](endpoints/products.md) | DOCUMENTED (I) |
| Products | meDeleteProduct | DELETE | `/me/products/{id}` | [products.md §4](endpoints/products.md) | DOCUMENTED (I) |
| Products | adminListProducts | GET | `/admin/products` | [products.md §5](endpoints/products.md) | DOCUMENTED (I) |
| Products | adminCreateProduct | POST | `/admin/products` | [products.md §5](endpoints/products.md) | DOCUMENTED (I) |
| Products | adminUpdateProduct | PUT | `/admin/products/{id}` | [products.md §5](endpoints/products.md) | DOCUMENTED (I) |
| Products | adminDeleteProduct | DELETE | `/admin/products/{id}` | [products.md §5](endpoints/products.md) | DOCUMENTED (I) |
| Pets | listPets | GET | `/pets` (TODO `/pets/list`) | [pets.md §1](endpoints/pets.md) | DOCUMENTED (C; OQ-PATH-1) |
| Pets | getPetDetails | GET | `/pets/{id}` | [pets.md §2](endpoints/pets.md) | DOCUMENTED (C; CQ-02/06/10) |
| Pets | getFeaturedPets | GET | `/pets?featured=true&limit=` | [pets.md §3](endpoints/pets.md) | DOCUMENTED (C shape; **unused**; BQ-03) |
| Pets | meListPets | GET | `/me/pets` | [pets.md §4](endpoints/pets.md) | DOCUMENTED (I) |
| Pets | meCreatePet | POST | `/me/pets` | [pets.md §4](endpoints/pets.md) | DOCUMENTED (I; kind-gated) |
| Pets | meGetPet | GET | `/me/pets/{id}` | [pets.md §4](endpoints/pets.md) | DOCUMENTED (I) |
| Pets | meUpdatePet | PUT | `/me/pets/{id}` | [pets.md §4](endpoints/pets.md) | DOCUMENTED (I) |
| Pets | meDeletePet | DELETE | `/me/pets/{id}` | [pets.md §4](endpoints/pets.md) | DOCUMENTED (I) |
| Pets | adminListPets | GET | `/admin/pets` | [pets.md §5](endpoints/pets.md) | DOCUMENTED (I) |
| Pets | adminCreatePet | POST | `/admin/pets` | [pets.md §5](endpoints/pets.md) | DOCUMENTED (I) |
| Pets | adminUpdatePet | PUT | `/admin/pets/{id}` | [pets.md §5](endpoints/pets.md) | DOCUMENTED (I) |
| Pets | adminDeletePet | DELETE | `/admin/pets/{id}` | [pets.md §5](endpoints/pets.md) | DOCUMENTED (I) |
| Shelters | listShelters | GET | `/shelters` | [shelters.md §1](endpoints/shelters.md) | DOCUMENTED (C) |
| Shelters | getShelter | GET | `/shelters/{id}` | [shelters.md §2](endpoints/shelters.md) | DOCUMENTED (C; CQ-03) |
| Shelters | listShelterPets | GET | `/shelters/{id}/pets` (TODO `/shelters/pets`) | [shelters.md §3](endpoints/shelters.md) | DOCUMENTED (C; OQ-PATH-1) |
| Shelters | meListShelters | GET | `/me/shelters` | [shelters.md §5](endpoints/shelters.md) | DOCUMENTED (I) |
| Shelters | meGetShelter | GET | `/me/shelters/{id}` | [shelters.md §5](endpoints/shelters.md) | DOCUMENTED (I) |
| Shelters | meUpdateShelter | PUT | `/me/shelters/{id}` | [shelters.md §5](endpoints/shelters.md) | DOCUMENTED (I; **no create**) |
| Shelters | meDeleteShelter | DELETE | `/me/shelters/{id}` | [shelters.md §5](endpoints/shelters.md) | DOCUMENTED (I) |
| Shelters | adminListShelters | GET | `/admin/shelters` | [shelters.md §6](endpoints/shelters.md) | DOCUMENTED (I) |
| Shelters | adminCreateShelter | POST | `/admin/shelters` | [shelters.md §6](endpoints/shelters.md) | DOCUMENTED (I) |
| Shelters | adminUpdateShelter | PUT | `/admin/shelters/{id}` | [shelters.md §6](endpoints/shelters.md) | DOCUMENTED (I) |
| Shelters | adminDeleteShelter | DELETE | `/admin/shelters/{id}` | [shelters.md §6](endpoints/shelters.md) | DOCUMENTED (I) |
| Categories | listCategories | GET | `/catalog/categories` | [categories.md §1](endpoints/categories.md) | DOCUMENTED (C shape/I path; OQ-FACET-1) |
| Categories | listPetSpecies | GET | `/catalog/species` | [categories.md §2](endpoints/categories.md) | DOCUMENTED (C; seeds zero counts) |
| Categories | listShelterCities | GET | `/catalog/cities` | [categories.md §3](endpoints/categories.md) | DOCUMENTED (C shape/I path) |
| Categories | listBlogCategories | GET | `/blog/categories` | [categories.md §4](endpoints/categories.md) | DOCUMENTED (C shape/I path) |
| Blog | listBlogPosts | GET | `/blog/posts` | [blog.md §1](endpoints/blog.md) | DOCUMENTED (C; page 9) |
| Blog | getBlogPost | GET | `/blog/posts/{id}` | [blog.md §2](endpoints/blog.md) | DOCUMENTED (C; CQ-04/05) |
| Blog | adminListArticles | GET | `/admin/articles` | [blog.md §3](endpoints/blog.md) | DOCUMENTED (I) |
| Blog | adminCreateArticle | POST | `/admin/articles` | [blog.md §4](endpoints/blog.md) | DOCUMENTED (C) |
| Blog | adminGetArticle | GET | `/admin/articles/{id}` | [blog.md §4](endpoints/blog.md) | DOCUMENTED (I) |
| Blog | adminUpdateArticle | PUT | `/admin/articles/{id}` | [blog.md §4](endpoints/blog.md) | DOCUMENTED (C; save/publish/unpublish/archive) |
| Blog | adminDeleteArticle | DELETE | `/admin/articles/{id}` | [blog.md §4](endpoints/blog.md) | DOCUMENTED (C) |
| Blog | adminPreviewArticle | GET | `/admin/articles/{id}/preview` | [blog.md §5](endpoints/blog.md) | DOCUMENTED (I; client preview today) |
| Engagement | listComments | GET | `/content/{type}/{id}/comments` | [engagement.md §1](endpoints/engagement.md) | DOCUMENTED (C shape; direct mock import) |
| Engagement | createComment | POST | `/content/{type}/{id}/comments` | [engagement.md §2](endpoints/engagement.md) | UNCONFIRMED (inert; OQ-COMMENT-1) |
| Engagement | listQuestions | GET | `/content/{type}/{id}/questions` | [engagement.md §3](endpoints/engagement.md) | DOCUMENTED (C shape; returns all) |
| Engagement | createQuestion | POST | `/content/{type}/{id}/questions` | [engagement.md §4](endpoints/engagement.md) | UNCONFIRMED (inert; OQ-QA-1) |
| Engagement | createAnswer | POST | `/content/{type}/{id}/questions/{qid}/answers` | [engagement.md §4](endpoints/engagement.md) | UNCONFIRMED (inert) |
| Engagement | submitReport | POST | `/reports` | [engagement.md §5](endpoints/engagement.md) | DOCUMENTED (C; OQ-REPORT-1) |
| Shopping | listFavorites | GET | `/me/favorites` | [shopping.md §2](endpoints/shopping.md) | LOCAL-ONLY (L/I; OQ-SHOP-1) |
| Shopping | addFavorite | PUT | `/me/favorites/{type}/{entityId}` | [shopping.md §2](endpoints/shopping.md) | LOCAL-ONLY |
| Shopping | removeFavorite | DELETE | `/me/favorites/{type}/{entityId}` | [shopping.md §2](endpoints/shopping.md) | LOCAL-ONLY |
| Shopping | getCart | GET | `/me/cart` | [shopping.md §3](endpoints/shopping.md) | LOCAL-ONLY |
| Shopping | replaceCart/addLine | PUT | `/me/cart` | [shopping.md §3](endpoints/shopping.md) | LOCAL-ONLY |
| Shopping | removeCartLine | DELETE | `/me/cart/{lineId}` | [shopping.md §3](endpoints/shopping.md) | LOCAL-ONLY |
| Shopping | clearCart | DELETE | `/me/cart` | [shopping.md §3](endpoints/shopping.md) | LOCAL-ONLY |
| Shopping | listAdoption | GET | `/me/adoption-list` | [shopping.md §4](endpoints/shopping.md) | LOCAL-ONLY |
| Shopping | saveAdoption | PUT | `/me/adoption-list/{petId}` | [shopping.md §4](endpoints/shopping.md) | LOCAL-ONLY |
| Shopping | removeAdoption | DELETE | `/me/adoption-list/{petId}` | [shopping.md §4](endpoints/shopping.md) | LOCAL-ONLY |
| Orders | meListOrders | GET | `/me/orders` | [orders.md §1](endpoints/orders.md) | DOCUMENTED (C) |
| Orders | meGetOrder | GET | `/me/orders/{id}` | [orders.md §2](endpoints/orders.md) | DOCUMENTED (C) |
| Orders | meTransitionOrder | PATCH | `/me/orders/{id}/status` | [orders.md §3](endpoints/orders.md) | DOCUMENTED (C; seller subset) |
| Orders | adminListOrders | GET | `/admin/orders` | [orders.md §4](endpoints/orders.md) | DOCUMENTED (C) |
| Orders | adminGetOrder | GET | `/admin/orders/{id}` | [orders.md §5](endpoints/orders.md) | DOCUMENTED (C) |
| Orders | adminTransitionOrder | PATCH | `/admin/orders/{id}/status` | [orders.md §6](endpoints/orders.md) | DOCUMENTED (C; any valid) |
| Finance | getWallet | GET | `/me/wallet` | [finance.md §1](endpoints/finance.md) | DOCUMENTED (C shape; CQ-07) |
| Finance | listLedger | GET | `/me/wallet/transactions` | [finance.md §2](endpoints/finance.md) | UNCONFIRMED (CQ-08/OQ-LEDGER-1) |
| Finance | meListPayouts | GET | `/me/payouts` | [finance.md §3](endpoints/finance.md) | DOCUMENTED (C) |
| Finance | requestPayout | POST | `/me/payouts` | [finance.md §3](endpoints/finance.md) | DOCUMENTED (C) |
| Finance | adminListPayouts | GET | `/admin/payouts` | [finance.md §4](endpoints/finance.md) | DOCUMENTED (C) |
| Finance | decidePayout | PATCH | `/admin/payouts/{id}` | [finance.md §4](endpoints/finance.md) | DOCUMENTED (C; approve/reject/pay) |
| Finance | adminGetSellerWallet | GET | `/admin/sellers/{id}/wallet` | [finance.md §5](endpoints/finance.md) | DOCUMENTED (I; read-only) |
| Providers | adminListProviders | GET | `/admin/providers` | [providers.md §1](endpoints/providers.md) | DOCUMENTED (C shape; BQ-10) |
| Providers | adminListSellers | GET | `/admin/sellers` | [providers.md §2](endpoints/providers.md) | DOCUMENTED (C) |
| Providers | adminGetSeller | GET | `/admin/sellers/{id}` | [providers.md §3](endpoints/providers.md) | DOCUMENTED (C) |
| Moderation | adminListReports | GET | `/admin/reports` | [moderation.md §1](endpoints/moderation.md) | DOCUMENTED (C) |
| Moderation | adminGetReport | GET | `/admin/reports/{id}` | [moderation.md §2](endpoints/moderation.md) | DOCUMENTED (I; BQ-01) |
| Moderation | assignReport | PUT | `/admin/reports/{id}/assignment` | [moderation.md §3](endpoints/moderation.md) | DOCUMENTED (C; BQ-11) |
| Moderation | resolveReport | PUT | `/admin/reports/{id}/decision` | [moderation.md §4](endpoints/moderation.md) | DOCUMENTED (C) |
| Moderation | restoreContent | POST | `/admin/reports/{id}/restore` | [moderation.md §5](endpoints/moderation.md) | DOCUMENTED (C) |
| Moderation | setContentState | PUT | `/admin/content/{type}/{id}/state` | [moderation.md §6](endpoints/moderation.md) | DOCUMENTED (C; **no UI caller**) |
| Moderation | moderationQueue | GET | `/admin/moderation` | [moderation.md §7](endpoints/moderation.md) | DOCUMENTED (C) |
| Analytics | adminAnalytics | GET | `/admin/analytics` | [analytics.md §1](endpoints/analytics.md) | UNCONFIRMED (CQ-09) |
| Analytics | providerAnalytics | GET | `/me/analytics` | [analytics.md §4](endpoints/analytics.md) | UNCONFIRMED (CQ-09) |
| Analytics | exportReportsCsv | GET | `/admin/analytics/export` | [analytics.md §3](endpoints/analytics.md) | LOCAL-ONLY (I; client CSV; BQ-12) |
| Activity | activityFeed | GET | `/admin/activity` (and `/me/activity`) | [activity.md §1](endpoints/activity.md) | DOCUMENTED (C shape) |
| Activity | auditTrail | GET | `/admin/audit` | [activity.md §2](endpoints/activity.md) | DOCUMENTED (C shape; OQ-AUDIT-ACTOR) |
| Media | createUpload | POST | `/media/uploads` | [media.md §1](endpoints/media.md) | UNCONFIRMED (OQ-UPLOAD-1) |
| Media | getUpload | GET | `/media/uploads/{id}` | [media.md §2](endpoints/media.md) | UNCONFIRMED |
| Demo | clearDemoOverrides | POST | `/admin/demo/reset` | [API_OVERVIEW.md §3.15](API_OVERVIEW.md) | LOCAL-ONLY (demo; no production equivalent) |

**Inert / not-applicable surfaces (no operation proposed):** newsletter subscribe (BQ-04), landing
category tiles (BQ-05), pet purchase/contact CTAs (BQ-13), comment/QA writes (inert; OQ-COMMENT-1/QA-1),
theme/language/navigation/motion/SEO/404/mobile filter sheet. Checkout, payment, order placement, and
adoption-application processing are **out of scope** (AGENTS.md §19.14).

---

## 5. Matrix A — Coverage / contract verification

`Request Verified` / `Response Verified` / `Error Cases Verified`: **✓** = evidenced and consistent;
**~** = shape confirmed but a decision is open; **✗** = unconfirmed (backend decision). Every operation
maps to a contract or an explicit unresolved item — no hidden backend dependency.

| Module | Page/Component | User Operation | API Specification | Request Verified | Response Verified | Error Cases Verified | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Products | `/Products*`, catalog | browse/filter/sort/page | [products.md §1](endpoints/products.md) | ~ | ~ | ✓ | DOCUMENTED |
| Products | `/Products/[id]` | view detail | [products.md §2](endpoints/products.md) | ✓ | ~ (CQ-01) | ✓ | DOCUMENTED |
| Products | `/Products/[id]` | view related | [products.md §3](endpoints/products.md) | ✓ | ✓ (card[]) | ~ (BQ-02) | DOCUMENTED |
| Products | `/dashboard/products*`, `/admin/products*` | CRUD | [products.md §4–§5](endpoints/products.md) | ~ (BQ-06/07) | ~ | ✓ | DOCUMENTED |
| Pets | `/Pets*`, catalog | browse/filter | [pets.md §1](endpoints/pets.md) | ~ | ~ | ✓ | DOCUMENTED |
| Pets | `/Pets/[id]`, `/Shelters/PetDetail/[id]` | view detail | [pets.md §2](endpoints/pets.md) | ✓ | ~ (CQ-02/06/10) | ✓ | DOCUMENTED |
| Pets | landing/hub carousels | view featured | [pets.md §3](endpoints/pets.md) | ~ | ✓ | ~ (BQ-03) | DOCUMENTED (unused fetcher) |
| Pets | `/Pets/[id]` | purchase / contact seller | [API_OVERVIEW.md §3.16](API_OVERVIEW.md) | ✗ | ✗ | ✗ | NOT-APPLICABLE (inert; BQ-13) |
| Pets | `/dashboard/pets*`, `/admin/pets*` | CRUD | [pets.md §4–§5](endpoints/pets.md) | ~ | ~ | ✓ | DOCUMENTED |
| Shelters | `/Shelters*`, catalog | browse/filter | [shelters.md §1](endpoints/shelters.md) | ~ | ~ | ✓ | DOCUMENTED |
| Shelters | `/Shelters/[id]` | view detail | [shelters.md §2](endpoints/shelters.md) | ✓ | ~ (CQ-03) | ✓ | DOCUMENTED |
| Shelters | `/Shelters/ShelterPetsList*` | browse shelter animals | [shelters.md §3](endpoints/shelters.md) | ~ | ~ | ✓ | DOCUMENTED |
| Shelters | `/dashboard/shelters*`, `/admin/shelters*` | CRUD (no provider create) | [shelters.md §5–§6](endpoints/shelters.md) | ✓ | ~ | ✓ | DOCUMENTED |
| Categories | catalog/blog filter panels | facet options | [categories.md](endpoints/categories.md) | ✓ | ✓ | ✓ | DOCUMENTED (OQ-FACET-1) |
| Blog | `/Blog*` | browse/read | [blog.md §1–§2](endpoints/blog.md) | ✓ | ~ (CQ-04/05) | ✓ | DOCUMENTED |
| Blog | `/admin/blog*` | CMS CRUD/publish | [blog.md §3–§5](endpoints/blog.md) | ✓ | ✓ | ✓ | DOCUMENTED |
| Engagement | detail pages | view comments/Q&A | [engagement.md §1,§3](endpoints/engagement.md) | ✓ | ~ (OQ-COMMENT-1/QA-1) | ✓ | DOCUMENTED |
| Engagement | detail pages | submit comment/QA | [engagement.md §2,§4](endpoints/engagement.md) | ✗ | ✗ | ✗ | UNCONFIRMED (inert) |
| Engagement | report modal | submit report | [engagement.md §5](endpoints/engagement.md) | ✓ | ✓ | ✓ | DOCUMENTED (OQ-REPORT-1) |
| Shopping | `/Cart`,`/Favorites`,`/Adoption` | manage lists | [shopping.md](endpoints/shopping.md) | ~ (OQ-SHOP-1) | ~ | ~ | LOCAL-ONLY |
| Orders | `/admin/orders*`, `/dashboard/orders*` | list/detail/transition | [orders.md](endpoints/orders.md) | ✓ | ✓ | ✓ | DOCUMENTED (OQ-IDEMP-1/DATE-1) |
| Finance | `/dashboard/wallet*`, `/admin/finance` | wallet/payouts | [finance.md §1,§3–§5](endpoints/finance.md) | ✓ | ~ (CQ-07) | ✓ | DOCUMENTED |
| Finance | `/dashboard/wallet/transactions` | view ledger | [finance.md §2](endpoints/finance.md) | ✗ | ✗ (CQ-08) | ~ | UNCONFIRMED |
| Providers | `/admin/sellers*`, `/admin/users`, shell | registry/comparison | [providers.md](endpoints/providers.md) | ✓ | ✓ | ✓ | DOCUMENTED (BQ-08/10) |
| Moderation | `/admin/reports`, `/admin/moderation` | queue/assign/decide/restore | [moderation.md](endpoints/moderation.md) | ✓ | ✓ | ✓ | DOCUMENTED (BQ-01/11/12) |
| Analytics | `/admin`, `/dashboard`, `/dashboard/analytics` | KPIs/trends/tables | [analytics.md](endpoints/analytics.md) | ✗ | ✗ (CQ-09) | ~ | UNCONFIRMED |
| Analytics | `/admin/reports` | export CSV | [analytics.md §3](endpoints/analytics.md) | ~ | ~ | ~ | LOCAL-ONLY (BQ-12) |
| Activity | `/admin/activity`, panel homes | feed/audit | [activity.md](endpoints/activity.md) | ✓ | ✓ | ✓ | DOCUMENTED (OQ-AUDIT-ACTOR) |
| Media | listing/article forms | pick image | [media.md](endpoints/media.md) | ✗ | ✗ | ✗ | UNCONFIRMED (OQ-UPLOAD-1) |
| Demo | `/admin` | reset demo | [API_OVERVIEW.md §3.15](API_OVERVIEW.md) | ✓ | ✓ | ✓ | LOCAL-ONLY (demo) |
| Auth | `/account/[flow]`, panel gate | sign-in/out, access | [final-auth-system/](final-auth-system/) | — | — | — | OUT-OF-SCOPE (implemented) |

The full route-level mapping (all 50 `page.tsx` routes, per-action splits) is in
[COVERAGE_MATRIX.md](COVERAGE_MATRIX.md) §1–§5.

---

## 6. Matrix C — Data-model consistency

| Entity | Canonical Definition | Used By Modules | Type Consistency | Status |
| --- | --- | --- | --- | --- |
| Product | [entities.md §1](schemas/entities.md) (`PetFoodProduct`, rich) | Products, Analytics, Shopping, Moderation | rich domain vs flat `productSchema` | DIVERGENT — CQ-01 |
| Pet | [entities.md §2](schemas/entities.md) (`PetDetails`, sale/adoption) | Pets, Shelters, Analytics, Shopping | rich vs flat `petSchema`; status enum; Rial vs Toman | DIVERGENT — CQ-02/06/10, OQ-MONEY-1 |
| Shelter | [entities.md §3](schemas/entities.md) (`ShelterDetail`, 20+ sub-groups) | Shelters, Analytics, Moderation | rich vs flat `shelterSchema`; status/verification enums | DIVERGENT — CQ-03 |
| Blog | [entities.md §4](schemas/entities.md) (`BlogPost` / `DemoArticle` / `BlogListItem`) | Blog, Engagement, Analytics | three representations; body format; status 3 vs 4 | DIVERGENT — CQ-04/05, OQ-BLOG-STATUS |
| Order | [entities.md §5](schemas/entities.md) (`DemoOrder`) | Orders, Finance, Analytics, Activity | missing transition timestamps | DIVERGENT — OQ-DATE-1 |
| Payout | [entities.md §6](schemas/entities.md) (`DemoPayout`) | Finance, Analytics, Activity | missing decision/pay timestamps | DIVERGENT — CQ-08, OQ-DATE-1 |
| Report / moderation | [entities.md §7](schemas/entities.md) (`DemoReport`, `ContentModerationState`, `DemoAuditEntry`) | Moderation, Engagement, Activity | nested vs flat; note min 5 vs 1; actor name vs id | DIVERGENT — OQ-REPORT-1/AUDIT-ACTOR |
| Comments / Q&A | [entities.md §8](schemas/entities.md) (`CommentsType`, `QAItem`, `Answers`) | Engagement | rich vs minimal wire; single vs multiple answers | DIVERGENT — OQ-COMMENT-1/QA-1 |
| Wallet / ledger | [entities.md §9](schemas/entities.md) (`WalletSummary`, `LedgerEntry`) | Finance, Analytics | wallet names/negativity; **no ledger DTO** | DIVERGENT — CQ-07/08 |
| Providers / sellers | [entities.md §10](schemas/entities.md) (`DemoSeller`, `DemoProviderRecord`) | Providers, Orders, Finance | workspace id vs provider id | DIVERGENT — BQ-07/08 |
| Analytics widgets | [analytics.md](endpoints/analytics.md) (typed read models) | Analytics, Activity | generic `analyticsSchema` ≠ typed widgets | DIVERGENT — CQ-09 |
| Shopping | [entities.md §12](schemas/entities.md) (`ShopItem`, `CartLine`, `FavoriteItem`, `CardSnapshot`) | Shopping | snapshot vs id-only; composite keys | DIVERGENT — OQ-SHOP-1 |
| Money (cross-cutting) | [COMMON_CONVENTIONS.md](COMMON_CONVENTIONS.md) | Products, Pets, Finance, Analytics | wire Toman / pet Rial / "IRT" display | DOCUMENTED divergence — OQ-MONEY-1/2 |
| Ids / slugs | [COMMON_CONVENTIONS.md §2](COMMON_CONVENTIONS.md) | all | id-or-slug resolution; card `_id=slug` quirk | DOCUMENTED — OQ-ID-1/SLUG-1 |
| Enums | [schemas/enums.md](schemas/enums.md) | all | per-entity status/verification/species unions | DOCUMENTED divergences (OQ ids inline) |
| Pagination / filtering | [COMMON_CONVENTIONS.md](COMMON_CONVENTIONS.md), [responses.md §2](schemas/responses.md) | catalogs, blog, panels | client-side today; comma vs repeated keys; 7 vs 9 sort | DOCUMENTED — OQ-PAGE/FILTER/SORT-1 |
| Mutation result → HTTP | [responses.md §3.3](schemas/responses.md) | all mutations | canonical map; `unsupported→422` | CONSISTENT after F1/F3 (map still proposed — OQ-IDEMP-1) |

**Rule preserved:** distinct domain models, request DTOs, response DTOs, view models, and form models
are kept separate ([DATA_MODEL.md](DATA_MODEL.md), [TYPE_INDEX.md](TYPE_INDEX.md)); transformations are
documented at the boundary, not silently merged.

---

## 7. Unresolved questions

- **35 analysis OQs** — [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md): 10 critical, 14 major, 11 minor.
- **13 decision-register entries (Part A)** — [BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md):
  1 critical (BQ-07 ownership), 7 major, 5 minor (BQ-13 added this audit). Part B consolidates the 10
  critical OQs (CQ-01…CQ-10); Part C tracks the 25 non-critical OQs.

**Critical blockers (must resolve before implementing the affected contracts):** CQ-01 product shape,
CQ-02 pet shape, CQ-03 shelter shape, CQ-04/05 blog body/representation, CQ-06 pet status, CQ-07 wallet,
CQ-08 ledger, CQ-09 analytics read models, CQ-10 pet money, and **BQ-07** ownership/provisioning. Each
has module, page/component, operation, exact uncertainty, evidence, why-it-matters, a specific question,
and API impact in the register. None is presented as confirmed.

---

## 8. OpenAPI decision (§13)

**No business OpenAPI specification was created or modified.**

1. The finalized auth spec [`final-auth-system/openapi.yaml`](final-auth-system/openapi.yaml) is
   **untouchable** and is validated by a runtime gate (`src/lib/api/openapi-parity.test.ts`: every named
   example `safeParse`s against the runtime contract schemas; enums match; production permissions exclude
   `demo.reset`). It contains **no business endpoints** and was not edited.
2. `docs/backend-api/openapi.yaml` is an **orphaned** business spec outside this package (its generator
   `scripts/generate-openapi.mjs` is missing); it was not treated as a source of truth.
3. A new business OpenAPI would publish **guesses as schema**: the 10 critical OQs + BQ-07 change
   request/response shapes, paths are Inferred (some explicitly inconsistent), and no server exists to
   validate against. Per the mandate ("Do not invent missing contracts to fill an OpenAPI file"), the
   endpoint inventory (§4) is the authoritative machine-readable input for a future spec once the
   critical decisions are logged.

---

## 9. Module readiness (§15)

| Module | Verdict | Blocking / open items |
| --- | --- | --- |
| Products | **NOT READY** | CQ-01; BQ-02/06/07/09 |
| Pets | **NOT READY** | CQ-02/06/10; BQ-03/06/07/09/13 |
| Shelters | **NOT READY** | CQ-03; BQ-06/07/08 |
| Categories | **READY WITH OPEN QUESTIONS** | OQ-FACET-1, BQ-05 (reads confirmed; no writes needed) |
| Blog | **NOT READY** | CQ-04/05; OQ-BLOG-STATUS/TAGS |
| Engagement | **NOT READY** | OQ-COMMENT-1/QA-1 (writes inert; reads confirmed) |
| Shopping | **NOT READY** | OQ-SHOP-1 (local-only; sync undecided) |
| Orders | **READY WITH OPEN QUESTIONS** | OQ-ID-1/IDEMP-1/DATE-1 (shapes/transitions confirmed) |
| Finance | **NOT READY** | CQ-07/08; OQ-MONEY-2 |
| Providers | **READY WITH OPEN QUESTIONS** | BQ-07/08/10 (reads confirmed; no writes) |
| Moderation | **READY WITH OPEN QUESTIONS** | BQ-01/11/12; OQ-REPORT-1 (mutations confirmed) |
| Analytics | **NOT READY** | CQ-09 (typed read models undefined) |
| Activity | **READY WITH OPEN QUESTIONS** | OQ-AUDIT-ACTOR/DATE-1; BQ-01 (shape confirmed) |
| Media | **NOT READY** | OQ-UPLOAD-1; BQ-06 |

**Overall: NOT READY.** No module is fully READY without at least one decision; **9 modules are NOT
READY** — 6 blocked by critical shape/ownership questions (Products, Pets, Shelters, Blog, Finance,
Analytics), and Engagement, Shopping, and Media because their write/sync/upload contracts are
unconfirmed. Per the mandate, the package is **not** marked READY while any critical backend requirement
remains open. The other **5 modules are READY WITH OPEN QUESTIONS** (non-critical decisions only).

- **Critical blockers:** CQ-01…CQ-10, BQ-07 (change shapes/ownership).
- **Non-critical questions:** the 14 major + 11 minor OQs and 12 non-critical BQs (naming, scope,
  implementation location) — documented with recommendations.
- **Optional improvements:** server-side facets/counts, typed analytics envelopes, ledger DTO, upload
  flow, shopping sync — all proposals, none required by the current UI.

**Safe starting points while decisions are resolved:** public catalog **reads**, Orders, Moderation, and
Activity (Confirmed shapes/mutations), with the canonical error map and ownership rules in
[AUTHORIZATION.md](AUTHORIZATION.md).

---

## 10. Second independent verification pass (§14)

| # | Backend-developer question | Result |
| --- | --- | --- |
| 1 | Can I find every operation the UI needs? | Yes — §4 inventory + [COVERAGE_MATRIX.md](COVERAGE_MATRIX.md); inert surfaces explicit |
| 2 | Is any backend dependency hidden in the UI? | No — purchase/contact/newsletter/tiles/inert forms all inventoried |
| 3 | Are request fields evidenced? | Yes for Confirmed contracts; open ones flagged (~) not invented |
| 4 | Are response shapes concrete (not "returns the item")? | Yes — [schemas/entities.md](schemas/entities.md) + per-endpoint field lists |
| 5 | Is the error format established, not invented? | Yes — [ERROR_HANDLING.md](ERROR_HANDLING.md) + canonical [responses.md §3.3](schemas/responses.md); unified this audit |
| 6 | Are business rules (transitions, ownership, side-effects) documented? | Yes — [AUTHORIZATION.md §5](AUTHORIZATION.md), workflows |
| 7 | One authoritative spec per operation? | Yes — duplicate `adminActivity` removed (F8) |
| 8 | One canonical model per shared entity? | Yes — [schemas/](schemas/); divergences logged, not merged |
| 9 | Are proposed paths marked proposed? | Yes — §4 header + per-row TODO notes |
| 10 | Are inferred/proposed contracts never called confirmed? | Yes — confidence labels throughout; unused fetchers flagged |
| 11 | Any unnecessary endpoints for client-reliable operations? | No — facets/CSV/suggest/search noted client-side; no suggest endpoint invented |
| 12 | Outdated examples / duplicates / contradictions? | Corrected (F1–F9, P1–P4, M1–M3); historical records banner-flagged |
| 13 | Broken internal links? | Re-checked — see §11 |
| 14 | `final-auth-system/` unmodified? | Yes — `git --no-pager diff --numstat -- docs/final-api/final-auth-system` empty |
| 15 | Source unmodified? | Yes — `git --no-pager diff --numstat -- src` empty |

---

## 11. Verification performed

| Check | Method | Result |
| --- | --- | --- |
| Page route count | `find src/app -name page.tsx` | **50** |
| Non-auth doc count | directory listing excluding `final-auth-system` | **39** (38 prior + this report) |
| Internal links | resolver over all non-auth docs (relative targets; inline code spans excluded) | recorded in the final chat report after re-run |
| Auth isolation | `git --no-pager diff --numstat -- docs/final-api/final-auth-system` | **empty** (phantom EOL-filter `M` flags only; untracked `persiandoc.docx` is the user's) |
| Source isolation | `git --no-pager diff --numstat -- src` | **empty** |
| Unused-fetcher claims | consumer grep (`getFeaturedPets`, `setContentState`, `shelterPerformance`, `payoutStatusCounts`, `getQAItems`) | confirmed exported-but-unused / facade-only |
| OpenAPI | deliberately not created (§8) | pass |

**Not run:** `npm run typecheck/lint/test/build` and browser rendering — no application source changed;
this is a documentation-only audit. No live endpoint was exercised (none exists).

---

## 12. Files changed by this audit

| File | Change |
| --- | --- |
| `API_FINAL_AUDIT_REPORT.md` | **New** — this report |
| `README.md` | added this report to the document map + final-audit banner |
| `API_OVERVIEW.md` | per-module counts aligned to inventory; removed duplicate `adminActivity`; unused-fetcher / no-caller notes; inert pet CTA row (BQ-13) |
| `COVERAGE_MATRIX.md` | landing/hub `getFeaturedPets→getPetCards`; inert pet CTA row; header-suggest note; counts (storefront rows 34, deliverables 3); NOT-APPLICABLE tally |
| `BACKEND_OPEN_QUESTIONS.md` | **BQ-13 added**; BQ-03 attribution corrected; BQ-12 export path canonicalized; Part A severity count 13 |
| `API_AUDIT_REPORT.md` | superseding banner (historical body preserved) |
| `endpoints/products.md` | related return type `ProductCardData[]` + demo ignores anchor; `unsupported→422` |
| `endpoints/pets.md` | `getFeaturedPets` unused; related-pets client-side; inert purchase/contact note |
| `endpoints/blog.md` | public source = static mocks (CMS not public); duplicate-slug cite OQ-SLUG-1 |
| `endpoints/moderation.md` | `unsupported→422`; restore errors +422; `setContentState` no UI caller |
| `endpoints/analytics.md` | `shelterPerformance` unused (line 454); status-count consumers corrected |
| `endpoints/engagement.md` | `getQAItems` unused facade; direct mock import noted |
| `endpoints/categories.md` | pet species zero-count seeding |
| `workflows/moderation.md` | `unsupported→422`; restore response map; `setContentState` no UI caller |
| `workflows/catalog-query.md` | header autocomplete note |

**Untouched:** `docs/final-api/final-auth-system/**` (including the user's `persiandoc.docx`) and all
application source under `src/`. No git commit/push/reset was performed.

---

## 13. Handoff assessment

The package is a **faithful, complete, internally consistent extraction** of the frontend's backend
requirements: every operation is documented or explicitly unresolved, every shared model has one
canonical definition, divergences are logged as decisions rather than concealed, and inert surfaces are
recorded without invented endpoints. It is **ready to drive backend decision-making**, but **not ready
to implement against** until the 10 critical OQs and BQ-07 are answered in the
[Resolution log](BACKEND_OPEN_QUESTIONS.md#resolution-log). The recommended sequence: resolve the
response-shape and ownership criticals first, then begin with the confirmed read surfaces and the
orders/moderation/activity mutations.