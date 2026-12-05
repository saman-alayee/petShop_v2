# API Overview

Module inventory, the full proposed operation table, the no-network boundary, and the rendering/
data-flow model. This is the map; each operation's full contract lives in its module file under
[endpoints/](endpoints/). Conventions: [COMMON_CONVENTIONS.md](COMMON_CONVENTIONS.md). Schemas:
[schemas/](schemas/). Unresolved items: [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md).

> **No business backend exists.** Every path/method below is a **proposal derived from frontend
> evidence** (fetcher TODOs, `docs/backend-api/API_CONTRACT.md`, demo-repository mutations, rendered
> fields). `src/lib/api/client.ts` throws `NOT_CONFIGURED` before any fetch. The only backend-coupled
> code is authentication (one route handler + one server action — implemented NextAuth, specified in
> [final-auth-system/](final-auth-system/README.md), out of scope here). There are **0 business route
> handlers**, **0 business server actions**, no database, no network calls. Confidence is marked per
> operation group.

---

## 1. The no-network boundary (Confirmed)

```
mock data (src/data/*)
  → src/lib/api/* (async fetchers; null = not found; normalizeId)
  → app/[locale]/(main)/**/page.tsx (metadata + notFound + JSON-LD)
  → src/views/** (server) → client leaves (cards, catalog, purchase card)

dashboard: domain/seed.ts → data/demo-repository.ts (module singleton + useSyncExternalStore
  + localStorage) → data/use-demo-data.ts → domain/selectors.ts → components
```

- Storefront fetchers are **async**, return `null` for not-found, normalize ids, and carry
  `// TODO: fetch(...)` markers (16 across `lib/api/*` + `lib/report/api.ts`). Replacing the mock body
  with `createApiClient({ baseUrl })` + a zod schema is the documented integration path.
- Panel reads/writes are **browser-local** (`demo-repository.ts`), persisted to
  `pet-marketplace.dashboard-demo.v2`. No HTTP. The proposed `/me/*` and `/admin/*` operations map to
  these mutations.
- Reports: `lib/report/api.ts submitReport` → `lib/report/demo-store.ts` → the **same** demo
  repository (one shared queue; never a second store).

---

## 2. Module inventory

| Module | File | Feature area | Operation count |
| --- | --- | --- | --- |
| Products | [endpoints/products.md](endpoints/products.md) | public catalog/detail/related + seller/admin CRUD | 12 |
| Pets | [endpoints/pets.md](endpoints/pets.md) | public catalog/detail + provider/admin CRUD | 12 |
| Shelters | [endpoints/shelters.md](endpoints/shelters.md) | public catalog/detail/pets + operator/admin CRUD | 11 |
| Categories | [endpoints/categories.md](endpoints/categories.md) | species/city/category filter universes | 4 |
| Blog | [endpoints/blog.md](endpoints/blog.md) | published posts + admin article CMS | 8 |
| Engagement | [endpoints/engagement.md](endpoints/engagement.md) | comments, Q&A, report submission | 6 |
| Shopping | [endpoints/shopping.md](endpoints/shopping.md) | favorites, cart, saved-adoption (`/me`) | 10 |
| Orders | [endpoints/orders.md](endpoints/orders.md) | seller/admin list/detail + transitions | 6 |
| Finance | [endpoints/finance.md](endpoints/finance.md) | wallet, payouts, ledger | 7 |
| Providers | [endpoints/providers.md](endpoints/providers.md) | admin registry + workspaces | 3 |
| Moderation | [endpoints/moderation.md](endpoints/moderation.md) | report queue, assignment, decisions, content state, restore | 7 |
| Analytics | [endpoints/analytics.md](endpoints/analytics.md) | admin + provider dashboards | 3 |
| Activity | [endpoints/activity.md](endpoints/activity.md) | activity feed + audit trail | 2 |
| Media | [endpoints/media.md](endpoints/media.md) | image upload (proposed presigned) | 2 |

Total ≈ **93 proposed operations** across **14 business modules**, plus **1 demo-only** reset endpoint
(§3.15). Authentication is implemented (NextAuth) and specified separately in
[final-auth-system/](final-auth-system/README.md); it is deliberately not counted here. Cross-referenced
with the ~90 in `API_CONTRACT.md`; expanded where the UI evidence requires it (e.g. ledger,
per-widget analytics, restore). Counts are **per operation** and match the authoritative inventory in
[API_AUDIT_REPORT.md §4](API_AUDIT_REPORT.md); the §3 tables combine some verbs (e.g. `POST/PUT/DELETE`)
into single rows, so table row counts differ from operation counts. The activity feed is counted **once**
under Activity (§3.13), not Analytics.

---

## 3. Full proposed operation table

Confidence: **C** = Confirmed (fetcher TODO / demo mutation / rendered field pins it),
**I** = Inferred (strongly implied; backend may refine), **U** = Unconfirmed (backend decision).
Paths are proposals; `OQ-PATH-1` marks the catalog TODO inconsistencies.

### 3.1 Products
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/products` | listProducts (query/filter/sort/page) | public | C |
| GET | `/products/{id}` | getProduct (id or slug) | public | C |
| GET | `/products/{id}/related` | getRelatedProducts (limit=8) | public | C |
| GET | `/me/products` | meListProducts | seller | I |
| POST | `/me/products` | meCreateProduct | seller | I |
| GET | `/me/products/{id}` | meGetProduct | seller (own) | I |
| PUT | `/me/products/{id}` | meUpdateProduct | seller (own) | I |
| DELETE | `/me/products/{id}` | meDeleteProduct | seller (own) | I |
| GET | `/admin/products` | adminListProducts | admin | I |
| POST/PUT/DELETE | `/admin/products[/{id}]` | adminCreate/Update/DeleteProduct | admin | I |

### 3.2 Pets
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/pets` | listPets (TODO `/pets/list` — OQ-PATH-1) | public | C |
| GET | `/pets/{id}` | getPetDetails (pet.id / sale.slug / adoption.slug) | public | C |
| GET | `/pets?featured=true&limit=` | getFeaturedPets (limit=8; exported, **no UI consumer today**) | public | C |
| GET | `/me/pets` | meListPets | pet_lister, shelter_operator | I |
| POST | `/me/pets` | meCreatePet | pet_lister (sale), shelter_operator (adoption) | I |
| GET/PUT/DELETE | `/me/pets/{id}` | meGet/Update/DeletePet | owner | I |
| GET | `/admin/pets` | adminListPets | admin | I |
| POST/PUT/DELETE | `/admin/pets[/{id}]` | adminCreate/Update/DeletePet | admin | I |

### 3.3 Shelters
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/shelters` | listShelters | public | C |
| GET | `/shelters/{id}` | getShelter (id or slug) | public | C |
| GET | `/shelters/{id}/pets` | listShelterPets (TODO `/shelters/pets` — OQ-PATH-1) | public | C |
| GET | `/me/shelters` | meListShelters | shelter_operator | I |
| GET/PUT/DELETE | `/me/shelters/{id}` | meGet/Update/DeleteShelter | shelter_operator (own); **no create** | I |
| GET | `/admin/shelters` | adminListShelters | admin | I |
| POST/PUT/DELETE | `/admin/shelters[/{id}]` | adminCreate/Update/DeleteShelter | admin | I |

### 3.4 Categories / filter universes
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/catalog/categories` | listCategories (product species) | public | I |
| GET | `/catalog/species` | listPetSpecies | public | I |
| GET | `/catalog/cities` | listShelterCities | public | I |
| GET | `/blog/categories` | listBlogCategories | public | I |

### 3.5 Blog
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/blog/posts` | listBlogPosts (published; query/cat/sort/page=9) | public | C |
| GET | `/blog/posts/{id}` | getBlogPost (id or slug) | public | C |
| GET | `/admin/articles` | adminListArticles (all statuses) | admin | I |
| POST | `/admin/articles` | adminCreateArticle | admin | C |
| GET | `/admin/articles/{id}` | adminGetArticle | admin | I |
| PUT | `/admin/articles/{id}` | adminUpdateArticle (save/publish/unpublish/archive) | admin | C |
| DELETE | `/admin/articles/{id}` | adminDeleteArticle | admin | C |
| GET | `/admin/articles/{id}/preview` | adminPreviewArticle | admin | I |

### 3.6 Engagement
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/content/{type}/{id}/comments` | listComments | public | I |
| POST | `/content/{type}/{id}/comments` | createComment | authenticated | U (inert form) |
| GET | `/content/{type}/{id}/questions` | listQuestions | public | I |
| POST | `/content/{type}/{id}/questions` | createQuestion | authenticated | U (inert form) |
| POST | `/content/{type}/{id}/questions/{qid}/answers` | createAnswer | authenticated | U (inert form) |
| POST | `/reports` | submitReport | public (anonymous demo) | C |

### 3.7 Shopping (`/me`)
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/me/favorites` | listFavorites | authenticated | I |
| PUT | `/me/favorites/{type}/{entityId}` | addFavorite | authenticated | I |
| DELETE | `/me/favorites/{type}/{entityId}` | removeFavorite | authenticated | I |
| GET | `/me/cart` | getCart | authenticated | I |
| PUT | `/me/cart` | replaceCart / addLine | authenticated | I |
| DELETE | `/me/cart/{lineId}` | removeCartLine | authenticated | I |
| DELETE | `/me/cart` | clearCart | authenticated | I |
| GET | `/me/adoption-list` | listAdoption | authenticated | I |
| PUT/DELETE | `/me/adoption-list/{petId}` | save/removeAdoption | authenticated | I |

### 3.8 Orders
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/me/orders` | meListOrders | seller | C |
| GET | `/me/orders/{id}` | meGetOrder | seller (own) | C |
| PATCH | `/me/orders/{id}/status` | meTransitionOrder (pending→confirmed, confirmed→shipped) | seller (own) | C |
| GET | `/admin/orders` | adminListOrders | admin | C |
| GET | `/admin/orders/{id}` | adminGetOrder | admin | C |
| PATCH | `/admin/orders/{id}/status` | adminTransitionOrder (any valid) | admin | C |

### 3.9 Finance
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/me/wallet` | getWallet (WalletSummary) | seller | C |
| GET | `/me/wallet/transactions` | listLedger (LedgerEntry[]) | seller | U (OQ-LEDGER-1) |
| GET | `/me/payouts` | meListPayouts | seller | C |
| POST | `/me/payouts` | requestPayout | seller (own) | C |
| GET | `/admin/payouts` | adminListPayouts | admin | C |
| PATCH | `/admin/payouts/{id}` | decidePayout (approve/reject/pay) | admin | C |
| GET | `/admin/sellers/{id}/wallet` | adminGetSellerWallet (read-only) | admin | I |

### 3.10 Providers
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/admin/providers` | adminListProviders | admin | C |
| GET | `/admin/sellers` | adminListSellers (comparison) | admin | C |
| GET | `/admin/sellers/{id}` | adminGetSeller (KPIs/orders/payouts/products) | admin | C |

### 3.11 Moderation
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/admin/reports` | adminListReports (filters) | admin | C |
| GET | `/admin/reports/{id}` | adminGetReport | admin | I |
| PUT | `/admin/reports/{id}/assignment` | assignReport | admin | C |
| PUT | `/admin/reports/{id}/decision` | resolveReport | admin | C |
| POST | `/admin/reports/{id}/restore` | restoreContent | admin | C |
| PUT | `/admin/content/{type}/{id}/state` | setContentState (**no UI caller today**) | admin | C |
| GET | `/admin/moderation` | moderationQueue (KPIs + filters) | admin | C |

### 3.12 Analytics
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/admin/analytics` | adminAnalytics (KPIs/trends/performance) | admin | U (OQ-ANALYTICS) |
| GET | `/me/analytics` | providerAnalytics (seller vs listing) | provider | U (OQ-ANALYTICS) |
| GET | `/admin/analytics/export` | exportReportsCsv | admin | I (client-side CSV today) |

The admin activity feed (`GET /admin/activity`) is documented under **Activity** (§3.13 /
[activity.md §1](endpoints/activity.md)) — it is a single operation, not a separate analytics endpoint.

### 3.13 Activity / audit
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| GET | `/admin/activity` | activityFeed (ActivityItem[]) | admin | C |
| GET | `/admin/audit` | auditTrail (DemoAuditEntry[]) | admin | C |

### 3.14 Media
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| POST | `/media/uploads` | createUpload (presigned) | authenticated | U (OQ-UPLOAD-1) |
| GET | `/media/uploads/{id}` | getUpload (poll status) | authenticated | U |

### 3.15 Demo-only (no production equivalent)
| Method | Path | Operation | Auth | Conf |
| --- | --- | --- | --- | --- |
| POST | `/admin/demo/reset` | clearDemoOverrides | admin | C (demo) |

### 3.16 Not required (inert or static UI)

Surfaces with no backend operation today and no confirmed requirement. Enabling any of them is an
**owner decision**, tracked in [BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md) — no endpoint is
proposed for them until decided.

| UI surface | Evidence | Status |
| --- | --- | --- |
| Newsletter subscribe (landing) | `src/views/landing/sections/Newsletter.tsx:37-48` — submit button disabled, honest `role="status"` unavailable notice, no submit handler | NOT-APPLICABLE today (BQ-04: requires an owner decision before any `POST` is proposed) |
| Landing category tiles (product/pet species tiles) | `src/components/common/products-category/index.tsx:4`, `src/components/common/pet-category/index.tsx:3` — static imports from `src/data/Categories.ts` | NOT-APPLICABLE today (BQ-05: whether tile counts must become a live aggregate is unresolved) |
| Pet purchase / contact-seller CTAs | `src/components/common/purchase-card/pet-sale-card/PetSaleCard.tsx:56-62`, `purchase-card/MobileStickyCTA.tsx:17-24`, `PetAdoptionCard.tsx:164` — disabled buttons, honest unavailable notices, no submit handler | NOT-APPLICABLE today (BQ-13: purchase out of scope per AGENTS.md §19.14; contact/inquiry scope undecided) |

---

## 4. Rendering & data-flow model (Confirmed)

- **Server components by default.** Pages `await` fetchers, call `notFound()` on null, build metadata
  + JSON-LD, and pass serializable props to views. `"use client"` is pushed to interactive leaves.
- **ISR:** catalog/detail routes `revalidate = 300`; `generateStaticParams` for known ids. Product/pet
  species detail routes use `dynamicParams = false`; shelter city routes leave it true (percent-encoded
  Persian slugs). **Do not add `force-dynamic` to public pages.**
- **Gated subtrees** (`(dashboard)`) render dynamically via `connection()` in `getSession()`.
- **Client state:** shopping (zustand+localStorage), catalog/blog URL stores (URL is source of truth),
  dashboard demo repository (`useSyncExternalStore`). The backend replaces the **fetcher/repository
  bodies**, not the UI state model.
- **Cache invalidation (proposed):** after a mutation, revalidate the affected detail/list tags
  (Next `revalidateTag`/`revalidatePath`) or refetch. The demo repository notifies listeners
  (`useSyncExternalStore`); the wired client should invalidate the equivalent query cache. Per-operation
  invalidation is documented in each endpoint's "Frontend integration" section.

---

## 5. Cross-cutting divergences (read before implementing)

1. **Rich domain vs flat wire** (OQ-PRODUCT-1, OQ-PET-1, OQ-SHELTER-1, OQ-BLOG-1) — detail responses
   must be the rich aggregates ([schemas/entities.md](schemas/entities.md)).
2. **Money units** (OQ-MONEY-1) — pet sale price is Rial in the UI, Toman in the wire.
3. **Wallet/ledger** (OQ-WALLET-1, OQ-LEDGER-1) — wire wallet diverges; no ledger endpoint exists.
4. **Analytics** (OQ-ANALYTICS) — generic wire envelope ≠ widget shapes; all derived client-side.
5. **Pagination/filtering** (OQ-PAGE-1, OQ-FILTER-1, OQ-SORT-1) — catalog is client-side today;
   comma-lists vs repeated keys; per-resource sort allowlists.
6. **Engagement writes** (OQ-COMMENT-1, OQ-QA-1) — inert forms; richer UI shapes than wire.
7. **Authentication** — implemented (NextAuth route handler + server action) and specified in
   [final-auth-system/](final-auth-system/README.md); out of scope here. Business operations state
   "authenticated user required" where evident; the session shape they may rely on is the wire
   `sessionSchema` (`src/lib/api/schemas.ts:12`, registry in [TYPE_INDEX.md](TYPE_INDEX.md)).

All are collected with evidence and recommendations in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md).