# Coverage Matrix — UI Route / Feature / Action → API Contract

**Phase 7 completeness audit.** Every UI route, feature, and user action discovered in Phase 1 is mapped
to a required API operation, its documentation file, and a coverage status. **No discovered operation is
left unmapped** — each resolves to a contract or an explicit unresolved item in
[OPEN_QUESTIONS.md](OPEN_QUESTIONS.md).

**Status legend** (from [README.md](README.md)):

| Status | Meaning |
| --- | --- |
| `DOCUMENTED` | A contract (Confirmed/Inferred) exists for this operation. |
| `UNCONFIRMED` | Inventoried; the contract requires a backend decision (see OQ id). |
| `LOCAL-ONLY` | Fully client-side today (shopping/demo writes) with a proposed server contract. |
| `NOT-APPLICABLE` | No API needed (presentational, static, inert, or client-only UI). |
| `OUT-OF-SCOPE` | Implemented authentication surface; specified in [final-auth-system/](final-auth-system/README.md), excluded from this specification by the audit mandate. |

**Scope:** 50 `page.tsx` routes (verified `find src/app -name page.tsx`), all panel mutations, all
storefront fetchers, and cross-cutting interactive features. Routes are locale-prefixed (`/{fa|en}`);
the prefix is omitted below for brevity. `[section]` ∈ `products|pets|shelters|users` (lists) /
`products|pets|shelters` (new/detail/edit).

---

## 1. Storefront — public routes

| Module | UI Route / Feature | User Action | Required API | Documentation | Status |
| --- | --- | --- | --- | --- | --- |
| Landing | `/` | view hero/featured products, pets, shelters, blog | listProducts, listPets (`getPetCards`), listShelters, listBlogPosts | [products.md §1](endpoints/products.md), [pets.md §1](endpoints/pets.md), [shelters.md §1](endpoints/shelters.md), [blog.md §1](endpoints/blog.md) | DOCUMENTED (`getFeaturedPets` exported but unused — BQ-03) |
| Products | `/Products` hub | browse categories/featured | listProducts, listCategories | [products.md §1](endpoints/products.md), [categories.md §1](endpoints/categories.md) | DOCUMENTED |
| Products | `/Products/ProductsList` | filter/sort/search/paginate | listProducts + facets | [products.md §1](endpoints/products.md), [catalog-query.md](workflows/catalog-query.md) | DOCUMENTED (OQ-PAGE-1/FILTER-1/SORT-1) |
| Products | `/Products/ProductsList/[slug]` | species-pinned catalog | listProducts (`speciesPath`) | [products.md §1](endpoints/products.md) | DOCUMENTED |
| Products | `/Products/[id]` | view detail/gallery/variants/specs | getProduct | [products.md §2](endpoints/products.md) | DOCUMENTED (OQ-PRODUCT-1) |
| Products | `/Products/[id]` | view related | getRelatedProducts | [products.md §3](endpoints/products.md) | DOCUMENTED |
| Products | `/Products/[id]` | add to cart / change variant | replaceCart/addLine | [shopping.md §3](endpoints/shopping.md) | LOCAL-ONLY |
| Products | `/Products/[id]` | favorite | addFavorite/removeFavorite | [shopping.md §2](endpoints/shopping.md) | LOCAL-ONLY |
| Products | `/Products/[id]` | view comments / Q&A | listComments, listQuestions | [engagement.md §1,§3](endpoints/engagement.md) | DOCUMENTED (OQ-COMMENT-1/QA-1) |
| Products | `/Products/[id]` | submit comment / question / answer | createComment, createQuestion, createAnswer | [engagement.md §2,§4](endpoints/engagement.md) | UNCONFIRMED (inert forms) |
| Products | `/Products/[id]` | report listing | submitReport | [engagement.md §5](endpoints/engagement.md) | DOCUMENTED |
| Pets | `/Pets` hub | browse featured/species | listPets (`getPetCards`), listPetSpecies | [pets.md §1](endpoints/pets.md), [categories.md §2](endpoints/categories.md) | DOCUMENTED (`getFeaturedPets` unused — BQ-03) |
| Pets | `/Pets/PetsList` | filter/sort/search/paginate | listPets + facets | [pets.md §1](endpoints/pets.md), [catalog-query.md](workflows/catalog-query.md) | DOCUMENTED (OQ-PATH-1) |
| Pets | `/Pets/PetsList/[slug]` | species-pinned catalog | listPets | [pets.md §1](endpoints/pets.md) | DOCUMENTED |
| Pets | `/Pets/[id]` | view detail (health/temperament/documents/verification/sale\|adoption) | getPetDetails | [pets.md §2](endpoints/pets.md) | DOCUMENTED (OQ-PET-1/PET-STATUS/MONEY-1) |
| Pets | `/Pets/[id]` | favorite / save for adoption | addFavorite, saveAdoption | [shopping.md §2,§4](endpoints/shopping.md) | LOCAL-ONLY |
| Pets | `/Pets/[id]` | report / comments / Q&A | submitReport, listComments, listQuestions | [engagement.md](endpoints/engagement.md) | DOCUMENTED (writes UNCONFIRMED) |
| Pets | `/Pets/[id]` | purchase / contact seller (sale CTA) | none — disabled button, honest unavailable notice | [API_OVERVIEW.md §3.16](API_OVERVIEW.md) | NOT-APPLICABLE (inert; BQ-13 — purchase out of scope, contact undecided) |
| Shelters | `/Shelters` hub | browse featured/cities | listShelters, listShelterCities | [shelters.md §1](endpoints/shelters.md), [categories.md §3](endpoints/categories.md) | DOCUMENTED |
| Shelters | `/Shelters/SheltersList` | filter/sort/search/paginate | listShelters + facets | [shelters.md §1](endpoints/shelters.md), [catalog-query.md](workflows/catalog-query.md) | DOCUMENTED |
| Shelters | `/Shelters/SheltersList/[slug]` | city-pinned catalog | listShelters | [shelters.md §1](endpoints/shelters.md) | DOCUMENTED |
| Shelters | `/Shelters/[id]` | view shelter detail (stats/animals/services/team/social/donation) | getShelter | [shelters.md §2](endpoints/shelters.md) | DOCUMENTED (OQ-SHELTER-1/STATUS/VERIFY) |
| Shelters | `/Shelters/[id]` | view hosted animals | listShelterPets | [shelters.md §3](endpoints/shelters.md) | DOCUMENTED (OQ-PATH-1) |
| Shelters | `/Shelters/[id]` | favorite / report | addFavorite, submitReport | [shopping.md §2](endpoints/shopping.md), [engagement.md §5](endpoints/engagement.md) | LOCAL-ONLY / DOCUMENTED |
| Shelters | `/Shelters/ShelterPetsList` | shelter-animals catalog | listShelterPets + facets | [shelters.md §3](endpoints/shelters.md), [categories.md §4](endpoints/categories.md) | DOCUMENTED |
| Shelters | `/Shelters/ShelterPetsList/[slug]` | species-pinned shelter animals | listShelterPets | [shelters.md §3](endpoints/shelters.md) | DOCUMENTED |
| Shelters | `/Shelters/PetDetail/[id]` | shelter-animal detail | getPetDetails | [pets.md §2](endpoints/pets.md) | DOCUMENTED (OQ-PET-1) |
| Blog | `/Blog` hub | browse/filter/sort/search/paginate published posts | listBlogPosts, listBlogCategories | [blog.md §1](endpoints/blog.md), [categories.md §5](endpoints/categories.md) | DOCUMENTED (page size 9) |
| Blog | `/Blog/[id]` | view post (content blocks/author/related/stats) | getBlogPost | [blog.md §2](endpoints/blog.md) | DOCUMENTED (OQ-BLOG-1/BODY/STATUS) |
| Blog | `/Blog/[id]` | favorite / report / comments / Q&A | addFavorite, submitReport, listComments, listQuestions | [shopping.md §2](endpoints/shopping.md), [engagement.md](endpoints/engagement.md) | LOCAL-ONLY / DOCUMENTED (writes UNCONFIRMED) |
| Shopping | `/Cart` | view cart / change quantity / remove line / clear | getCart, replaceCart, removeCartLine, clearCart | [shopping.md §3](endpoints/shopping.md), [shopping-local.md](workflows/shopping-local.md) | LOCAL-ONLY (OQ-SHOP-1) |
| Shopping | `/Favorites` | view tabs (product/pet/shelter/blog) / remove | listFavorites, removeFavorite | [shopping.md §2](endpoints/shopping.md) | LOCAL-ONLY (tabs = client state) |
| Shopping | `/Adoption` | view saved list / remove | listAdoption, removeAdoption | [shopping.md §4](endpoints/shopping.md) | LOCAL-ONLY (saved selection, not application) |
| Auth | `/account/[flow]` (9 flows) | sign-in/register credential forms + signed-in card; other flows informational | (out of scope) implemented NextAuth authentication | [final-auth-system/](final-auth-system/README.md); [auth.md](endpoints/auth.md) is a pointer stub | OUT-OF-SCOPE (implemented; see final-auth-system/) |
| Routing | `[...rest]`, `not-found` | view localized 404 | none | [ERROR_HANDLING.md](ERROR_HANDLING.md) | NOT-APPLICABLE |

---

## 2. Admin panel — `/admin/*` (role `admin`)

| Module | UI Route / Feature | User Action | Required API | Documentation | Status |
| --- | --- | --- | --- | --- | --- |
| Analytics | `/admin` home | view 8 KPIs / trend / donut / ranking / recent orders | adminAnalytics | [analytics.md §2](endpoints/analytics.md) | UNCONFIRMED (OQ-ANALYTICS) |
| Analytics | `/admin` home | change date-range preset (7/30/90/180/365) | adminAnalytics (range) | [analytics.md §1–§2](endpoints/analytics.md) | UNCONFIRMED (OQ-ANALYTICS) |
| Activity | `/admin` home | view activity feed | activityFeed | [activity.md §1](endpoints/activity.md) | DOCUMENTED |
| Demo | `/admin` home | reset demo overrides | clearDemoOverrides | [API_OVERVIEW.md §3.15](API_OVERVIEW.md) | LOCAL-ONLY (demo) |
| Orders | `/admin/orders` | search / status filter / sort table | adminListOrders | [orders.md §1](endpoints/orders.md) | DOCUMENTED |
| Orders | `/admin/orders/[id]` | view detail / line items / financials / audit | adminGetOrder, auditTrail | [orders.md §2](endpoints/orders.md), [activity.md §2](endpoints/activity.md) | DOCUMENTED |
| Orders | `/admin/orders/[id]` | transition status (confirm dialog) | adminTransitionOrder | [orders.md §3](endpoints/orders.md), [order-lifecycle.md](workflows/order-lifecycle.md) | DOCUMENTED |
| Providers | `/admin/sellers` | view seller comparison table | adminListSellers | [providers.md §2](endpoints/providers.md) | DOCUMENTED |
| Providers | `/admin/sellers/[id]` | view KPIs / orders / payouts / products | adminGetSeller | [providers.md §3](endpoints/providers.md) | DOCUMENTED |
| Finance | `/admin/sellers/[id]` | view seller wallet (read-only) | adminGetSellerWallet | [finance.md §2](endpoints/finance.md) | DOCUMENTED (OQ-WALLET-1) |
| Finance | `/admin/finance` | view KPIs / seller wallets | adminAnalytics, adminGetSellerWallet | [analytics.md](endpoints/analytics.md), [finance.md §2](endpoints/finance.md) | UNCONFIRMED (analytics) / DOCUMENTED |
| Finance | `/admin/finance` | approve / reject / mark-paid payout | decidePayout | [finance.md §6](endpoints/finance.md), [payout-lifecycle.md](workflows/payout-lifecycle.md) | DOCUMENTED |
| Finance | `/admin/finance` | view payout list | adminListPayouts | [finance.md §4](endpoints/finance.md) | DOCUMENTED |
| Listings | `/admin/[section]` (products/pets/shelters) | search / preview / edit / delete / create | adminList/Get/Update/Delete/Create* | [products.md §5](endpoints/products.md), [pets.md §5](endpoints/pets.md), [shelters.md §6](endpoints/shelters.md), [listing-crud.md](workflows/listing-crud.md) | DOCUMENTED (OQ-*-1) |
| Providers | `/admin/users` (`[section]=users`) | view read-only provider registry | adminListProviders | [providers.md §1](endpoints/providers.md) | DOCUMENTED (no CRUD) |
| Listings | `/admin/{products\|pets\|shelters}/new` | create listing (zod form, image picker) | adminCreate* + createUpload | [listing-crud.md §1](workflows/listing-crud.md), [media.md](endpoints/media.md) | DOCUMENTED (upload UNCONFIRMED OQ-UPLOAD-1) |
| Listings | `/admin/{…}/[id]` | preview record | adminGet* | [listing-crud.md §3](workflows/listing-crud.md) | DOCUMENTED |
| Listings | `/admin/{…}/[id]/edit` | edit listing | adminUpdate* | [listing-crud.md §2](workflows/listing-crud.md) | DOCUMENTED |
| Reports | `/admin/reports` | listing report / kind/query/date filters | adminListReports | [moderation.md §1](endpoints/moderation.md) | DOCUMENTED |
| Reports | `/admin/reports` | export CSV | exportReportsCsv (client-side today) | [analytics.md §3](endpoints/analytics.md) | LOCAL-ONLY (formula-injection escaping + BOM) |
| Moderation | `/admin/moderation` | view KPIs / filters / queue | moderationQueue | [moderation.md §1](endpoints/moderation.md) | DOCUMENTED |
| Moderation | `/admin/moderation` | assign report | assignReport | [moderation.md §3](endpoints/moderation.md), [moderation workflow](workflows/moderation.md) | DOCUMENTED (OQ-AUDIT-ACTOR) |
| Moderation | `/admin/moderation` | decide (dismiss/no_action/hidden/restricted/removed/restored) | resolveReport | [moderation.md §4](endpoints/moderation.md) | DOCUMENTED (OQ-REPORT-1) |
| Moderation | `/admin/moderation` | restore content | restoreContent | [moderation.md §5](endpoints/moderation.md) | DOCUMENTED |
| Moderation | `/admin/moderation` | view audit table | auditTrail | [activity.md §2](endpoints/activity.md) | DOCUMENTED |
| Blog | `/admin/blog` | filter / archive / delete articles | adminListArticles, adminUpdateArticle, adminDeleteArticle | [blog.md §4](endpoints/blog.md) | DOCUMENTED |
| Blog | `/admin/blog/new` | create article | adminCreateArticle | [blog.md §4](endpoints/blog.md) | DOCUMENTED (OQ-BLOG-1) |
| Blog | `/admin/blog/[id]` | edit / save / draft / publish / unpublish / archive / delete | adminGetArticle, adminUpdateArticle, adminDeleteArticle | [blog.md §4](endpoints/blog.md) | DOCUMENTED |
| Blog | `/admin/blog/[id]/preview` | live preview | adminPreviewArticle | [blog.md §4](endpoints/blog.md) | DOCUMENTED |
| Activity | `/admin/activity` | range/kind/text filters / timeline / full audit | activityFeed, auditTrail | [activity.md §1–§2](endpoints/activity.md) | DOCUMENTED |

---

## 3. Provider panel — `/dashboard/*` (roles `seller | pet_lister | shelter_operator`)

| Module | UI Route / Feature | User Action | Required API | Documentation | Status |
| --- | --- | --- | --- | --- | --- |
| Analytics | `/dashboard` home | view SellerHome vs ListingHome KPIs | providerAnalytics | [analytics.md §4](endpoints/analytics.md) | UNCONFIRMED (OQ-ANALYTICS) |
| Listings | `/dashboard/[section]` (products/pets/shelters) | scoped list / delete / create (gated) | meList*, meDelete*, meCreate* | [products.md §4](endpoints/products.md), [pets.md §4](endpoints/pets.md), [shelters.md §5](endpoints/shelters.md), [listing-crud.md](workflows/listing-crud.md) | DOCUMENTED (scoping = UX) |
| Listings | `/dashboard/{products\|pets}/new` | create (workspace-gated; shelter admin-only) | meCreate* + createUpload | [listing-crud.md §1](workflows/listing-crud.md), [media.md](endpoints/media.md) | DOCUMENTED (upload UNCONFIRMED) |
| Listings | `/dashboard/{…}/[id]` | preview record | meGet* | [listing-crud.md §3](workflows/listing-crud.md) | DOCUMENTED |
| Listings | `/dashboard/{…}/[id]/edit` | edit listing (kind-switch blocked) | meUpdate* | [listing-crud.md §2](workflows/listing-crud.md) | DOCUMENTED |
| Orders | `/dashboard/orders` | seller-only order list | meListOrders | [orders.md §1](endpoints/orders.md) | DOCUMENTED |
| Orders | `/dashboard/orders/[id]` | detail / limited transitions (pending→confirmed, confirmed→shipped) | meGetOrder, meTransitionOrder | [orders.md §2–§3](endpoints/orders.md), [order-lifecycle.md](workflows/order-lifecycle.md) | DOCUMENTED |
| Analytics | `/dashboard/analytics` | seller vs listing analytics | providerAnalytics | [analytics.md §4.4](endpoints/analytics.md) | UNCONFIRMED (OQ-ANALYTICS) |
| Finance | `/dashboard/wallet` | view 7 KPIs | getWallet | [finance.md §1](endpoints/finance.md) | DOCUMENTED (OQ-WALLET-1) |
| Finance | `/dashboard/wallet` | request payout (integer + funds validation) | requestPayout | [finance.md §5](endpoints/finance.md), [payout-lifecycle.md](workflows/payout-lifecycle.md) | DOCUMENTED |
| Finance | `/dashboard/wallet` | view payouts / recent ledger | meListPayouts, listLedger | [finance.md §3–§4](endpoints/finance.md) | DOCUMENTED / UNCONFIRMED (OQ-LEDGER-1) |
| Finance | `/dashboard/wallet/transactions` | view full ledger | listLedger | [finance.md §3](endpoints/finance.md) | UNCONFIRMED (OQ-LEDGER-1) |
| Shell | workspace switcher (`<select>`) | switch provider workspace | selectDemoProvider (client) | [providers.md §4](endpoints/providers.md) | LOCAL-ONLY (UX, not security) |

---

## 4. Cross-cutting features (all surfaces)

| Module | UI Feature | User Action | Required API | Documentation | Status |
| --- | --- | --- | --- | --- | --- |
| Search | header `HeaderSearch` | submit search → `/Products/ProductsList?q=`; debounced live suggestions (product/pet/shelter catalogs, client-side) | listProducts (`query`); suggest reuses list fetchers — no separate endpoint | [products.md §1](endpoints/products.md), [catalog-query.md](workflows/catalog-query.md) | DOCUMENTED |
| Shopping | card favorite buttons (product/pet/shelter/blog) | toggle favorite | addFavorite/removeFavorite | [shopping.md §2](endpoints/shopping.md) | LOCAL-ONLY |
| Engagement | `ReportButton` modal (any reportable surface) | submit report | submitReport | [engagement.md §5](endpoints/engagement.md), [moderation workflow](workflows/moderation.md) | DOCUMENTED |
| Engagement | comment display (`CommentList`) | view comments | listComments | [engagement.md §1](endpoints/engagement.md) | DOCUMENTED (OQ-COMMENT-1) |
| Engagement | `CommentForm` | submit comment | createComment | [engagement.md §2](endpoints/engagement.md) | UNCONFIRMED (inert: disabled + preventDefault) |
| Engagement | Q&A display (`QAList`) | view questions/answers | listQuestions | [engagement.md §3](endpoints/engagement.md) | DOCUMENTED (OQ-QA-1; returns-all) |
| Engagement | `QAForm` / `QAAnswerForm` | submit question/answer | createQuestion/createAnswer | [engagement.md §4](endpoints/engagement.md) | UNCONFIRMED (inert) |
| Media | `LocalImagePicker` (listing/article forms) | pick image (≤5 MB, blob preview) | createUpload, getUpload | [media.md](endpoints/media.md) | UNCONFIRMED (OQ-UPLOAD-1; no server upload today) |
| Catalog | filter panel / sort dropdown / pagination | filter/sort/page (URL-synced) | list* + facets | [catalog-query.md](workflows/catalog-query.md) | DOCUMENTED (client-side; OQ-PAGE-1) |
| Catalog | mobile filter `Sheet` / desktop `aside` | open/close filters | none (shared client state) | [catalog-query.md §2](workflows/catalog-query.md) | NOT-APPLICABLE |
| Theme | `ThemeToggle` | switch light/dark | none (next-themes cookie/localStorage) | — | NOT-APPLICABLE |
| i18n | `LanguageSwitcher` | switch fa/en | none (locale routing) | [COMMON_CONVENTIONS.md](COMMON_CONVENTIONS.md) | NOT-APPLICABLE (OQ-I18N-1 for content) |
| Navigation | header nav / footer / skip link / breadcrumbs | navigate | none (client routing) | — | NOT-APPLICABLE |
| Motion | carousel / reveal / parallax / typewriter | view animations | none | — | NOT-APPLICABLE |
| Auth | panel layout gate | access panel (fail-closed) | (out of scope) implemented NextAuth gate | [final-auth-system/](final-auth-system/README.md); business roles/ownership policy: [AUTHORIZATION.md](AUTHORIZATION.md) | OUT-OF-SCOPE (implemented; role/ownership policy stays documented) |
| SEO | metadata / JSON-LD / sitemap / robots | (server-generated) | none (derived from entity data) | — | NOT-APPLICABLE |

---

## 5. Demo-only operations (no production equivalent)

| Module | UI Feature | User Action | Required API | Documentation | Status |
| --- | --- | --- | --- | --- | --- |
| Demo | `/admin` reset button | clear demo overrides | clearDemoOverrides | [API_OVERVIEW.md §3.15](API_OVERVIEW.md) | LOCAL-ONLY (demo) |
| Demo | all panel mutations | write to browser-local repository | (proposed `/me/*`, `/admin/*`) | [API_OVERVIEW.md §1](API_OVERVIEW.md) | LOCAL-ONLY (no HTTP today) |

---

## 6. Coverage summary

| Dimension | Count | Notes |
| --- | --- | --- |
| `page.tsx` routes inventoried | **50** | verified `find src/app -name page.tsx` |
| Storefront route rows | 34 | §1 (incl. per-action splits) |
| Admin panel route rows | 30 | §2 |
| Provider panel route rows | 13 | §3 |
| Cross-cutting feature rows | 17 | §4 |
| Demo-only rows | 2 | §5 |
| Proposed operations (module table) | **93** (+1 demo-only) | [API_OVERVIEW.md §3](API_OVERVIEW.md) |
| Endpoint module docs | **15** (14 business + 1 auth pointer stub) | [endpoints/](endpoints/) |
| Workflow docs | **6** | [workflows/](workflows/) |
| Canonical schema docs | **5** | [schemas/](schemas/) |
| Foundation docs | **8** | README, API_OVERVIEW, AUTHENTICATION, AUTHORIZATION, COMMON_CONVENTIONS, DATA_MODEL, TYPE_INDEX, ERROR_HANDLING |
| Open questions | **35** | [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) (10 critical, 14 major, 11 minor; OQ-AUTH-1 retired — authentication is implemented) |
| Audit deliverables | **3** | [BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md), [API_AUDIT_REPORT.md](API_AUDIT_REPORT.md), [API_FINAL_AUDIT_REPORT.md](API_FINAL_AUDIT_REPORT.md) |

### Status tally (operation-level)

- **DOCUMENTED** — all storefront reads, panel CRUD, orders, payouts, moderation, activity, reports,
  blog CMS, providers. Contracts are Confirmed (fetcher/mutation/rendered-field evidence) or Inferred
  (path/envelope), with divergences flagged.
- **UNCONFIRMED** — comment/QA writes (inert forms), analytics
  widget shapes (OQ-ANALYTICS), ledger endpoint (OQ-LEDGER-1), media upload (OQ-UPLOAD-1). Each is
  inventoried with a recommendation, **not hidden**.
- **LOCAL-ONLY** — shopping (favorites/cart/adoption), demo writes, CSV export, workspace switcher.
  Proposed server contracts documented; no HTTP today.
- **NOT-APPLICABLE** — theme, language, navigation, motion, SEO generation, 404, mobile filter sheet,
  landing newsletter, static category tiles, inert pet purchase/contact CTAs (BQ-13). No API needed.
- **OUT-OF-SCOPE** — implemented authentication (account flows, panel gate): specified in
  [final-auth-system/](final-auth-system/README.md), excluded from this specification.

### Unresolved-item cross-reference

Every `UNCONFIRMED` row maps to an OQ in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md):

| UI area | OQ ids |
| --- | --- |
| Product detail | OQ-PRODUCT-1, OQ-MONEY-1, OQ-ID-1, OQ-SLUG-1 |
| Pet detail | OQ-PET-1, OQ-PET-STATUS, OQ-MONEY-1, OQ-GENDER |
| Shelter detail | OQ-SHELTER-1, OQ-SHELTER-STATUS, OQ-SHELTER-VERIFY, OQ-TAXONOMY |
| Blog detail / CMS | OQ-BLOG-1, OQ-BLOG-BODY, OQ-BLOG-STATUS, OQ-BLOG-TAGS |
| Catalogs / search | OQ-PAGE-1, OQ-FILTER-1, OQ-SORT-1, OQ-FACET-1, OQ-PATH-1 |
| Comments / Q&A | OQ-COMMENT-1, OQ-QA-1 |
| Reports / moderation | OQ-REPORT-1, OQ-REPORT-TYPE, OQ-AUDIT-ACTOR, OQ-IDEMP-1 |
| Wallet / ledger / payouts | OQ-WALLET-1, OQ-LEDGER-1, OQ-MONEY-2, OQ-DATE-1, OQ-IDEMP-1 |
| Analytics dashboards | OQ-ANALYTICS |
| Shopping | OQ-SHOP-1, OQ-SHELTER-ADOPTION-STATUS |
| Media upload | OQ-UPLOAD-1 |
| Cross-cutting | OQ-ID-1, OQ-IDEMP-1, OQ-DATE-1, OQ-I18N-1 |

**Completeness statement:** every discovered UI route, feature, and user action is mapped above to a
contract or an explicit unresolved item. The specification is **complete as an extraction** but
**not backend-ready until the Critical OQs are resolved** — those are documented, not concealed. No
frontend semantics were changed to produce this matrix.

---

## 7. Final Verification Report (Phase 8)

> **Historical record (2026-11-12).** §7 documents the Phase-8 verification of the original
> specification and is preserved verbatim. Code landed afterwards (auth UI, NextAuth — commits
> `3cf559c` / `9935d65` / `ea04ab2`) added authentication code and shifted `contractSchemas`;
> the counts in §7.1–§7.3 reflect the tree as verified on 2026-11-12. The 2026-11-26 re-audit —
> with current counts (93 + 1 demo-only operations, 35 OQs, `contractSchemas` at
> `schemas.ts:118–142`) and every correction applied — is [API_AUDIT_REPORT.md](API_AUDIT_REPORT.md).

**Verified:** 2026-11-12, against the working tree on branch `last-check`. **Deliverable type:**
documentation only — no backend implemented, no endpoint invented without frontend evidence, no
`src/` semantics changed. Every gate below was **executed this session** (not recalled).

### 7.1 Phase 8 checklist

| # | Check | Method | Result |
| --- | --- | --- | --- |
| 1 | Routes exist or are marked proposed | `find src/app -name page.tsx` → 50; every path in [API_OVERVIEW.md §3](API_OVERVIEW.md) labeled a proposal | **PASS** — 50 routes verified; 0 live endpoints claimed |
| 2 | Request fields match actual forms | [schemas/requests.md](schemas/requests.md) vs `src/features/dashboard/schemas.ts` (product/pet/shelter/article) + wire `schemas.ts` | **PASS** — product/pet/shelter match field-for-field; article `body` min divergence (repo **10** vs wire/form **50**) documented |
| 3 | Response fields match UI usage | Fetcher return types (`getProduct→PetFoodProduct\|null`, `getPetDetails→PetDetails\|null`, `getShelter→ShelterDetail\|null`, `getBlogPost→BlogPost\|null`, `getRelatedProducts→ProductCardData[]`, `getFeaturedPets→PetDetails[]`) + `PetFoodProduct` (product.ts:78) + `blogPostMock: BlogPost` | **PASS** — rich aggregates confirmed against source; flat-DTO gap flagged (OQ-*-1) |
| 4 | Type / relationship consistency | [TYPE_INDEX.md](TYPE_INDEX.md) 3-layer registry cross-checked against cited source locations | **PASS** — all cited types exist; name collisions watchlisted |
| 5 | No duplicate / contradictory definitions | Schemas defined once in [schemas/](schemas/); endpoints reference, never re-declare | **PASS** — single canonical source; divergences are explicit OQs, not silent contradictions |
| 6 | Coverage completeness | §1–§5 above map every route / action | **PASS** — 50 routes, ≈100 operations, all mapped to a contract or an OQ |
| 7 | Complete contracts or documented unresolved | [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) — 36 OQs with evidence + recommendation | **PASS** — no critical question hidden |
| 8 | typecheck | `npm run typecheck` | **PASS** — exit 0 |
| 9 | relevant tests | `npm test` (vitest) | **PASS** — 32 files / 273 tests, exit 0 |
| 10 | internal links | node script over all 36 docs | **PASS** — 506 relative links, 0 broken |
| 11 | no secrets | credential / private-key pattern scan over all 36 docs | **PASS** — 0 hits |

### 7.2 Quality gates (executed this session)

| Gate | Command | Result |
| --- | --- | --- |
| Typecheck | `npm run typecheck` (`tsc --noEmit`) | **exit 0**, clean |
| Unit / component | `npm test` (vitest) | **32 files / 273 tests passed**, exit 0 |
| Lint | `npm run lint` (eslint) | **0 errors / 15 warnings** (pre-existing baseline), exit 0 |
| Internal links | node resolver over 36 docs | **506 links, 0 broken** |
| Secrets | node pattern scan over 36 docs | **0 hits** |

> The 15 lint warnings are the documented pre-existing baseline (AGENTS.md §22 #5): unused vars in
> `Carousel` / `HeaderSearch` / `ShelterHero` + the TanStack `useReactTable` React-Compiler advisory.
> Task 2 changed **no `src/` files**, so the baseline is unchanged. **No build was run** — documentation
> does not affect `.next`, and the live Task 1 demo servers (3004/3005, build `P59QcOx_JU7CxmhCfFwax`)
> were left untouched.

### 7.3 Final counts

| Dimension | Count | Source |
| --- | --- | --- |
| UI routes inspected (`page.tsx`) | **50** | `find src/app -name page.tsx` |
| Endpoint modules documented | **15** | [endpoints/](endpoints/) |
| Proposed operations | **≈100** | [API_OVERVIEW.md §3](API_OVERVIEW.md) |
| Workflow docs | **6** | [workflows/](workflows/) |
| Canonical schema docs | **5** | [schemas/](schemas/) |
| Foundation docs | **8** (+ OPEN_QUESTIONS + COVERAGE_MATRIX = 10 top-level) | [README.md](README.md) |
| Total specification docs | **36** | `find docs/final-api -name '*.md'` |
| Domain / entity types registered (TYPE_INDEX A) | **73 rows** | [TYPE_INDEX.md](TYPE_INDEX.md) |
| Wire contract schemas (TYPE_INDEX B) | **22 rows** covering **43 `contractSchemas` entries** | `schemas.ts:85–107` |
| View-model types (TYPE_INDEX C) | **21 rows** | [TYPE_INDEX.md](TYPE_INDEX.md) |
| Open questions | **36** (11 critical, 14 major, 11 minor) | [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) |
| Internal links validated | **506** (0 broken) | node resolver |

> Note (as verified 2026-11-12): AGENTS.md §10.3 cites "~36 `contractSchemas`"; the export then had
> **43** entries (`schemas.ts:85–107`). The subsequent auth work moved it to `schemas.ts:118–142`
> (**48** entries, 10 of them auth-specific — excluded from this specification's scope); see the
> re-audit banner above.

### 7.4 Incomplete areas — why (the 11 Critical OQs)

The specification is **complete as an extraction** but **NOT backend-ready** until the backend owner
resolves these. Each is documented in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) with evidence and a
recommendation; none is concealed.

| OQ | Area | Why unconfirmable from the frontend |
| --- | --- | --- |
| OQ-PRODUCT-1 | Product detail | flat wire DTO cannot populate `PetFoodProduct`; backend must return the rich aggregate |
| OQ-PET-1 | Pet detail | flat `petSchema` cannot populate `PetDetails` (the largest aggregate) |
| OQ-SHELTER-1 | Shelter detail | flat `shelterSchema` cannot populate `ShelterDetail`; rich-section update has no form fields |
| OQ-BLOG-1 | Blog article | three representations (`BlogPost` blocks / `DemoArticle` text / wire) must be reconciled |
| OQ-BLOG-BODY | Blog body | storefront needs content blocks; admin editor + wire are plain text |
| OQ-PET-STATUS | Pet listing status | wire flat 5-value enum cannot express kind-discriminated sale(3) / adoption(6) |
| OQ-WALLET-1 | Wallet | wire `walletSchema` field names / negativity diverge from `WalletSummary` |
| OQ-LEDGER-1 | Ledger | no wire endpoint exists; `LedgerEntry[]` is derived client-side |
| OQ-ANALYTICS | Dashboards | generic `analyticsSchema` cannot express the rich typed widget read models |
| OQ-AUTH-1 | Auth / session | sign-in/register forms exist (honest failure); session mechanism undecided |
| OQ-MONEY-1 | Money units | pet sale price is Rial in the UI, Toman in the wire; conversion boundary undecided |

The 14 Major and 11 Minor OQs (paths, pagination, filtering, sorting, taxonomy, upload, shopping sync,
idempotency, dates, enum collisions) are likewise inventoried with recommendations.

### 7.5 Limitations / not verified

- **No backend exists** — every contract is a proposal derived from frontend evidence; none was executed against a live server.
- **No build run for Task 2** (docs-only); the Task 1 production build and demo servers were left intact.
- **Browser verification** of panels/storefront was performed under Task 1 (`docs/admin-panels/ADMIN_PANELS_TESTING_REPORT.md`); Task 2 is a documentation deliverable and did not re-render UI.
- **`openapi.yaml` not diffed** — orphaned artifact, generator missing; not treated as a source of truth.
- **Type normalization is documentation-first** — Phase 2 recommendations are recorded in [DATA_MODEL.md §5](DATA_MODEL.md); no `src/types/` rewrite was imposed (per "do not make unrelated refactors"). Any future consolidation is gated behind `npm run typecheck`.

### 7.6 Completeness statement

Every discovered UI route, feature, and user action is mapped to a contract or an explicit unresolved
item. The extraction is **complete and internally consistent** — links, types, schemas, request/response
fields, and coverage all verified against source. It is **not backend-ready** until the 11 Critical OQs
are decided; those are documented, not hidden. No frontend semantics were changed, no endpoint was
invented without evidence, and no secret was exposed.