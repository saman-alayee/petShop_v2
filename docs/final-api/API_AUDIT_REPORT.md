# API Audit Report — Non-Auth Business Surface

**Audit date:** 2026-11-24 — **re-verified and completed 2026-11-26** against the working tree at
commit `ea04ab2` (post-NextAuth; every line citation, count, and link below re-checked then).
**Scope:** every business operation reachable from the 50 `page.tsx` routes, the storefront components,
the admin/provider panels, forms, fetchers, demo repository, and the non-auth documentation under
`docs/final-api/`.
**Out of scope:** the finalized authentication documentation in
[`final-auth-system/`](final-auth-system/) — not inspected, modified, or duplicated. Business docs state
only the signed-in-user requirement where the UI evidences it.

> **Result in one line:** the existing specification is a strong, source-traced extraction, but it is
> **not backend-ready**: 93 non-auth operations are inventoried, 0 are live, the 35 existing business
> decisions remain open, and this audit added **12 new decision questions** (1 critical) to the
> register.

> **Superseded in part (2026-11-28 re-audit).** See [API_FINAL_AUDIT_REPORT.md](API_FINAL_AUDIT_REPORT.md)
> for corrections that post-date this record: `getFeaturedPets` is **exported but unused** (the
> landing/hub carousels use `getPetCards` — the §5.1 rows for `/` and `/Pets` below overstate its role);
> `setContentState`, `shelterPerformance`, and `payoutStatusCounts` have **no live UI caller**; the
> canonical proposed CSV-export path is `GET /admin/analytics/export` ([analytics.md §3](endpoints/analytics.md)),
> not `/admin/reports/export` (§4.12); and **BQ-13** (inert pet purchase/contact CTAs) was added, bringing
> Part A to **13** questions. The body below is preserved as the 2026-11-26 record.

---

## 1. Executive summary

| Dimension | Count | Evidence |
| --- | --- | --- |
| UI routes inspected (`page.tsx`) | **50** | `src/app/**/page.tsx` |
| Storefront routes | 22 + `[...rest]` | §5.1 |
| Admin panel routes (page files) | 17 | §5.2 |
| Provider panel routes (page files) | 10 | §5.3 |
| Non-auth endpoint modules documented | **14** | `docs/final-api/endpoints/` |
| Proposed non-auth operations | **93** | §4 (combined verb rows expanded) |
| Demo-only operations | 1 | §4.15 |
| Live non-auth endpoints | **0** | `src/lib/api/client.ts` throws `NOT_CONFIGURED` |
| Existing open questions (business) | **35** (10 critical / 14 major / 11 minor) | [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) |
| New decision questions from this audit | **12** (1 critical / 7 major / 4 minor) | [BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md) |
| Documentation files (non-auth) | **38** | 12 top-level + 15 endpoint files (14 business + 1 auth pointer) + 5 schemas + 6 workflows |
| Contracts corrected in this audit | 16 findings across 17 files | §7 |
| Non-auth OpenAPI spec | **Not created** | §11 |

**Readiness:** the storefront **read** contracts are largely Confirmed at the shape level; the write
contracts, ownership model, analytics read models, media, and shopping sync are not. No module is
"implementable as documented" without at least one decision.

---

## 2. Scope, sources, and method

### 2.1 Sources of truth (in order)

1. **Runtime UI code** — what is rendered, submitted, filtered, and displayed.
2. **Fetchers and demo mutations** — `src/lib/api/*`, `src/features/dashboard/data/demo-repository.ts`,
   `src/lib/report/*`, `src/features/shopping/*`.
3. **Schemas** — form schemas and wire DTOs in `src/lib/api/schemas.ts`.
4. **Existing docs** — verified against 1–3; corrected when they disagreed.

### 2.2 Inspected areas

- Routes/layouts: `src/app/[locale]/**` (storefront, admin, provider, account), `sitemap.ts`.
- Storefront views: landing previews/newsletter, products/pets/shelters/blog hubs, all detail pages,
  catalog list shell, cart/favorites/adoption.
- Panels: dashboard shell, admin home/orders/sellers/finance/listings/reports/moderation/blog/activity,
  provider home/orders/analytics/wallet/listings.
- Data layer: `lib/api/products|pets|shelters|blog|catalogs|schemas|client|errors`,
  `lib/report/*`, `lib/qa`, `lib/catalog|blog` URL state.
- Domain: `features/dashboard/types.ts`, `domain/{seed,selectors,finance,money,ownership,time}.ts`,
  `data/demo-repository.ts`.
- Forms: `listing-form.tsx`, `admin-article-editor.tsx`, auth-independent report form, catalog filters.
- Docs: all 36 pre-existing non-auth files, plus the auth **directory name only**.

### 2.3 Not inspected

- Anything inside `final-auth-system/` (by instruction).
- Real devices, Safari/Firefox, production hosting.
- `docs/backend-api/openapi.yaml` (orphaned; generator missing — see AGENTS.md §22).

### 2.4 Verification commands run

- Route count: `Get-ChildItem src/app -Recurse -Filter page.tsx` → **50**.
- Handler/action count: 1 route handler and 1 `"use server"` file, **both auth-only**
  (`src/app/api/auth/[...nextauth]/route.ts`, `src/lib/auth/actions.ts`).
- Doc count and link resolution: §10.
- Auth isolation: `git --no-pager diff --numstat -- docs/final-api/final-auth-system` → **empty**
  (no content change; plain `git status` shows phantom EOL-filter `M` flags on this machine — the
  numstat diff is the reliable check).

---

## 3. Module coverage matrix

| # | Module | Doc | Ops | UI surfaces | Data source today | Confidence | Readiness |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Products | [products.md](endpoints/products.md) | 12 | `/Products*`, `/Products/[id]`, landing preview | 1 detail mock + 50 cards | Detail **C**; CRUD **I** | Not ready — CQ-01, BQ-02/06/07/09 |
| 2 | Pets | [pets.md](endpoints/pets.md) | 12 | `/Pets*`, `/Pets/[id]`, shelter pet detail | 3 detail mocks | Detail **C**; CRUD **I** | Not ready — CQ-02/06/10, BQ-06/07/09 |
| 3 | Shelters | [shelters.md](endpoints/shelters.md) | 11 | `/Shelters*`, `/Shelters/[id]` | 1 detail mock | Detail **C**; CRUD **I** | Not ready — CQ-03, BQ-06/07/08 |
| 4 | Categories | [categories.md](endpoints/categories.md) | 4 | catalog filter panels, blog filter, landing tiles | derived facets | **C** shape / **I** path | Conditionally ready — OQ-FACET-1, BQ-05 |
| 5 | Blog | [blog.md](endpoints/blog.md) | 8 | `/Blog*`, `/Blog/[id]`, admin CMS | 1 detail + preview list | Public **C**; CMS **C** shape | Not ready — CQ-04/05, OQ-BLOG-STATUS/TAGS |
| 6 | Engagement | [engagement.md](endpoints/engagement.md) | 6 | comments/QA/report on details | mock comments/QA; shared report store | Reads **C**; writes **U** | Not ready — OQ-COMMENT-1/QA-1 |
| 7 | Shopping | [shopping.md](endpoints/shopping.md) | 10 | `/Cart`, `/Favorites`, `/Adoption` | zustand + localStorage | **LOCAL-ONLY** | Not ready — OQ-SHOP-1, auth out of scope |
| 8 | Orders | [orders.md](endpoints/orders.md) | 6 | `/admin/orders*`, `/dashboard/orders*` | demo repository | **C** shape/transitions | Conditionally ready — OQ-ID-1/IDEMP-1/DATE-1 |
| 9 | Finance | [finance.md](endpoints/finance.md) | 7 | `/dashboard/wallet*`, `/admin/finance` | derived + demo payouts | Wallet **C**, ledger **U** | Not ready — CQ-07/08, OQ-MONEY-2 |
| 10 | Providers | [providers.md](endpoints/providers.md) | 3 | `/admin/sellers*`, `/admin/users`, shell switcher | derived from listings | **C** shape / **I** path | Conditionally ready — BQ-07/08/10 |
| 11 | Moderation | [moderation.md](endpoints/moderation.md) | 7 | `/admin/reports`, `/admin/moderation` | shared report store | **C** mutations | Conditionally ready — BQ-01/11/12, OQ-REPORT-1 |
| 12 | Analytics | [analytics.md](endpoints/analytics.md) | 3 | admin + provider dashboards | client-derived selectors | **U** (OQ-ANALYTICS) | Not ready — CQ-09 |
| 13 | Activity | [activity.md](endpoints/activity.md) | 2 | `/admin/activity`, panel homes | derived + audit log | **C** shape | Conditionally ready — OQ-AUDIT-ACTOR/DATE-1, BQ-01 |
| 14 | Media | [media.md](endpoints/media.md) | 2 | listing/article image picker | blob previews only | **U** (OQ-UPLOAD-1) | Not ready — BQ-06 |

Cross-cutting: [AUTHORIZATION.md](AUTHORIZATION.md) (roles/ownership), [COMMON_CONVENTIONS.md](COMMON_CONVENTIONS.md)
(ids, money, dates, pagination), [ERROR_HANDLING.md](ERROR_HANDLING.md) (status mapping).

---

## 4. Endpoint inventory (93 non-auth operations)

Legend: **C** = Confirmed (UI/fetcher/mutation pins the shape), **I** = Inferred (path/envelope),
**U** = Unconfirmed (backend decision), **L** = Local-only today. Auth column states the business role;
the authentication mechanism is out of scope.

### 4.1 Products — 12

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/products` | listProducts (query/filter/sort/page) | public | C |
| GET | `/products/{id}` | getProduct (id or slug) | public | C |
| GET | `/products/{id}/related` | getRelatedProducts (limit 8) | public | C shape / rule open (BQ-02) |
| GET | `/me/products` | meListProducts | seller | I |
| POST | `/me/products` | meCreateProduct | seller | I |
| GET | `/me/products/{id}` | meGetProduct | seller (own) | I |
| PUT | `/me/products/{id}` | meUpdateProduct | seller (own) | I |
| DELETE | `/me/products/{id}` | meDeleteProduct | seller (own) | I |
| GET | `/admin/products` | adminListProducts | admin | I |
| POST | `/admin/products` | adminCreateProduct | admin | I |
| PUT | `/admin/products/{id}` | adminUpdateProduct | admin | I |
| DELETE | `/admin/products/{id}` | adminDeleteProduct | admin | I |

### 4.2 Pets — 12

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/pets` (TODO `/pets/list`) | listPets | public | C |
| GET | `/pets/{id}` | getPetDetails (pet id / sale slug / adoption slug) | public | C |
| GET | `/pets?featured=true&limit=` | getFeaturedPets | public | C shape / rule open (BQ-03) |
| GET | `/me/pets` | meListPets | pet_lister / shelter_operator | I |
| POST | `/me/pets` | meCreatePet | kind-gated | I |
| GET | `/me/pets/{id}` | meGetPet | owner | I |
| PUT | `/me/pets/{id}` | meUpdatePet | owner | I |
| DELETE | `/me/pets/{id}` | meDeletePet | owner | I |
| GET | `/admin/pets` | adminListPets | admin | I |
| POST | `/admin/pets` | adminCreatePet | admin | I |
| PUT | `/admin/pets/{id}` | adminUpdatePet | admin | I |
| DELETE | `/admin/pets/{id}` | adminDeletePet | admin | I |

### 4.3 Shelters — 11

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/shelters` | listShelters | public | C |
| GET | `/shelters/{id}` | getShelter (id or slug) | public | C |
| GET | `/shelters/{id}/pets` | listShelterPets (TODO `/shelters/pets`) | public | C |
| GET | `/me/shelters` | meListShelters | shelter_operator | I |
| GET | `/me/shelters/{id}` | meGetShelter | operator (own) | I |
| PUT | `/me/shelters/{id}` | meUpdateShelter | operator (own) | I |
| DELETE | `/me/shelters/{id}` | meDeleteShelter | operator (own) | I |
| GET | `/admin/shelters` | adminListShelters | admin | I |
| POST | `/admin/shelters` | adminCreateShelter | admin | I |
| PUT | `/admin/shelters/{id}` | adminUpdateShelter | admin | I |
| DELETE | `/admin/shelters/{id}` | adminDeleteShelter | admin | I |

Provider panel has **no shelter create** (Confirmed).

### 4.4 Categories — 4

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/catalog/categories` | listCategories (product species + counts) | public | C shape / I path |
| GET | `/catalog/species` | listPetSpecies | public | C shape / I path |
| GET | `/catalog/cities` | listShelterCities | public | C shape / I path |
| GET | `/blog/categories` | listBlogCategories | public | C shape / I path |

### 4.5 Blog — 8

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/blog/posts` | listBlogPosts (published; page 9) | public | C |
| GET | `/blog/posts/{id}` | getBlogPost (id or slug) | public | C |
| GET | `/admin/articles` | adminListArticles (all statuses) | admin | I |
| POST | `/admin/articles` | adminCreateArticle | admin | C |
| GET | `/admin/articles/{id}` | adminGetArticle | admin | I |
| PUT | `/admin/articles/{id}` | adminUpdateArticle (save/publish/unpublish/archive) | admin | C |
| DELETE | `/admin/articles/{id}` | adminDeleteArticle | admin | C |
| GET | `/admin/articles/{id}/preview` | adminPreviewArticle | admin | I |

### 4.6 Engagement — 6

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/content/{type}/{id}/comments` | listComments | public | C shape (direct mock import) |
| POST | `/content/{type}/{id}/comments` | createComment | signed-in | U (form inert) |
| GET | `/content/{type}/{id}/questions` | listQuestions | public | C shape (returns all) |
| POST | `/content/{type}/{id}/questions` | createQuestion | signed-in | U (form inert) |
| POST | `/content/{type}/{id}/questions/{qid}/answers` | createAnswer | signed-in | U (form inert) |
| POST | `/reports` | submitReport | public | C |

### 4.7 Shopping — 10

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/me/favorites` | listFavorites | signed-in | L / I |
| PUT | `/me/favorites/{type}/{entityId}` | addFavorite | signed-in | L / I |
| DELETE | `/me/favorites/{type}/{entityId}` | removeFavorite | signed-in | L / I |
| GET | `/me/cart` | getCart | signed-in | L / I |
| PUT | `/me/cart` | replaceCart / addLine | signed-in | L / I |
| DELETE | `/me/cart/{lineId}` | removeCartLine | signed-in | L / I |
| DELETE | `/me/cart` | clearCart | signed-in | L / I |
| GET | `/me/adoption-list` | listAdoption | signed-in | L / I |
| PUT | `/me/adoption-list/{petId}` | saveAdoption | signed-in | L / I |
| DELETE | `/me/adoption-list/{petId}` | removeAdoption | signed-in | L / I |

### 4.8 Orders — 6

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/me/orders` | meListOrders | seller | C |
| GET | `/me/orders/{id}` | meGetOrder | seller (own) | C |
| PATCH | `/me/orders/{id}/status` | meTransitionOrder (pending→confirmed→shipped) | seller (own) | C |
| GET | `/admin/orders` | adminListOrders | admin | C |
| GET | `/admin/orders/{id}` | adminGetOrder | admin | C |
| PATCH | `/admin/orders/{id}/status` | adminTransitionOrder (any valid) | admin | C |

No storefront checkout/order placement exists (out of scope).

### 4.9 Finance — 7

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/me/wallet` | getWallet | seller | C shape / CQ-07 |
| GET | `/me/wallet/transactions` | listLedger | seller | U (CQ-08) |
| GET | `/me/payouts` | meListPayouts | seller | C |
| POST | `/me/payouts` | requestPayout | seller (own) | C |
| GET | `/admin/payouts` | adminListPayouts | admin | C |
| PATCH | `/admin/payouts/{id}` | decidePayout (approve/reject/pay) | admin | C |
| GET | `/admin/sellers/{id}/wallet` | adminGetSellerWallet | admin | I |

### 4.10 Providers — 3

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/admin/providers` | adminListProviders | admin | C shape / BQ-10 |
| GET | `/admin/sellers` | adminListSellers | admin | C |
| GET | `/admin/sellers/{id}` | adminGetSeller | admin | C |

No provider/seller CRUD UI exists; do not invent write endpoints.

### 4.11 Moderation — 7

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/admin/reports` | adminListReports (filters) | admin | C |
| GET | `/admin/reports/{id}` | adminGetReport | admin | I (unconsumed — BQ-01) |
| PUT | `/admin/reports/{id}/assignment` | assignReport | admin | C |
| PUT | `/admin/reports/{id}/decision` | resolveReport | admin | C |
| POST | `/admin/reports/{id}/restore` | restoreContent | admin | C |
| PUT | `/admin/content/{type}/{id}/state` | setContentState | admin | C |
| GET | `/admin/moderation` | moderationQueue (KPIs + filters) | admin | C |

### 4.12 Analytics — 3

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/admin/analytics` | adminAnalytics (KPIs/trends/performance) | admin | U (CQ-09) |
| GET | `/me/analytics` | providerAnalytics (seller vs listing) | provider | U (CQ-09) |
| GET | `/admin/reports/export` | exportReportsCsv | admin | I / client-side today (BQ-12) |

`/admin/activity` is **not** counted twice; it belongs to Activity (§4.13).

### 4.13 Activity — 2

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/admin/activity` (and `/me/activity`) | activityFeed | admin / provider | C shape |
| GET | `/admin/audit` | auditTrail | admin | C shape |

### 4.14 Media — 2

| Method | Path (proposed) | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| POST | `/media/uploads` | createUpload (presigned) | signed-in | U (OQ-UPLOAD-1) |
| GET | `/media/uploads/{id}` | getUpload (poll) | signed-in | U |

### 4.15 Demo-only — 1 (no production equivalent)

| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| POST | `/admin/demo/reset` | clearDemoOverrides | admin | C (demo only) |

### 4.16 Inert UI with no operation today

| UI | Location | State | Register |
| --- | --- | --- | --- |
| Newsletter subscribe | `/` → `Newsletter` | email input + button **disabled**, honest unavailable status | BQ-04 |
| Comment / question / answer forms | detail pages | submit disabled, `role="status"` notice | OQ-COMMENT-1 / OQ-QA-1 |

---

## 5. UI-to-API coverage (all 50 page routes)

### 5.1 Storefront — 22 routes + `[...rest]`

| Route (prefix omitted) | Required operations | Status |
| --- | --- | --- |
| `/` | listProducts (preview), getFeaturedPets, listShelters, listBlogPosts, category facets | DOCUMENTED; newsletter inert (BQ-04) |
| `/Products` | listProducts, category facets | DOCUMENTED |
| `/Products/ProductsList` | listProducts + facets (URL-synced) | DOCUMENTED (OQ-PAGE/FILTER/SORT) |
| `/Products/ProductsList/[slug]` | listProducts (species-pinned) | DOCUMENTED |
| `/Products/[id]` | getProduct, getRelatedProducts, comments/QA, report, favorite, cart | DOCUMENTED; related rule open (BQ-02) |
| `/Pets` | listPets, getFeaturedPets, pet species facets | DOCUMENTED; featured rule open (BQ-03) |
| `/Pets/PetsList` | listPets + facets | DOCUMENTED (OQ-PATH-1) |
| `/Pets/PetsList/[slug]` | listPets (species-pinned) | DOCUMENTED |
| `/Pets/[id]` | getPetDetails, favorite, adoption save, report, comments/QA | DOCUMENTED (CQ-02/06/10) |
| `/Shelters` | listShelters, shelter cities | DOCUMENTED |
| `/Shelters/SheltersList` | listShelters + facets | DOCUMENTED |
| `/Shelters/SheltersList/[slug]` | listShelters (city-pinned) | DOCUMENTED |
| `/Shelters/[id]` | getShelter, listShelterPets, favorite, report | DOCUMENTED; ownership open (BQ-07) |
| `/Shelters/ShelterPetsList` | listShelterPets + facets | DOCUMENTED |
| `/Shelters/ShelterPetsList/[slug]` | listShelterPets (species-pinned) | DOCUMENTED |
| `/Shelters/PetDetail/[id]` | getPetDetails (known mock-404 for 6 carousel ids) | DOCUMENTED |
| `/Blog` | listBlogPosts (page 9), blog categories | DOCUMENTED |
| `/Blog/[id]` | getBlogPost, related posts, comments/QA, report, favorite | DOCUMENTED (CQ-04/05) |
| `/Cart` | local cart (10 proposed `/me/cart` ops) | LOCAL-ONLY (OQ-SHOP-1) |
| `/Favorites` | local favorites | LOCAL-ONLY |
| `/Adoption` | local saved-adoption list (not an application) | LOCAL-ONLY |
| `/account/[flow]` | authentication flows | **OUT OF SCOPE** — [`final-auth-system/`](final-auth-system/) |
| `/[...rest]` | none (`notFound()`) | NOT-APPLICABLE |

### 5.2 Admin panel — 17 page files

| Route pattern | Required operations | Status |
| --- | --- | --- |
| `/admin` | adminAnalytics (8 KPIs, trends, recent orders), activityFeed, clearDemoOverrides | UNCONFIRMED analytics (CQ-09); rest documented |
| `/admin/orders` | adminListOrders (search/status/sort/page) | DOCUMENTED |
| `/admin/orders/[id]` | adminGetOrder, auditTrail, adminTransitionOrder | DOCUMENTED |
| `/admin/sellers` | adminListSellers | DOCUMENTED |
| `/admin/sellers/[id]` | adminGetSeller, adminGetSellerWallet, audit/activity | DOCUMENTED |
| `/admin/finance` | adminListPayouts, decidePayout, seller wallets, KPIs | DOCUMENTED (CQ-07) |
| `/admin/[section]` | list products/pets/shelters; `/admin/users` → adminListProviders | DOCUMENTED (BQ-10) |
| `/admin/[section]/new` | adminCreateProduct/Pet/Shelter + media | DOCUMENTED; gallery/upload open (BQ-06, OQ-UPLOAD-1) |
| `/admin/[section]/[id]` | adminGet* (record preview) | DOCUMENTED |
| `/admin/[section]/[id]/edit` | adminUpdate* | DOCUMENTED |
| `/admin/reports` | adminListReports + client CSV | DOCUMENTED; export scope open (BQ-12) |
| `/admin/moderation` | moderationQueue, assign, decide, restore, audit | DOCUMENTED; `?report=` open (BQ-01) |
| `/admin/blog` | adminListArticles, archive/delete | DOCUMENTED |
| `/admin/blog/new` | adminCreateArticle | DOCUMENTED |
| `/admin/blog/[id]` | adminGet/Update/DeleteArticle (save/draft/publish/unpublish/archive) | DOCUMENTED |
| `/admin/blog/[id]/preview` | adminPreviewArticle (client preview today) | DOCUMENTED |
| `/admin/activity` | activityFeed, auditTrail | DOCUMENTED |

Concrete paths: the four `[section]` patterns cover `products|pets|shelters|users` (list) and
`products|pets|shelters` (new/detail/edit).

### 5.3 Provider panel — 10 page files

| Route pattern | Required operations | Status |
| --- | --- | --- |
| `/dashboard` | providerAnalytics (SellerHome vs ListingHome) | UNCONFIRMED (CQ-09) |
| `/dashboard/analytics` | providerAnalytics | UNCONFIRMED (CQ-09) |
| `/dashboard/orders` | meListOrders | DOCUMENTED |
| `/dashboard/orders/[id]` | meGetOrder, meTransitionOrder | DOCUMENTED |
| `/dashboard/wallet` | getWallet, requestPayout, meListPayouts, listLedger | DOCUMENTED; ledger open (CQ-08) |
| `/dashboard/wallet/transactions` | listLedger | UNCONFIRMED (CQ-08) |
| `/dashboard/[section]` | meList*/meDelete* (scoped) | DOCUMENTED (scoping = UX) |
| `/dashboard/[section]/new` | meCreateProduct/Pet (shelter create absent) | DOCUMENTED (BQ-07) |
| `/dashboard/[section]/[id]` | meGet* | DOCUMENTED |
| `/dashboard/[section]/[id]/edit` | meUpdate* (kind switch blocked) | DOCUMENTED |

### 5.4 Cross-cutting

| Feature | Operation | Status |
| --- | --- | --- |
| Header search (`?q=`) | listProducts query | DOCUMENTED |
| Favorite buttons | add/removeFavorite | LOCAL-ONLY |
| Report modal | submitReport | DOCUMENTED |
| Comment/QA display | listComments/listQuestions | DOCUMENTED (direct mock imports — layering debt) |
| Comment/QA writes | create* | UNCONFIRMED — inert |
| Listing/article image picker | createUpload/getUpload | UNCONFIRMED |
| Catalog filter/sort/pagination | list* + facets | DOCUMENTED (client-side) |
| Theme / language / nav / motion / SEO | none | NOT-APPLICABLE |
| Panel access gate | `authorize()` policy | DOCUMENTED; authentication mechanism out of scope |
| Landing category tiles | counts only; copy/image static | NOT-APPLICABLE today — BQ-05 |

**Coverage statement:** every one of the 50 page files maps to a documented operation, a local-only
flow, an explicit unresolved item, an out-of-scope auth route, or a not-applicable surface. The only
user-facing control with **no inventory entry** before this audit was the newsletter form; it is now
recorded (BQ-04).

---

## 6. Data-model coverage

| Entity / concept | Domain source | Wire DTO | Canonical doc | Divergence | Status |
| --- | --- | --- | --- | --- | --- |
| Product | `types/product.ts` (`PetFoodProduct`) | `productSchema` (flat) | [entities.md §1](schemas/entities.md) | rich vs flat | CQ-01 |
| Pet | `types/pet.ts` (`PetDetails`, sale/adoption) | `petSchema` (flat) | [entities.md §2](schemas/entities.md) | rich vs flat; status enum | CQ-02/06 |
| Shelter | `types/shelter.ts` (`ShelterDetail`) | `shelterSchema` (flat) | [entities.md §3](schemas/entities.md) | rich vs flat; status/verification | CQ-03 |
| Blog | storefront `BlogPost`, admin `DemoArticle` | `articleSchema` (flat, plain body) | [entities.md §4](schemas/entities.md) | three representations | CQ-04/05 |
| Order | `dashboard/types.ts` (`DemoOrder`) | `orderSchema` | [entities.md §5](schemas/entities.md) | missing transition timestamps | OQ-DATE-1 |
| Payout | `DemoPayout` | `payoutSchema` | [entities.md §6](schemas/entities.md) | missing decision/pay timestamps | CQ-08 |
| Report / moderation | `DemoReport`, `ContentModerationState`, `DemoAuditEntry` | `reportSchema`, `auditSchema` | [entities.md §7](schemas/entities.md) | nested vs flat; note min; actor id | OQ-REPORT-1 / AUDIT-ACTOR |
| Comments / Q&A | `CommentsType`, `QAItem`, `Answers` | `commentSchema`, `questionSchema` | [entities.md §8](schemas/entities.md) | rich vs minimal; single answer | OQ-COMMENT-1 / QA-1 |
| Wallet / ledger | `WalletSummary`, `LedgerEntry` | `walletSchema`; no ledger DTO | [entities.md §9](schemas/entities.md) | names/negativity; no ledger | CQ-07/08 |
| Providers / sellers | `DemoSeller`, `DemoProviderRecord` | none specific | [entities.md §10](schemas/entities.md) | workspace id vs provider id | BQ-07/08 |
| Analytics widgets | `domain/selectors.ts` read models | generic `analyticsSchema` | [analytics.md](endpoints/analytics.md) | envelope ≠ widgets | CQ-09 |
| Shopping | `ShopItem`, `CartLine`, `FavoriteItem`, `AdoptionItem`, `CardSnapshot` | id-only DTOs | [entities.md §12](schemas/entities.md) | snapshot vs ids; composite keys | OQ-SHOP-1 |

Cross-cutting model rules — ids, slugs, money (Toman/Rial), dates (ISO vs Jalali), pagination, sorting,
filter serialization, enums — are documented once in
[COMMON_CONVENTIONS.md](COMMON_CONVENTIONS.md), [schemas/enums.md](schemas/enums.md), and
[TYPE_INDEX.md](TYPE_INDEX.md), and are not re-declared per endpoint.

---

## 7. Corrections applied in this audit

| # | File | Finding | Correction |
| --- | --- | --- | --- |
| 1 | `README.md` | Claimed zero route handlers and zero server actions repository-wide; linked deleted auth docs | Scoped the claim to the business surface; removed auth rows; pointed auth to `final-auth-system/`; added the two audit docs |
| 2 | `API_OVERVIEW.md` | Auth module row; ≈100 operations; per-module counts off | Removed auth; exact 93 ops + 1 demo; corrected counts; scoped handler claim; added inert-UI section |
| 3 | `COVERAGE_MATRIX.md` | Auth rows/links; stale counts (15 endpoint docs, 36 OQs, 11 critical); missing newsletter/tile coverage | Replaced auth rows with out-of-scope notes; added newsletter and category-tile rows; updated §6; marked §7 historical |
| 4 | `OPEN_QUESTIONS.md` | OQ-AUTH-1 documented the auth mechanism | Retired it into an out-of-scope note with a stable anchor; counts now 35 |
| 5 | `endpoints/moderation.md` | Claimed `/admin/moderation?report={id}` was a Confirmed URL parameter | Corrected: the href is generated but **not consumed**; added BQ-01 |
| 6 | `endpoints/activity.md` | Presented the moderation href as functional | Noted the dead consumer; order hrefs still resolve |
| 7 | `workflows/shopping-local.md` | Broken `AUTHENTICATION.md` link; OQ-AUTH-1 dependency | Replaced with auth-scope pointer; reframed the merge question |
| 8 | `endpoints/shopping.md` | OQ-AUTH-1 references | Replaced with auth-scope pointer |
| 9 | `endpoints/providers.md` | OQ-AUTH-1 reference | Replaced with auth-scope pointer + BQ-08 ownership/workspace link |
| 10 | `API_OVERVIEW.md` / this report | Module counts (products 11 vs 12, pets 11 vs 12, blog 9 vs 8, engagement 7 vs 6, shopping 9 vs 10, analytics 4 vs 3) | Corrected to the exact per-operation inventory |
| 11 | `schemas/requests.md`, `schemas/responses.md` | Auth input/session-response sections had been removed (pre-existing working-tree edits), leaving numbering gaps | Renumbered the media/query and upload/provenance sections; cross-references updated (`endpoints/media.md`) |
| 12 | `AUTHENTICATION.md`, `endpoints/auth.md` | Described authentication as "not implemented" — stale after the NextAuth implementation | Replaced with **pointer stubs** to `final-auth-system/` (no auth content duplicated per mandate) |
| 13 | `workflows/moderation.md` §1 | Report request listed `targetTitle?/contentSnapshot?/parentEntityId?/reporterName?` as request fields | Corrected to the verified `ReportPayload {target:{id,type,title?}, reason, details?}` (`src/lib/report/types.ts:35-50`); `reporterName` noted as demo enrichment (`lib/report/api.ts:25` hardcodes "Guest visitor") |
| 14 | `TYPE_INDEX.md` | Auth schema rows described the pre-NextAuth state | Repointed to `final-auth-system/`; noted `sessionSchema`'s optional `permissions` array |
| 15 | `schemas/shared.md` | `Acknowledgement` described as "used by proposed auth flows" | Scoped the auth mention to the out-of-scope pointer |
| 16 | `endpoints/moderation.md`, `endpoints/activity.md` | Activity-feed report hrefs presented as functional deep links | Both now cite the dead-consumer evidence and **BQ-01** |

No application source code, business logic, route, schema, or translation was modified.

---

## 8. Missing, incorrect, and unresolved

### 8.1 Missing from the previous specification (now documented as questions)

1. **Newsletter subscription** — inert form with no operation (BQ-04).
2. **Landing category tile content** — hardcoded copy/images outside the category contract (BQ-05).
3. **Provider workspace list** — the shell needs a workspace read to render the switcher (BQ-08).
4. **Moderator directory** — assignment implies a selectable id but the UI offers none (BQ-11).
5. **Listing counters** — seeded values with no ingest/increment contract (BQ-09).
6. **Report CSV export location** — client Blob today; server export undecided (BQ-12).
7. **Related-content rule** — endpoint exists, selection algorithm does not (BQ-02).
8. **Featured-pet rule** — `featured=true` has no backing field (BQ-03).
9. **Gallery write contract** — forms edit one image; domain carries galleries (BQ-06).
10. **Ownership assignment** — `"platform"` literal and shelter↔operator identity are demo-only (BQ-07).

### 8.2 Incorrect claims corrected

- Repository-wide "0 route handlers / 0 server actions" (auth exceptions exist).
- `/admin/moderation?report={id}` as a working, Confirmed deep link.
- Stale document/operation/question counts and the 15th "Auth" endpoint module.
- Inflated "≈100 operations" (now 93 non-auth + 1 demo).

### 8.3 Unresolved (not fixable from the frontend)

The 35 business OQs in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) and the 12 decision entries in
[BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md). Highest-impact groups:

- **Response shape:** product, pet, shelter, blog (CQ-01…CQ-05).
- **Money/status:** pet status, wallet, ledger, Rial/Toman (CQ-06…CQ-08, CQ-10).
- **Analytics:** typed read models and range semantics (CQ-09).
- **Ownership/provisioning:** owner on create, shelter↔operator, workspace discovery (BQ-07/BQ-08).
- **Media:** gallery vs single image, upload flow (BQ-06, OQ-UPLOAD-1).
- **Shopping:** local-only sync strategy (OQ-SHOP-1; auth decision out of scope).

### 8.4 Not required (verified)

- Theme, language switching, navigation, motion, SEO metadata/JSON-LD, 404 routing, mobile filter sheet.
- Checkout, payment, order placement, adoption-application processing (explicitly out of scope).
- Provider/seller CRUD (no UI).
- Comment/QA writes today (inert) — but they are inventoried as Unconfirmed, not "not required".

---

## 9. Readiness assessment

| Module | Readable from docs? | Writable from docs? | Verdict |
| --- | --- | --- | --- |
| Products | Shape confirmed, rich-aggregate decision open | Not ready (ownership, gallery, counters) | **Not ready** |
| Pets | Shape confirmed, enum/money open | Not ready | **Not ready** |
| Shelters | Shape confirmed, sub-group derivation open | Not ready (no create in provider panel; ownership) | **Not ready** |
| Categories | Facet shapes confirmed; management model open | No writes needed today | **Conditionally ready** |
| Blog | Public read confirmed; CMS shape confirmed | Body representation open | **Not ready** |
| Engagement | Reads confirmed (mock-imported) | Writes inert/unconfirmed | **Not ready** |
| Shopping | Local model fully confirmed | Server sync undecided | **Not ready** |
| Orders | Shapes/transitions confirmed | Concurrency/timestamps open | **Conditionally ready** |
| Finance | Wallet shape open; ledger missing | Payout flow confirmed | **Not ready** |
| Providers | Reads confirmed | No writes; ownership/workspace open | **Conditionally ready** |
| Moderation | Queue/decisions confirmed | Deep link/assignment/export open | **Conditionally ready** |
| Analytics | Generic envelope insufficient | Read-only | **Not ready** |
| Activity | Shape confirmed | Read-only | **Conditionally ready** |
| Media | No server flow | Upload contract open | **Not ready** |

**Overall:** **not backend-ready**. A backend could start with Orders, Moderation, Activity, and the
public catalog **reads** while the critical decisions are resolved, but it cannot implement product/pet/
shelter detail responses, analytics, finance, media, or shopping sync without guessing.

---

## 10. Verification performed

| Check | Method | Result |
| --- | --- | --- |
| Page route count | `Get-ChildItem src/app -Recurse -Filter page.tsx` | **50** (22 storefront + 17 admin + 10 provider + `[...rest]`) |
| Non-auth doc count | directory listing excluding `final-auth-system` | **38** (12 top-level + 15 endpoint files + 5 schemas + 6 workflows) |
| Endpoint module count | `docs/final-api/endpoints/*.md` | **15** files — 14 business modules + 1 auth pointer stub |
| Auth doc isolation | `git --no-pager diff --numstat -- docs/final-api/final-auth-system` | **empty** — no content change (phantom `M` flags from EOL filters only; pre-existing untracked `persiandoc.docx` is the user's own file) |
| Source isolation | `git --no-pager diff --numstat -- src` | **no source changes** |
| Internal links | resolver over all 38 non-auth docs (relative `.md` targets only; inline code spans excluded) | **589 links, 0 broken** — §10.1 |
| Duplicate endpoints | inventory grouped by method+path; `/admin/activity` counted once | **no duplicates** |
| Invented contracts | every new statement traced to `file:line`; no endpoint added without evidence | **pass** |
| OpenAPI | deliberately not created | §11 |

### 10.1 Link check

Re-run **2026-11-26** after all corrections, over all **38** non-auth docs (`final-auth-system/`
excluded): **589 relative links, 0 broken**. The resolver checks every relative `.md` target
(including links that point into `final-auth-system/` — the pointer stubs resolve); inline code spans
are excluded from link detection (three `[](≤20)` occurrences inside type signatures in
[requests.md §12](schemas/requests.md) are not links). Historical verification (2026-11-12) in
[COVERAGE_MATRIX.md §7](COVERAGE_MATRIX.md) is preserved as provenance, not as a current claim.

### 10.2 Not run

- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` — **no application source changed**;
  this is a documentation-only audit. The repository baseline is recorded in `AGENTS.md` §18.
- Browser rendering at 320/375/768/1440 — no UI changed.
- No backend or live endpoint was exercised (none exists).

---

## 11. OpenAPI decision

**No non-auth OpenAPI specification was created.**

Reasons:
1. **10 existing critical OQs + 1 new critical ownership decision** change request/response shapes, not
   just descriptions. Encoding them now would publish guesses as schema.
2. **Paths are Inferred** from fetcher TODOs and demo mutations; several are explicitly inconsistent
   (`/pets/list`, `/shelters/pets`).
3. **No server exists** to validate the schema against; no example payloads can be captured.
4. **Auth is out of scope.** Any specification for the authenticated surface belongs to the finalized
   auth documentation set, not to this business-API package.

The endpoint inventory in §4 is the authoritative machine-readable input for a future spec once the
critical decisions are logged in [BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md).

---

## 12. Files changed by this audit

| File | Change |
| --- | --- |
| `README.md` | Scope corrected; auth links removed; audit docs added; out-of-scope note |
| `API_OVERVIEW.md` | Handler claim scoped; auth module removed; exact counts; inert-UI section |
| `COVERAGE_MATRIX.md` | Auth rows replaced; newsletter/tile rows; counts; historical banner |
| `OPEN_QUESTIONS.md` | OQ-AUTH-1 retired; cross-references updated |
| `BACKEND_OPEN_QUESTIONS.md` | **New** — decision-ready register: 12 new questions (Part A) + 10 consolidated critical decisions (Part B) + 25 tracked non-critical OQs (Part C) + resolution log |
| `API_AUDIT_REPORT.md` | **This file** |
| `AUTHENTICATION.md` | Rewritten as a pointer stub to `final-auth-system/` |
| `endpoints/auth.md` | Rewritten as a pointer stub to `final-auth-system/` |
| `schemas/requests.md` | Section renumbering after the pre-existing auth-section removal |
| `schemas/responses.md` | Section renumbering after the pre-existing auth-section removal |
| `schemas/shared.md` | `Acknowledgement` auth mention scoped |
| `TYPE_INDEX.md` | Auth schema rows repointed; `sessionSchema` `permissions` noted |
| `endpoints/media.md` | Section cross-references updated |
| `endpoints/moderation.md` | `?report=` claim corrected (BQ-01) |
| `endpoints/activity.md` | Dead href consumer noted (BQ-01) |
| `endpoints/shopping.md` | Auth references repointed |
| `endpoints/providers.md` | Auth reference repointed; BQ-08 workspace-discovery note added |
| `workflows/shopping-local.md` | Broken auth link replaced; merge question reframed |
| `workflows/moderation.md` | Report request fields corrected to the verified `ReportPayload` |

Untouched: `docs/final-api/final-auth-system/**` and all application source under `src/`.
