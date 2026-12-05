# Open Questions — Backend Decisions Required

Every unresolved contract decision, collected from the endpoint, schema, and workflow documents. Each
entry states the **module/feature**, **UI location**, the **exact ambiguity**, **why the frontend cannot
confirm it**, the **evidence** (file:line), and a **recommendation**. Nothing here is silently "fixed"
in the frontend; these are owner/backend decisions.

> **Status:** all items are **Open — backend decision required**. Severity reflects implementation
> impact: **Critical** = the UI cannot be populated / a core flow is undefined without a decision;
> **Major** = a structural contract choice; **Minor** = naming/enum polish.
>
> **The recurring root cause:** the UI consumes **rich nested domain aggregates**, while the proposed
> wire DTOs in `src/lib/api/schemas.ts` are **flat**. The demo `ListingForm.save()` hides this by
> cloning a template (`structuredClone(productMock/allPetMocks/shelterMock)`) and overlaying the draft.
> A real backend returning the flat DTO would leave detail pages unrenderable. See
> [DATA_MODEL.md §4](DATA_MODEL.md).

## Index

| Severity | Ids |
| --- | --- |
| **Critical** | OQ-PRODUCT-1, OQ-PET-1, OQ-SHELTER-1, OQ-BLOG-1, OQ-BLOG-BODY, OQ-PET-STATUS, OQ-WALLET-1, OQ-LEDGER-1, OQ-ANALYTICS, OQ-MONEY-1 |
| **Major** | OQ-ID-1, OQ-SLUG-1, OQ-PATH-1, OQ-PAGE-1, OQ-FILTER-1, OQ-SORT-1, OQ-FACET-1, OQ-TAXONOMY, OQ-UPLOAD-1, OQ-SHOP-1, OQ-REPORT-1, OQ-IDEMP-1, OQ-DATE-1, OQ-MONEY-2 |
| **Minor** | OQ-SHELTER-STATUS, OQ-SHELTER-VERIFY, OQ-SHELTER-ADOPTION-STATUS, OQ-GENDER, OQ-BLOG-STATUS, OQ-BLOG-TAGS, OQ-REPORT-TYPE, OQ-AUDIT-ACTOR, OQ-COMMENT-1, OQ-QA-1, OQ-I18N-1 |

---

## Critical

### OQ-PRODUCT-1 — Product response: rich aggregate vs flat wire
- **Module/feature:** Products — detail page, purchase card, gallery, variants, specs, related.
- **UI location:** `/Products/[id]`; `views/Products/**`; `getProduct(id)` (`lib/api/products.ts`).
- **Ambiguity:** the UI requires `PetFoodProduct` (brand{id,name}, category/subCategory{id,name},
  seller object, petTarget{lifeStage[],breedSize[]}, food, origin, specifications[], variants[].package/
  shipping, badges[], rating{average,count,distribution}, qaItems?, commentitems?). The wire
  `productSchema` is flat (`brandName`, `categoryId`, `species`, `priceToman`, no package/shipping/
  rating/badges/food/origin/specs).
- **Why unconfirmable:** no backend exists; the wire DTO is proposed and unconnected. The demo clones
  `productMock` to fill the gaps, so the flat shape is never actually exercised.
- **Evidence:** `src/types/product.ts`; `src/lib/api/schemas.ts productSchema`;
  `listing-form.tsx:119` (template clone); [DATA_MODEL.md §4.1](DATA_MODEL.md), [entities.md §1](schemas/entities.md).
- **Recommendation:** the backend **must return the full `PetFoodProduct` aggregate** (or a superset).
  Treat the flat `productSchema` as insufficient. Decide whether rating/qa/comments are embedded or
  fetched separately ([engagement.md](endpoints/engagement.md)).

### OQ-PET-1 — Pet response: deep aggregate vs flat wire
- **Module/feature:** Pets — detail (health, temperament, documents, verification, sale/adoption panels).
- **UI location:** `/Pets/[id]`, `/Shelters/PetDetail/[id]`; `getPetDetails(id)` (`lib/api/pets.ts`).
- **Ambiguity:** UI `PetDetails` nests `pet{identity,physical,images,video,location}`, `health{...}`,
  `temperament`, `environment`, `feeding`, `care`, `pedigree?`, `documents[]`, `verification`, and a
  kind-discriminated `sale?{seller,transaction,delivery,healthGuarantee,counters}` or
  `adoption?{shelter,adoption,intake,counters}`. Wire `petSchema` is one flat record with no nested
  groups, no separate listing, no counters.
- **Why unconfirmable:** no backend; demo clones `allPetMocks`. `pet.id` ≠ `sale.id`/`adoption.id` in
  the UI but the wire collapses them.
- **Evidence:** `src/types/pet.ts`; `schemas.ts petSchema`; `lib/api/pets.ts` (matches pet.id/sale.slug/
  adoption.slug); [DATA_MODEL.md §4.2](DATA_MODEL.md), [entities.md §2](schemas/entities.md).
- **Recommendation:** return the full `PetDetails` aggregate with `kind` + the discriminated listing.
  Model pet (animal) and listing (sale/adoption) as separate but joined records.

### OQ-SHELTER-1 — Shelter response: rich aggregate vs flat wire
- **Module/feature:** Shelters — detail (statistics, animals, services, hours, team, social, donation).
- **UI location:** `/Shelters/[id]`; `getShelter(id)` (`lib/api/shelters.ts`).
- **Ambiguity:** UI `ShelterDetail` has 20+ sub-groups (identity, media{gallery,videos}, description
  {mission,story,values}, contact, location, hours, statistics, animals{byType[]}, services[], adoption,
  donation, facilities, team[], social, verification, metadata{seo}, rating). Wire `shelterSchema` is
  flat (name/type/tagline/descriptions/contact/location/coverImage/status/verification).
- **Why unconfirmable:** no backend; demo clones `shelterMock`.
- **Evidence:** `src/types/shelter.ts`; `schemas.ts shelterSchema`; [DATA_MODEL.md §4.3](DATA_MODEL.md),
  [entities.md §3](schemas/entities.md).
- **Recommendation:** return the full `ShelterDetail`. Decide which sub-groups are persisted vs derived
  (e.g. statistics/animals could be computed from hosted adoption listings).

### OQ-BLOG-1 — Three article representations
- **Module/feature:** Blog — storefront detail vs admin CMS.
- **UI location:** `/Blog/[id]` (`views/Blog/blog-post-details/types.ts BlogPost`); `/admin/blog/[id]/edit`
  (`dashboard/types.ts DemoArticle`); wire `articleSchema`.
- **Ambiguity:** three shapes coexist — storefront `BlogPost` (structured `content` blocks, rich
  `author{id,name,slug,…}`, `category{id,name,slug}`, `tags[{id,name,slug}]`, `stats`, `relatedPosts[]`,
  `seo`), admin `DemoArticle` (plain `body`, `author: string`, `tags: string[]`), wire `articleSchema`
  (≈ admin). The wire cannot populate the storefront.
- **Why unconfirmable:** no backend; the admin editor and storefront read different mock shapes.
- **Evidence:** `views/Blog/blog-post-details/types.ts`; `dashboard/types.ts`; `schemas.ts articleSchema`;
  [DATA_MODEL.md §4.4](DATA_MODEL.md), [blog.md §5](endpoints/blog.md).
- **Recommendation:** pick one canonical article entity that carries both plain body (admin) and
  structured blocks (storefront), or define an explicit projection. The backend must return
  `stats`/`relatedPosts`/rich author/category/tags for the storefront. See OQ-BLOG-BODY.

### OQ-BLOG-BODY — Article body: structured blocks vs plain text
- **Module/feature:** Blog — content storage and the admin editor.
- **UI location:** storefront renders `content: BlogPostContentBlock[]` (paragraph/heading/image/quote/
  list/callout/video); admin `admin-article-editor.tsx` edits a **plain textarea** `body`.
- **Ambiguity:** how does a plain-text admin body become structured storefront blocks? Store blocks,
  plain text, or both?
- **Why unconfirmable:** no backend; the two representations are never round-tripped in the demo.
- **Evidence:** `views/Blog/blog-post-details/types.ts BlogPostContentBlockType`;
  `admin-article-editor.tsx`; `schemas.ts articleSchema.body` (50–30000); [enums.md §5](schemas/enums.md).
- **Recommendation:** decide the canonical storage. If blocks, define a body→blocks parser or upgrade
  the editor; if plain text, define how the storefront renders it. Do not assume the textarea maps 1:1
  to blocks.

### OQ-PET-STATUS — Pet listing status enum
- **Module/feature:** Pets — sale/adoption status.
- **UI location:** pet detail status badge; `SaleListingStatus` (3) / `AdoptionStatus` (6).
- **Ambiguity:** wire `petSchema.status` is a flat 5 (`available|reserved|sold|adopted|unavailable`);
  the UI uses kind-discriminated `SaleListingStatus` (`available|reserved|sold`) and `AdoptionStatus`
  (`available|application_review|home_visit|reserved|adopted|temporarily_unavailable`). The flat enum
  cannot express `application_review`/`home_visit`/`temporarily_unavailable`.
- **Why unconfirmable:** no backend; the wire enum is proposed.
- **Evidence:** `src/types/pet.ts:125,140`; `schemas.ts:39`; [enums.md §3](schemas/enums.md).
- **Recommendation:** carry `kind` + a kind-discriminated `status`. Replace the flat wire enum.

### OQ-WALLET-1 — Wallet summary fields and negativity
- **Module/feature:** Finance — seller wallet KPIs.
- **UI location:** `/dashboard/wallet` (`provider-wallet.tsx:93-99`, 7 KPIs); `WalletSummary`
  (`domain/finance.ts`).
- **Ambiguity:** UI `availableToman = available − reserved` **can be negative**; wire `walletSchema.
  availableToman` is non-negative `money`. UI has `pendingEarningsToman`/`netEarningsToman`/`salesToman`/
  `refundsToman`/`paidOutToman`; wire has `earnedToman`/`refundedToman`/`paidToman`/`commissionToman`
  (different names, missing pending/net).
- **Why unconfirmable:** no backend; the wallet is derived client-side.
- **Evidence:** `domain/finance.ts walletSummary`; `schemas.ts walletSchema`; `provider-wallet.tsx`;
  [DATA_MODEL.md §4.5](DATA_MODEL.md), [finance.md §1](endpoints/finance.md).
- **Recommendation:** return the UI `WalletSummary` shape; allow negative `availableToman` (or model
  reserved separately and document the sign). Reconcile field names.

### OQ-LEDGER-1 — Ledger/transactions endpoint missing
- **Module/feature:** Finance — wallet transactions list.
- **UI location:** `/dashboard/wallet` recent transactions; `/dashboard/wallet/transactions` full ledger
  (`provider-wallet.tsx:140,160`); `LedgerEntry` (`domain/finance.ts`).
- **Ambiguity:** **no wire schema and no proposed endpoint** exist for ledger listing. `LedgerEntry`
  has **signed** `amountToman`, `type (sale_credit|refund_debit|payout_paid)`, `at`, `availableAt`,
  `orderId?`, `payoutId?`. Also, order/payout transition timestamps (`completedAt/cancelledAt/
  refundedAt`, `requestedAt/decidedAt/paidAt`) are absent from the wire and required to derive it.
- **Why unconfirmable:** the ledger is **derived** client-side from orders+payouts; no server contract.
- **Evidence:** `domain/finance.ts buildSellerLedger`; `schemas.ts orderSchema/payoutSchema` (lifecycle
  only); [DATA_MODEL.md §4.6](DATA_MODEL.md), [finance.md §3](endpoints/finance.md).
- **Recommendation:** add a ledger endpoint returning signed entries (or return orders+payouts with
  full timestamps and let the client derive). Persist transition timestamps.

### OQ-ANALYTICS — Generic wire analytics vs rich read models
- **Module/feature:** Dashboards — admin + provider KPIs, trends, performance tables.
- **UI location:** `/admin` (`admin-home.tsx`), `/dashboard` (`provider-home.tsx`),
  `/dashboard/analytics`; `domain/selectors.ts`.
- **Ambiguity:** wire `analyticsSchema {from,to,metrics[{key,value,unit}],series[{date,value}]}` cannot
  express typed `AdminMetrics`/`SellerMetrics`/`ListingMetrics`, multi-measure `TrendPoint`
  (gmv/netSales/commission/orders), or performance rows. **Do not assume one endpoint populates all
  widgets.**
- **Why unconfirmable:** all analytics are computed client-side from the demo repository; no server
  aggregation contract.
- **Evidence:** `domain/selectors.ts`; `schemas.ts analyticsSchema`; [analytics.md](endpoints/analytics.md),
  [DATA_MODEL.md §4.9](DATA_MODEL.md).
- **Recommendation:** define per-widget read-model endpoints (or one typed dashboard payload per role).
  Specify aggregation granularity (`TrendGranularity` day/week/month implied by range length), date
  range semantics, and which measures are server-computed.

### OQ-AUTH-1 — RETIRED (2026-11-26): authentication is implemented
- **Resolution:** authentication was implemented (NextAuth — route handler
  `src/app/api/auth/[...nextauth]/route.ts`, server action `src/lib/auth/actions.ts`) and is specified
  in [final-auth-system/README.md](final-auth-system/README.md), which is **out of scope** for this
  specification by mandate. The credential/recovery DTOs this question once flagged belong to that
  finalized auth contract, not to the business API.
- **What remains for business operations:** business operations state "authenticated user required"
  where evident and may rely only on the wire `sessionSchema` (`src/lib/api/schemas.ts:12`) as the
  session shape. No business endpoint specifies or redesigns authentication.
- **Consequence:** OQ-SHOP-1's anonymous→authenticated merge now has a real session to merge into;
  the merge/sync strategy itself remains open (see OQ-SHOP-1 and
  [BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md)).

### OQ-MONEY-1 — Pet sale price unit: Rial vs Toman
- **Module/feature:** Pets / Products — price display and submission.
- **UI location:** pet sale `sale.transaction.price` (**Rial/IRR**); product prices and all panel money
  (**Toman**); `formatPrice` converts Rial→Toman (÷10).
- **Ambiguity:** the public pet sale price is stored/displayed in **Rial**, while wire money and every
  panel financial are integer **Toman**. The pet form submits `price` in the UI's unit.
- **Why unconfirmable:** no backend; the unit mismatch is a frontend/data convention, not a wire rule.
- **Evidence:** `src/types/pet.ts sale.transaction.price`; `lib/price.ts`, `lib/number.ts formatPrice`;
  `schemas.ts money` (Toman); [COMMON_CONVENTIONS.md](COMMON_CONVENTIONS.md), [pets.md §2](endpoints/pets.md).
- **Recommendation:** owner decision — standardize on integer **Toman** across the wire (convert pet
  prices at the boundary) or explicitly document Rial for pet sale. **Do not silently change** what the
  pet form submits.

---

## Major

### OQ-ID-1 — Identifiers, composite keys, relationships
- **Module/feature:** cross-cutting — ids, slugs, FKs, cart line keys, view-model legacy.
- **UI location:** detail fetchers match **id or slug**; cart `cartLineId = "${id}::${variantId ??
  "default"}"`; `SheltersCardData._id/__v` (Mongo-style view artifact).
- **Ambiguity:** is a path segment an id or a slug? Are composite client keys accepted server-side or
  replaced by server ids? What are the FK/cascade rules (delete a pet/shelter → orders/reports/favorites)?
- **Why unconfirmable:** no backend; ids are opaque demo strings; `generateId()` is a per-module-load
  counter (AGENTS.md §22 #14).
- **Evidence:** `lib/api/pets.ts/products.ts/shelters.ts` (id-or-slug match); `shopping/model.ts`;
  `lib/api/catalogs.ts shelterCardFromDetail` (`_id=slug`); [COMMON_CONVENTIONS.md §2](COMMON_CONVENTIONS.md).
- **Recommendation:** define a canonical id strategy (opaque server ids; slugs as separate unique
  fields). Decide composite-vs-server cart line ids. Specify referential integrity/cascade.

### OQ-SLUG-1 — Slug uniqueness and id-or-slug resolution
- **Module/feature:** Products/Pets/Shelters/Blog — canonical URLs.
- **UI location:** detail pages accept id or slug; article duplicate-slug guard exists.
- **Ambiguity:** server-side slug uniqueness for product/pet/shelter is unconfirmed (only articles
  guard it). Should the path resolve id, slug, or both?
- **Why unconfirmable:** no backend; demo matches both in-memory.
- **Evidence:** `demo-repository.saveArticle` (duplicate-slug); `lib/api/*` fetchers;
  [DATA_MODEL.md §2](DATA_MODEL.md).
- **Recommendation:** enforce unique slugs per entity; decide resolution order (id first, then slug)
  and the `409` behavior on duplicate.

### OQ-PATH-1 — Proposed path inconsistencies
- **Module/feature:** Pets/Shelters — list endpoints.
- **UI location:** fetcher TODOs reference `/pets/list` and `/shelters/pets` vs the RESTful `/pets`,
  `/shelters/{id}/pets`.
- **Ambiguity:** the fetcher comments and `docs/backend-api/API_CONTRACT.md` disagree on list paths.
- **Why unconfirmable:** no backend; paths are TODO comments, not live routes.
- **Evidence:** `lib/api/pets.ts`, `lib/api/shelters.ts` (TODO fetch); [pets.md §1](endpoints/pets.md),
  [shelters.md §3](endpoints/shelters.md).
- **Recommendation:** standardize on RESTful collection paths (`GET /pets`, `GET /shelters/{id}/pets`);
  correct the TODO comments when wiring.

### OQ-PAGE-1 — Client-side vs server pagination
- **Module/feature:** Catalogs/Blog — list pagination.
- **UI location:** `CatalogListView` + `PaginationProvider`; fetchers return the full list.
- **Ambiguity:** pagination is **client-side** today (no server `page`/`pageSize`). Wire
  `pageQuerySchema` proposes 1-based pages, default 12 (blog 9), max 100.
- **Why unconfirmable:** no backend; the full mock list is filtered in-browser.
- **Evidence:** `lib/catalog/use-catalog-state.ts`; `schemas.ts pageQuerySchema`;
  [catalog-query.md](workflows/catalog-query.md), [products.md §1](endpoints/products.md).
- **Recommendation:** implement server pagination with per-resource defaults (12 / blog 9), cap 100,
  and a `{items,page,pageSize,total}` envelope. Keep the URL contract.

### OQ-FILTER-1 — Comma-joined lists vs repeated query keys
- **Module/feature:** Catalogs — multi-select filters.
- **UI location:** URL `cat=a,b,c`; `CatalogRequest` arrays.
- **Ambiguity:** the UI serializes multi-selects **comma-joined**; the wire expects **repeated keys**
  (`cat=a&cat=b`).
- **Why unconfirmable:** no backend; the boundary mapping is unimplemented.
- **Evidence:** `lib/catalog/filters.ts`; `schemas.ts pageQuerySchema`; [catalog-query.md §3](workflows/catalog-query.md).
- **Recommendation:** map comma-joined→repeated keys at the API boundary (or accept both). Document the
  canonical wire form.

### OQ-SORT-1 — Sort allowlist mismatch
- **Module/feature:** Catalogs/Blog — sorting.
- **UI location:** `SortDropdown`; `CatalogSortValue` (7) vs `BlogSortValue` (+reading-asc/desc) vs wire
  `pageQuerySchema.sort` (9).
- **Ambiguity:** the catalog allowlist (7) differs from the wire (9); blog adds reading-time sorts.
  Unsupported sorts are dropped client-side but should `422` server-side.
- **Why unconfirmable:** no backend; allowlists are client constants.
- **Evidence:** `lib/catalog/types.ts CatalogSortValue`; `lib/blog/types.ts`; `schemas.ts pageQuerySchema`;
  [enums.md §11](schemas/enums.md), [COMMON_CONVENTIONS.md §8](COMMON_CONVENTIONS.md).
- **Recommendation:** per-resource sort validation; reconcile the allowlists; `422` on unknown sort.

### OQ-FACET-1 — Derived facets vs managed categories
- **Module/feature:** Categories — filter universes.
- **UI location:** `getProductSpeciesCategories`/`getPetSpeciesCategories` (`{slug,count}`),
  `getShelterCities` (`{city,count}`), `getBlogCategories` (`string[]`).
- **Ambiguity:** facets are **derived from catalog data**; there is **no managed-category CRUD UI**.
  Wire `Category` implies a managed entity.
- **Why unconfirmable:** no backend; facets are computed client-side.
- **Evidence:** `lib/api/catalogs.ts:336,408,419,434`; `lib/api/blog.ts:133`; `schemas.ts categorySchema`;
  [categories.md §6](endpoints/categories.md).
- **Recommendation:** decide whether categories are a managed taxonomy (CRUD) or derived facets. If
  derived, return counts from the catalog; no category-admin endpoint is needed by the current UI.

### OQ-TAXONOMY — Animal-kind taxonomies differ
- **Module/feature:** Pets/Products/Shelters — species classification.
- **UI location:** pet/product `Species` (`dog,cat,bird,fish,rodent,reptile`) vs shelter `AnimalType`
  (`dog,cat,bird,rabbit,reptile,other`).
- **Ambiguity:** `rodent` vs `rabbit`+`other` — different taxonomies for the same concept.
- **Why unconfirmable:** no backend; both are frontend enums.
- **Evidence:** `src/types/product.ts:12`, `pet.ts:8`, `shelter.ts:18`; [enums.md §4](schemas/enums.md).
- **Recommendation:** unify into one `Species` enum or document the shelter `byType` breakdown as a
  separate display taxonomy. Owner decision — do not silently merge.

### OQ-UPLOAD-1 — Image upload flow and content types
- **Module/feature:** Media — listing/article images.
- **UI location:** `LocalImagePicker` (`listing-form.tsx:35`) — `accept="image/*"`, ≤5 MB, `blob:`
  preview stripped before persistence.
- **Ambiguity:** no server upload exists. Wire `uploadInputSchema.contentType` is narrower
  (`image/jpeg|png|webp`) than the picker's `image/*`. Presigned vs multipart, single vs multiple,
  separate vs combined-with-entity ops are undecided.
- **Why unconfirmable:** no upload service; previews are client-only blobs.
- **Evidence:** `listing-form.tsx LocalImagePicker`; `schemas.ts uploadSchema/uploadInputSchema`;
  [media.md](endpoints/media.md).
- **Recommendation:** define the upload flow (presigned PUT recommended), allowed content types
  (reconcile `image/*` vs jpeg/png/webp), max size/count, and how `/media/` paths are returned and
  referenced by entities.

### OQ-SHOP-1 — Shopping snapshots vs ids; server sync
- **Module/feature:** Shopping — favorites/cart/adoption.
- **UI location:** `/Favorites`, `/Cart`, `/Adoption`; `shopping/store.ts` (zustand+localStorage).
- **Ambiguity:** the client stores rich `CardSnapshot`s; wire DTOs store ids only. Sync strategy
  (projection vs batch-refetch vs client-only), composite keys, cart `version`/concurrency, stock/price
  revalidation, anonymous→auth merge are undecided.
- **Why unconfirmable:** the sync/merge contract is a business backend decision; the session now
  exists (authentication is implemented — [final-auth-system/](final-auth-system/README.md)) but no
  business backend consumes it.
- **Evidence:** `shopping/model.ts`, `store.ts`; `schemas.ts favoriteSchema/cartLineSchema/adoptionSchema`;
  [shopping.md §5](endpoints/shopping.md), [shopping-local.md](workflows/shopping-local.md).
- **Recommendation:** decide the sync strategy now that a session exists (authentication is
  implemented — [final-auth-system/](final-auth-system/README.md)). If syncing, return projections or
  support batch refetch; re-validate price/stock server-side; define merge on sign-in.

### OQ-REPORT-1 — Report shape and note minimum
- **Module/feature:** Moderation/Engagement — report submission and decision.
- **UI location:** `ReportButton` modal; `/admin/moderation` decision form.
- **Ambiguity:** UI `DemoReport` is nested (`target{targetType,targetId,targetTitle,contentSnapshot,
  parentEntityId}`, `reporterName`, `assignedModerator`, `decidedAt`); wire `reportSchema` is flat and
  lacks those fields. Decision **note minimum is 5 (demo/UI) vs 1 (wire)**.
- **Why unconfirmable:** no backend; the demo store is the only implementation.
- **Evidence:** `demo-repository.ts addDemoReport:462/resolveDemoReport:500`; `report/schemas.ts`;
  `schemas.ts reportSchema`; [moderation.md §7](endpoints/moderation.md), [engagement.md §5](endpoints/engagement.md).
- **Recommendation:** adopt the nested report shape (or map flat→nested at the boundary); pick one note
  minimum (recommend ≥5 to match the UI). Return `targetTitle/contentSnapshot` for the queue.

### OQ-IDEMP-1 — Idempotency, concurrency, and result→HTTP mapping
- **Module/feature:** cross-cutting — all mutations.
- **UI location:** order/payout transitions, payout request, moderation decisions, listing CRUD.
- **Ambiguity:** no `version`/`If-Match`/idempotency keys. `MutationResult` reason→HTTP is proposed
  (`invalidTransition→409`, `insufficientFunds→409/422`, `unsupported→400/409/422`) — not fixed.
  Concurrent payout requests could over-draw.
- **Why unconfirmable:** no backend; the demo is single-threaded in-memory.
- **Evidence:** `demo-repository.ts MutationResult:310`, `requestPayout:379`, `updatePayoutStatus:352`;
  [ERROR_HANDLING.md](ERROR_HANDLING.md), [responses.md §3.3](schemas/responses.md).
- **Recommendation:** define idempotency/concurrency (optimistic locking or serialized transactions),
  and fix the reason→HTTP map (recommend `invalidTransition→409`, `insufficientFunds→409`,
  `unsupported→422`).

### OQ-DATE-1 — Timestamp formats and transition timestamps
- **Module/feature:** cross-cutting — dates, order/payout lifecycle, blog Jalali dates.
- **UI location:** order `completedAt/cancelledAt/refundedAt`; payout `requestedAt/decidedAt/paidAt`;
  comment/QA `date` (Jalali display); `DEMO_ANCHOR` deterministic clock.
- **Ambiguity:** wire lifecycle (`createdAt/updatedAt`) lacks the transition timestamps the UI needs.
  Display dates are Jalali (fa) via `formatDate`; wire timestamps are ISO. The demo clock is anchored
  (`2026-10-22`), not real time.
- **Why unconfirmable:** no backend; timestamps are demo-seeded.
- **Evidence:** `domain/time.ts DEMO_ANCHOR`; `dashboard/types.ts DemoOrder/DemoPayout`; `lib/date.ts`;
  `schemas.ts lifecycle`; [COMMON_CONVENTIONS.md §4](COMMON_CONVENTIONS.md).
- **Recommendation:** persist all transition timestamps as ISO 8601 UTC; return them in the wire DTO.
  Keep Jalali as a **display** concern (client), not a wire format.

### OQ-MONEY-2 — Toman precision, hold, commission rounding
- **Module/feature:** Finance — money math.
- **UI location:** `domain/money.ts` (`commissionFor`, `orderFinancials`), `MONEY_HOLD_DAYS = 7`.
- **Ambiguity:** integer Toman, commission in basis points (800=8%, max 10000), 7-day hold. Rounding
  rule for commission (BigInt/integer division) and refund commission reversal must be specified.
- **Why unconfirmable:** no backend; the math is client-derived.
- **Evidence:** `domain/money.ts`, `domain/finance.ts`; `schemas.ts money/commissionRateBps`;
  [finance.md](endpoints/finance.md), [COMMON_CONVENTIONS.md §3](COMMON_CONVENTIONS.md).
- **Recommendation:** specify integer-Toman arithmetic, commission rounding (floor/round), the 7-day
  hold, and refund-commission reversal so server and client derive identical ledger entries.

---

## Minor

### OQ-SHELTER-STATUS — Shelter status enum (2 vs 4)
- **Module/feature:** Shelters. **UI:** `ShelterStatus` = `active|temporarily_closed|full|inactive`
  (`shelter.ts:3`); wire `shelterSchema.status` = `active|inactive`.
- **Ambiguity:** the UI renders `temporarily_closed`/`full`; the wire cannot.
- **Why unconfirmable:** no backend. **Evidence:** `shelter.ts:3`; `schemas.ts shelterSchema`;
  [enums.md §4](schemas/enums.md).
- **Recommendation:** use the 4-value UI enum.

### OQ-SHELTER-VERIFY — Shelter verification enum (3 vs 4)
- **Module/feature:** Shelters. **UI:** `VerificationStatus` = `verified|pending|unverified`
  (`shelter.ts:9`); wire adds `rejected` (4).
- **Ambiguity:** is `rejected` a real state? The UI never renders it.
- **Why unconfirmable:** no backend. **Evidence:** `shelter.ts:9`; `schemas.ts shelterSchema`;
  [enums.md §4](schemas/enums.md).
- **Recommendation:** decide whether `rejected` exists; if so, add UI handling; else drop from wire.

### OQ-SHELTER-ADOPTION-STATUS — Adoption status name collision
- **Module/feature:** Shelters/Pets/Shopping. **UI:** shelter `AdoptionStatus` (3:
  `available|pending|adopted`, `shelter.ts:28`) vs pet `AdoptionStatus` (6, `pet.ts:140`) vs saved-list
  status (reuses pet 6).
- **Ambiguity:** same enum name, different value sets.
- **Why unconfirmable:** no backend. **Evidence:** `shelter.ts:28`, `pet.ts:140`, `shopping/model.ts`;
  [enums.md §4,§8](schemas/enums.md).
- **Recommendation:** rename one (e.g. `ShelterAnimalAdoptionStatus`) to avoid collision.

### OQ-GENDER — Gender enum (unknown)
- **Module/feature:** Pets/Shelters. **UI:** `PetGender` = `male|female` (`pet.ts:16`); shelter
  `AnimalGender` adds `unknown` (`shelter.ts:26`). Pet form offers only female/male.
- **Ambiguity:** unify with optional `unknown` or keep distinct?
- **Why unconfirmable:** no backend. **Evidence:** `pet.ts:16`, `shelter.ts:26`, `listing-form.tsx:230`;
  [enums.md §3](schemas/enums.md).
- **Recommendation:** pets `male|female`; shelter animals may be `unknown`. Keep distinct or unify with
  `unknown` optional — owner decision.

### OQ-BLOG-STATUS — Article status (scheduled)
- **Module/feature:** Blog. **UI:** storefront `BlogPostStatus` adds `scheduled`; admin `ArticleStatus`
  and wire = `draft|published|archived`.
- **Ambiguity:** is `scheduled` a real state (future publish)?
- **Why unconfirmable:** no backend; the admin editor has no scheduling UI.
- **Evidence:** `views/Blog/blog-post-details/types.ts`; `dashboard/types.ts:128`; `schemas.ts
  articleSchema`; [enums.md §5](schemas/enums.md).
- **Recommendation:** decide whether to support scheduled publishing; if not, drop `scheduled` from the
  storefront type or map it to `draft`.

### OQ-BLOG-TAGS — Tags string vs array
- **Module/feature:** Blog — admin editor. **UI:** `articleDraftSchema.tags` is a **string**
  (comma/space-separated); wire `articleInputSchema.tags` is an **array**; `saveArticle` splits/dedups.
- **Ambiguity:** canonical tag representation and separator.
- **Why unconfirmable:** no backend. **Evidence:** `dashboard/schemas.ts articleDraftSchema`;
  `demo-repository.saveArticle`; `schemas.ts articleInputSchema`; [blog.md §5](endpoints/blog.md).
- **Recommendation:** wire = array of strings (or tag objects for the storefront); the editor splits the
  input string. Document the separator.

### OQ-REPORT-TYPE — blog token (blog-post vs blog)
- **Module/feature:** Moderation/Shopping. **UI:** report `targetType` uses `blog-post`; favorite
  `type` uses `blog`; content key maps `blog-post→article:`.
- **Ambiguity:** three tokens for the same concept.
- **Why unconfirmable:** no backend. **Evidence:** `report/types.ts`; `shopping/model.ts`;
  `demo-repository.ts reportContentTargets`; [enums.md §7](schemas/enums.md), [moderation.md §7](endpoints/moderation.md).
- **Recommendation:** pick one canonical token (`blog` or `blog-post`) across reporting/favorites;
  document the content-key mapping (`article:`).

### OQ-AUDIT-ACTOR — Actor label vs id
- **Module/feature:** Activity/Moderation. **UI:** `DemoAuditEntry.actor` and `assignedModerator` are
  **name strings** (`admin|provider|visitor`); wire `auditSchema.actorId`/`assignedModeratorId` are ids.
- **Ambiguity:** return an actor id (+ derived label) or a label?
- **Why unconfirmable:** no backend; the demo has no real users.
- **Evidence:** `dashboard/types.ts DemoAuditEntry`; `demo-repository.ts assignDemoReport:482`;
  `schemas.ts auditSchema`; [activity.md §2](endpoints/activity.md), [enums.md §10](schemas/enums.md).
- **Recommendation:** return `actorId` + role/label; the UI renders the label. Map demo labels to ids
  against the implemented identity system (NextAuth — [final-auth-system/](final-auth-system/README.md)).

### OQ-COMMENT-1 — Comment shape (rich vs minimal)
- **Module/feature:** Engagement — comments. **UI:** `CommentsType {id, profileName, profileImage, text,
  date (Jalali), likes, disLikes, rate, isBuyer}` (`Comments.ts:2`); wire `commentSchema {text, rating,
  authorName, lifecycle}`.
- **Ambiguity:** the wire lacks avatar/votes/buyer badge/localized date; `rate` vs `rating`,
  `profileName` vs `authorName`. **Creation is inert** (disabled form).
- **Why unconfirmable:** no backend; the comment form is inert (`CommentForm.tsx`).
- **Evidence:** `src/data/Comments.ts:2`; `schemas.ts commentSchema`; [engagement.md §1–§2](endpoints/engagement.md),
  [entities.md §8](schemas/entities.md).
- **Recommendation:** return the rich comment shape for display; decide the creation contract (the UI
  has no working write path). Reconcile field names.

### OQ-QA-1 — Q&A multiple answers vs single wire answer
- **Module/feature:** Engagement — questions/answers. **UI:** `QAItem {id, question, answers: Answers[]}`
  (multiple, each with profileName/profileImage/text/date/likes/disLikes) (`qa-mock.ts:2,11`); wire
  `questionSchema {text, authorName, answer: string|null}` (single). `getQAItems()` returns **all** items
  (no per-entity filter) though the proposed path is `/content/{type}/{id}/questions`.
- **Ambiguity:** single vs multiple answers; per-entity filtering; answer metadata. **Forms are inert.**
- **Why unconfirmable:** no backend; QA forms are inert (`QAForm.tsx`, `QAAnswerForm.tsx`).
- **Evidence:** `src/data/qa-mock.ts:2,11`; `lib/qa/index.ts getQAItems`; `schemas.ts questionSchema`;
  [engagement.md §3–§4](endpoints/engagement.md), [entities.md §8](schemas/entities.md).
- **Recommendation:** model multiple answers with author/vote metadata; add per-entity filtering;
  define creation/answer writes (no working UI path today).

### OQ-I18N-1 — Localization of wire content
- **Module/feature:** cross-cutting — fa/en content, Jalali dates, currency labels.
- **UI location:** every route is locale-prefixed; `formatDate` (Jalali fa), `formatPrice` (Toman),
  `joinList` (fa/en).
- **Ambiguity:** does the backend return localized content (per-locale fields) or raw data the client
  localizes? Dates are ISO on the wire, Jalali on display; money is integer Toman on the wire, formatted
  strings on display.
- **Why unconfirmable:** no backend; all content is single-locale mock data.
- **Evidence:** `i18n/request.ts` (timeZone Asia/Tehran, IRR/integer formats); `lib/date.ts`,
  `lib/number.ts`; [COMMON_CONVENTIONS.md](COMMON_CONVENTIONS.md).
- **Recommendation:** return raw ISO timestamps + integer Toman + locale-neutral content; the client
  localizes display. If multilingual content is needed, define per-locale fields explicitly (owner
  decision).

---

## Resolution posture

These questions are **not hidden** and the specification is **not labeled complete** while they remain
open. Each is referenced inline by the relevant endpoint/schema/workflow doc and inventoried in
[COVERAGE_MATRIX.md](COVERAGE_MATRIX.md). The backend implementer must resolve the **Critical** items
before the corresponding UI can be populated; **Major** items before the relevant flow is wired;
**Minor** items are naming/enum polish that can follow. No frontend semantics were changed to make these
disappear. The decision-ready register derived from this list is
[BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md). OQ-AUTH-1 was retired on 2026-11-26 when
authentication was implemented (see its entry in the Critical section above).