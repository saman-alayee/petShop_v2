# Backend Open Questions — Decision-Ready Register

Specific, answerable questions the backend owner must decide before the business API can be
implemented. This file is the **working register**; [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) remains the
full analysis (35 entries after the auth question was retired). Every entry here is a **decision**, not
a documentation gap that more frontend reading can close.

> **Scope.** Business APIs only. Authentication, sessions, cookies/tokens, credentials, OTP, recovery,
> and reset are **out of scope** and are documented by the finalized auth set in
> [`final-auth-system/`](final-auth-system/). Nothing here redesigns authentication. Where a business
> operation requires a signed-in user, that is stated as an assumption only.

> **No backend exists.** Paths and shapes come from fetcher TODOs, form schemas, rendered fields, and
> demo-repository mutations. Nothing in this file is an implemented contract.

## How to use this register

- **Part A** — questions discovered by the 2026-11-24 audit (BQ-01…BQ-12), plus **BQ-13** added by the
  2026-11-28 re-audit; not covered by the existing OQ ids. Severity tags follow the legend below:
  **1 critical / 7 major / 5 minor** (13 total).
- **Part B** — the blocking contract decisions consolidated from
  [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md), restated in answerable form.
- **Part C** — the remaining tracked OQs, one line each, linked to the full analysis.

Answer format: append a row to the [Resolution log](#resolution-log) with the decision, date, and the
document(s) updated. Do not answer a question by editing `src/` alone — the contract docs and this
register must move together.

**Severity:** **Critical** = a core flow or the response shape is undefined; **Major** = a structural
choice that will be expensive to reverse; **Minor** = naming, scope, or implementation-location choice.

---

## Part A — New questions found in this audit

### BQ-01 — Is `/admin/moderation?report={id}` a supported deep link? (**Major**)

- **Module:** Moderation / Activity.
- **Page / component:** `/admin/activity` (timeline), `/admin/moderation`
  (`features/dashboard/components/moderation-center.tsx`), activity derivation
  (`features/dashboard/domain/selectors.ts:549-550`).
- **Operation:** `activityFeed` → `adminGetReport` (proposed `GET /admin/reports/{id}`).
- **Unknown:** the activity feed generates `href: /admin/moderation?report={id}` for report events, but
  the moderation center has **no query-parameter consumer** (no `useSearchParams`; filters and selection
  are `useState`). Does the queue need to open/scroll to a report from this link, or should the link be
  removed/retargeted?
- **Why it matters:** either a documented report-detail route stays permanently unconsumed, or the
  backend must support a queue-detail read that the UI does not yet call. Today the link silently lands
  on the unfiltered queue.
- **Evidence:** `src/features/dashboard/domain/selectors.ts:549-550` (href generated);
  `src/features/dashboard/components/moderation-center.tsx:185-187` (local filter state only);
  [endpoints/moderation.md §2](endpoints/moderation.md) previously claimed the parameter was Confirmed.
- **Exact question:** Should `/admin/moderation` accept `?report={id}` (open that report, keep the queue
  context) — yes/no? If yes, is the report read `GET /admin/reports/{id}` or a client-side selection over
  the already-loaded queue?
- **API impact:** decides whether `adminGetReport` is a required endpoint or should be removed from the
  proposed inventory; defines the only deep-link query contract in the admin panel.

### BQ-02 — How are "related" products and posts selected? (**Major**)

- **Module:** Products / Blog.
- **Page / component:** `/Products/[id]` related section; `/Blog/[id]` related posts
  (`views/Blog/blog-post-details`).
- **Operation:** `getRelatedProducts(id, limit)` (proposed `GET /products/{id}/related`); blog related
  posts are embedded in `BlogPost.relatedPosts`.
- **Unknown:** the product fetcher **ignores the `id`** and returns a static mock list
  (`mockRelatedProducts`); the domain has no relation edges (no tags, no “same category” rule, no
  manual curation). For blog, related posts are a hardcoded array inside the article mock. What is the
  selection rule and is it computed server-side?
- **Why it matters:** the endpoint path is documented, but its result is currently unrelated to the
  requested product. A backend cannot implement a deterministic “related” list without a rule.
- **Evidence:** `src/lib/api/products.ts:33-39` (id unused; TODO path);
  `src/data/product.mock.ts:172` (`mockRelatedProducts`); `src/data/blog-post.mock.ts` (`relatedPosts`).
- **Exact question:** Should related items be (a) same category/species/brand + fallback, (b) manually
  curated per entity, or (c) client-selected from a recommendation service? For blog, same category +
  recency? State the fallback when fewer than the requested limit exist.
- **API impact:** adds query params or a curation field; determines whether related data is embedded or
  a separate read; affects cache keys and response stability.

### BQ-03 — What makes a pet “featured”? (**Major**)

- **Module:** Pets / Landing.
- **Page / component:** **none today (Confirmed)** — `getFeaturedPets` is exported (`pets.ts:50`) but
  has **no UI consumer**; the landing pet preview (`views/landing/sections/PetPreview.tsx`) and hub
  carousels render `getPetCards()` (`catalogs.ts:393`), not `getFeaturedPets`.
- **Operation:** `getFeaturedPets(limit = 8)` — fetcher TODO `GET /pets?featured=true&limit=`
  (exported but unused — [pets.md §3](endpoints/pets.md)).
- **Unknown:** there is **no `featured` field** in the domain `PetDetails` or in the wire `petSchema`;
  the mock simply returns the first N records. Is “featured” a curated flag, a paid placement, a
  recency/quality score, or just the newest N?
- **Why it matters:** the landing section is the first content a visitor sees; a backend must know how
  to rank/select it. The current `featured=true` parameter is inferred from a comment only.
- **Evidence:** `src/lib/api/pets.ts:49-53` (`allPetMocks.slice(0, limit)`);
  `src/types/pet.ts` (no featured field); `src/lib/api/schemas.ts` `petSchema`.
- **Exact question:** Which field/rule selects featured pets, and who can set it (admin, paid flag,
  automatic)? If automatic, what is the ranking window and tie-break?
- **API impact:** adds a persisted `featured`/`featuredUntil` field or a ranking rule; changes the list
  response ordering contract; may add an admin curation action (not present in the UI today).

### BQ-04 — Is newsletter subscription in scope, and what is its contract? (**Minor**)

- **Module:** Landing / Engagement (marketing).
- **Page / component:** `/` → `Newsletter` (`src/views/landing/sections/Newsletter.tsx`).
- **Operation:** none — the email input and Subscribe button are rendered **disabled** with an honest
  “unavailable” status; no endpoint, DTO, or doc entry exists.
- **Unknown:** is email subscription a product requirement? If yes: single opt-in or double opt-in,
  consent text/record, duplicate handling, unsubscribe, and whether the address is stored by this
  backend or an external marketing provider.
- **Why it matters:** this is a user-facing data-collection form that is currently inert. Either it is
  explicitly out of scope (and should not be presented as a future API), or it is a missing operation
  with privacy/compliance obligations.
- **Evidence:** `src/views/landing/sections/Newsletter.tsx:22-48` (disabled button, `role="status"`,
  comment explaining the honest-unavailable pattern); no `newsletter`/`subscribe` service exists in
  `src/lib`.
- **Exact question:** Should the business API accept newsletter subscriptions? If yes, is the backend
  the system of record, and is double opt-in required? If no, should the form be removed rather than
  left permanently disabled?
- **API impact:** if yes, adds `POST /newsletter/subscriptions` (and confirm/unsubscribe), a consent
  record, and rate limiting; if no, no endpoint and the UI section is marked intentionally inert.

### BQ-05 — Are landing category tiles backend-managed content? (**Minor**)

- **Module:** Categories / Landing.
- **Page / component:** `/` → product category tiles
  (`components/common/products-category/index.tsx`) and pet category tiles
  (`components/common/pet-category/index.tsx`).
- **Operation:** counts come from `getProductSpeciesCategories()`; tile `title` / `description` /
  `imageSrc` come from the hardcoded `src/data/Categories.ts`.
- **Unknown:** the wire `Category` is `{ id, slug, name, count }` — no description, image, or ordering.
  Are the tiles purely static marketing copy (safe to keep in the client), or must an editor manage
  their copy/images/order through the backend?
- **Why it matters:** if they are managed, the documented category contract is incomplete; if they are
  static, the direct `@/data` import is a deliberate exception that should be recorded as such.
- **Evidence:** `src/components/common/products-category/index.tsx:4,13-15`;
  `src/components/common/pet-category/index.tsx:3`; `src/data/Categories.ts`;
  `src/lib/api/schemas.ts` (`Category` strict object); [categories.md](endpoints/categories.md).
- **Exact question:** Are the product/pet category tiles static presentation or managed content? If
  managed, where do copy, image, and display order live?
- **API impact:** either extends `Category` (name/description/image/order) or records the tiles as a
  documented static exception; affects OQ-FACET-1’s “managed taxonomy vs derived facets” decision.

### BQ-06 — Does the listing API accept a gallery, or only one image? (**Major**)

- **Module:** Products / Pets / Shelters / Media.
- **Page / component:** `listing-form.tsx` create/edit; `LocalImagePicker`.
- **Operation:** `meCreate/UpdateProduct`, `meCreate/UpdatePet`, `adminCreate/UpdateShelter` (+
  `createUpload`).
- **Unknown:** the domain aggregates carry galleries — product `images: string[]`, pet
  `images[{id,src,alt,isPrimary}]`, shelter `media.gallery[]` — but the forms expose **one** image
  field (`image` / `coverImage`) and the save logic writes a one-element array or shifts the existing
  list. Is the create/update payload expected to carry the full gallery, a single primary image, or a
  separate attach/remove-media operation?
- **Why it matters:** a backend that accepts only the documented single `image` cannot populate the
  detail galleries, and a backend that requires the full gallery will reject the current form payload.
- **Evidence:** `src/features/dashboard/components/listing-form.tsx:101,132,140,187`;
  `src/features/dashboard/schemas.ts` (`image`, `coverImage`);
  `src/types/product.ts` / `src/types/pet.ts` / `src/types/shelter.ts` (galleries).
- **Exact question:** What is the canonical write contract for multi-image entities: (a) full ordered
  gallery in the entity create/update, (b) primary image in the entity plus separate media attach/remove
  calls, or (c) server-managed gallery edited outside this form?
- **API impact:** changes request DTOs and validation (count/order/primary flag), and whether
  `POST /media/uploads` is a prerequisite for every entity write.

### BQ-07 — Who owns a listing created by an admin, and how is a shelter linked to an operator? (**Critical**)

- **Module:** Products / Pets / Shelters / Providers (business ownership).
- **Page / component:** `/admin/{products|pets|shelters}/new`, `/dashboard/{products|pets}/new`,
  provider workspace switcher.
- **Operation:** `adminCreate*`, `meCreate*`, ownership reads.
- **Unknown:** the demo assigns `seller.id = provider.id` for provider-created products and pet sale
  listings, but uses the literal `"platform"` for **admin-created** records. Shelters have **no owner
  field at all**; the `shelter_operator` workspace only works because the demo assumes
  `provider.id === shelter.id`. If an admin creates a shelter, no operator is linked. What is the
  server-side ownership model, and how is an owner assigned/transferred?
- **Why it matters:** ownership is the basis of every `/me` read/write and of panel authorization. A
  misassigned or absent owner either leaks records or makes them unmanageable. Client-supplied owner
  ids must never be trusted.
- **Evidence:** `src/features/dashboard/components/listing-form.tsx:132` (product seller id),
  `:150` (pet sale seller id), `:162` (adoption shelter looked up by `provider.id`);
  `src/features/dashboard/domain/ownership.ts:8-25` (`provider.id === seller.id` /
  `adoption.shelter.id` / `shelterId`); `src/features/dashboard/data/demo-repository.ts:217-218`
  (scoping by `sellerId`).
- **Exact question:** On create, should the server derive the owner from the authenticated workspace and
  ignore any owner in the body? For admin-created records, is the owner the platform, a selected
  provider, or unassigned until transferred? Is a shelter linked to an operator by
  `shelter.id === provider.id`, or by a separate membership/ownership record?
- **API impact:** adds an owner/membership field or join record, an admin assign/transfer operation, and
  mandatory server-side ownership checks; changes create DTOs and every `/me` list/detail filter.

### BQ-08 — How does a user discover and select a provider workspace? (**Major**)

- **Module:** Providers / Dashboard shell (business workspace membership).
- **Page / component:** `dashboard-shell.tsx` workspace `<select>`.
- **Operation:** `selectDemoProvider` (client-only); no proposed wire endpoint.
- **Unknown:** the demo derives workspaces from listing records (`demoProviderRecords()`) and persists a
  `${kind}:${id}` key in `localStorage`. In a real system, how does the client obtain the list of
  workspaces the signed-in user may act as, and how is the active workspace communicated per request
  (path, header, or server-side default)?
- **Why it matters:** every `/me` operation is scoped by provider. Without a workspace-list contract,
  the shell cannot render the switcher and the client cannot know which `providerId` is legal.
- **Evidence:** `src/features/dashboard/data/demo-repository.ts:189-208` (`demoProviderRecords`,
  `selectDemoProvider`); `src/features/dashboard/components/dashboard-shell.tsx` (select);
  [endpoints/providers.md §4](endpoints/providers.md) (client concern).
- **Exact question:** Should the business API expose `GET /me/workspaces` (id, kind, display name,
  role) — and is the active workspace selected client-side then enforced server-side, or fixed per
  session? How is a shelter operator’s workspace linked to its shelter (see BQ-07)?
- **API impact:** adds a workspace-list read (and possibly a workspace header/param); without it the
  provider panel has no trustworthy provider identity input. This is business membership, not the
  authentication mechanism.

### BQ-09 — Are listing counters and review counts server-maintained? (**Major**)

- **Module:** Products / Pets / Analytics.
- **Page / component:** listing detail counters (`viewCount`, `favoriteCount`, `inquiryCount`,
  `shareCount`), seller `reviewCount`, provider analytics “views/favorites/inquiries”.
- **Operation:** none — counters are seeded mock values and read by
  `domain/selectors.ts`; no write path exists.
- **Unknown:** does the backend own these counters (increment on view/favorite/inquiry/share), are they
  derived from events, or are they display-only mock fields? Are review counts derived from comments or
  independent?
- **Why it matters:** analytics KPIs and provider dashboards display these numbers; if they are never
  incremented, the dashboards are static fiction. Server-side counting also needs deduplication and
  privacy rules.
- **Evidence:** `src/data/pet-listing.mock.ts:358-361,647-650,798-801` (seeded counters);
  `src/features/dashboard/domain/selectors.ts:388-390,464-465` (read-only aggregation);
  `src/features/dashboard/components/listing-form.tsx:153,176` (new records set all counters to `0`);
  no increment call in `src/`.
- **Exact question:** Which counters are authoritative server-side, what event increments each, and what
  deduplication/window applies (e.g. one view per visitor per day)? Are ratings/review counts derived
  from comment records or stored separately (see OQ-PRODUCT-1)?
- **API impact:** response fields plus one or more event/ingest operations (or a documented read-only
  projection); affects analytics freshness and the meaning of the KPI definitions in
  [analytics.md](endpoints/analytics.md).

### BQ-10 — Is `/admin/users` a user directory or a provider registry? (**Minor**)

- **Module:** Providers / Admin.
- **Page / component:** `/admin/users` → `ProvidersList`
  (`features/dashboard/components/management-list.tsx:53-57`).
- **Operation:** `adminListProviders` (proposed `GET /admin/providers`).
- **Unknown:** the route is named “users” and the heading is “users”, but the page renders **provider
  workspaces derived from listings** (seller / pet lister / shelter operator) with a “demo record”
  badge — no user entity, no roles, no account status, no CRUD. Should the backend expose
  `/admin/users`, `/admin/providers`, or both?
- **Why it matters:** the documented endpoint path (`/admin/providers`) does not match the page path
  (`/admin/users`). A backend implementer could build the wrong resource, and a future user-management
  requirement is invisible in the current UI.
- **Evidence:** `src/app/[locale]/(dashboard)/admin/[section]/page.tsx:9` (users → `ProvidersList`);
  `src/features/dashboard/components/management-list.tsx:53-57`;
  [endpoints/providers.md §1](endpoints/providers.md).
- **Exact question:** Is the page intentionally a read-only provider registry (and should the route/API
  be named accordingly), or is user-account administration a planned requirement that the current UI
  does not yet expose?
- **API impact:** endpoint naming/scope (`/admin/providers` vs `/admin/users`) and whether a user
  resource (list/detail/suspend/role) must be added — the current UI provides no evidence for one.

### BQ-11 — How is a report assigned to a moderator? (**Minor**)

- **Module:** Moderation.
- **Page / component:** `/admin/moderation` report card assign action.
- **Operation:** `assignReport` (`PUT /admin/reports/{id}/assignment`).
- **Unknown:** the demo uses a constant name string (`moderator = "admin"`) and there is no moderator
  directory, no “assign to me” semantics, and no way to choose a different moderator in the UI. Is
  assignment always self-assignment, or must the backend support choosing from a moderator list?
- **Why it matters:** `ReportAssignment = { moderatorId }` implies a selectable id, but the UI offers
  no selection. Either the DTO is over-specified or a directory/read operation is missing.
- **Evidence:** `src/features/dashboard/data/demo-repository.ts:482,491,504,521` (default `"admin"`);
  `src/features/dashboard/components/moderation-center.tsx` (single assign button);
  [endpoints/moderation.md §3](endpoints/moderation.md), OQ-AUDIT-ACTOR.
- **Exact question:** Is assignment always “assign to the current moderator” (server derives the actor),
  or must the client send a chosen moderator id? If the latter, where does the moderator list come from?
- **API impact:** either removes `moderatorId` from the request (server-derived) or adds a moderator
  directory read; affects the audit actor contract (OQ-AUDIT-ACTOR).

### BQ-12 — Must report CSV export move to the server? (**Minor**)

- **Module:** Moderation / Reporting.
- **Page / component:** `/admin/reports` → Export CSV.
- **Operation:** `exportReportsCsv` (proposed `GET /admin/analytics/export` in
  [analytics.md §3](endpoints/analytics.md); client-side today).
- **Unknown:** the current export builds a `Blob` in the browser from the already-loaded, filtered rows
  (BOM + formula-injection escaping). Is a server export required for large datasets/audit fidelity, or
  is client export the intended contract?
- **Why it matters:** server export changes the pagination/filter contract (export must apply filters
  without paging), the escaping responsibility, and the audit trail of who exported what.
- **Evidence:** `src/features/dashboard/components/report-center.tsx:30-37,53`;
  `src/features/dashboard/data/reports.ts` (`reportCsv`);
  [endpoints/moderation.md §1](endpoints/moderation.md), [analytics.md §3](endpoints/analytics.md).
- **Exact question:** Keep CSV generation client-side, or add a server export endpoint? If server-side,
  must it apply the same filters, stream large results, and record an audit entry?
- **API impact:** adds/removes a server export endpoint (canonical proposed path
  `GET /admin/analytics/export`, [analytics.md §3](endpoints/analytics.md); the resource path is
  undecided — also written `/admin/reports/export` in the 2026-11-24 inventory); defines filter
  semantics, streaming, and audit requirements.

### BQ-13 — Are pet purchase and contact-seller actions in scope? (**Minor**)

- **Module:** Pets / Shopping (storefront).
- **Page / component:** `/Pets/[id]` sale purchase card
  (`components/common/purchase-card/pet-sale-card/PetSaleCard.tsx:56-62`), mobile sticky CTA
  (`components/common/purchase-card/MobileStickyCTA.tsx:17-24`), adoption contact
  (`PetAdoptionCard.tsx:164`).
- **Operation:** none — the sale "purchase" button and the "contact seller / message" actions render
  **disabled** with honest unavailable notices (`sale.purchaseUnavailable`, `seller.messageUnavailable`);
  no endpoint, DTO, or doc entry exists.
- **Unknown:** is buying a pet or contacting a seller a product requirement? Commercial pet checkout and
  adoption-application processing are **explicitly out of scope** (AGENTS.md §19.14). Contact/inquiry
  scope is undecided.
- **Why it matters:** these are user-facing CTAs currently inert. Either they are explicitly out of
  scope (and should not be presented as a future API), or they are missing operations. The listing
  `inquiryCount` counter (**BQ-09**) implies inquiries may eventually exist.
- **Evidence:** `PetSaleCard.tsx:56-62` (disabled `Button`, no `onClick`); `MobileStickyCTA.tsx:17-24`;
  `PetAdoptionCard.tsx:164`; message keys `sale.purchaseUnavailable` / `seller.messageUnavailable`.
- **Exact question:** Should the business API support pet purchase or seller contact/inquiry? If
  purchase stays out of scope, should the CTA be removed rather than left permanently disabled? If
  contact is in scope, what is the inquiry contract and how does it increment `inquiryCount` (BQ-09)?
- **API impact:** if contact is in scope, adds an inquiry/message operation (e.g.
  `POST /pets/{id}/inquiries`) and counter ingest; if out of scope, no endpoint and the CTAs are marked
  intentionally inert. Purchase remains out of scope per the owner rule.

---

## Part B — Blocking decisions consolidated from OPEN_QUESTIONS.md

These are the same decisions as the Critical OQs, restated so an owner can answer them without reading
the full analysis. The linked entry remains authoritative for detail.

### CQ-01 — Product detail response shape (← OQ-PRODUCT-1)

- **Module:** Products. **Page / component:** `/Products/[id]`, purchase card, gallery, variants, specs.
- **Operation:** `getProduct` (`GET /products/{id}`).
- **Unknown:** return the rich `PetFoodProduct` aggregate (brand/category objects, petTarget, food,
  origin, specifications, variant package/shipping, badges, rating distribution, embedded QA/comments)
  or the flat wire `productSchema`?
- **Why it matters:** the flat DTO cannot render the page; the demo hides this by cloning
  `productMock`.
- **Evidence:** `src/types/product.ts`; `src/lib/api/schemas.ts` `productSchema`;
  `src/lib/api/products.ts`; [DATA_MODEL.md §4.1](DATA_MODEL.md).
- **Exact question:** Is the rich aggregate the canonical detail response (recommended), and are
  rating/QA/comments embedded or fetched separately?
- **API impact:** fixes the product detail contract and whether engagement reads are separate.

### CQ-02 — Pet detail response shape (← OQ-PET-1)

- **Module:** Pets. **Page / component:** `/Pets/[id]`, `/Shelters/PetDetail/[id]`.
- **Operation:** `getPetDetails` (`GET /pets/{id}`).
- **Unknown:** return the nested `PetDetails` (pet identity/health/temperament/environment/feeding/
  care/pedigree/documents/verification + kind-discriminated sale/adoption) or the flat `petSchema`?
- **Why it matters:** the page cannot render without the nested groups and listing counters.
- **Evidence:** `src/types/pet.ts`; `src/lib/api/schemas.ts` `petSchema`;
  `src/lib/api/pets.ts` (matches pet id or listing slug).
- **Exact question:** Is the nested aggregate canonical, and are animal and listing separate joined
  records with distinct ids/slugs?
- **API impact:** fixes the pet detail contract and the identifier model.

### CQ-03 — Shelter detail response shape (← OQ-SHELTER-1)

- **Module:** Shelters. **Page / component:** `/Shelters/[id]`.
- **Operation:** `getShelter` (`GET /shelters/{id}`).
- **Unknown:** return the full `ShelterDetail` (media gallery, description groups, contact, location,
  hours, statistics, animals-by-type, services, adoption, donation, facilities, team, social,
  verification, SEO, rating) or the flat `shelterSchema`?
- **Why it matters:** the detail page renders 20+ sub-groups; the flat DTO cannot populate them.
- **Evidence:** `src/types/shelter.ts`; `src/lib/api/schemas.ts` `shelterSchema`;
  `src/lib/api/shelters.ts`.
- **Exact question:** Is the full aggregate canonical, and which sub-groups are persisted vs derived
  (e.g. statistics/animals from hosted listings)?
- **API impact:** fixes the shelter detail contract; may remove redundant stored counters.

### CQ-04 — One canonical article entity (← OQ-BLOG-1)

- **Module:** Blog. **Page / component:** `/Blog/[id]`, `/admin/blog/[id]/edit`.
- **Operation:** `getBlogPost`, `adminGetArticle`, `adminUpdateArticle`.
- **Unknown:** three shapes coexist — storefront `BlogPost` (content blocks, rich author/category/tags,
  stats, related, SEO), admin `DemoArticle` (plain `body`, author string, tag strings), wire
  `articleSchema` (≈ admin).
- **Why it matters:** the wire shape cannot populate the storefront; the editor cannot produce blocks.
- **Evidence:** `src/views/Blog/blog-post-details/types.ts`; `src/features/dashboard/types.ts`;
  `src/lib/api/schemas.ts` `articleSchema`.
- **Exact question:** Which entity is canonical, and what are the storefront/admin projections?
- **API impact:** fixes both CMS and storefront contracts; decides whether `stats`/`relatedPosts` are
  embedded.

### CQ-05 — Article body storage (← OQ-BLOG-BODY)

- **Module:** Blog. **Page / component:** storefront renderer, admin editor.
- **Operation:** article create/update/read.
- **Unknown:** storefront needs typed content blocks; the editor is a plain textarea. Store blocks,
  plain text, or both?
- **Why it matters:** a plain-text body cannot round-trip to the block renderer without a rule.
- **Evidence:** `src/views/Blog/blog-post-details/types.ts` (`BlogPostContentBlockType`);
  `src/features/dashboard/components/admin/admin-article-editor.tsx`;
  `src/lib/api/schemas.ts` (`body` 50–30000).
- **Exact question:** Is the canonical body structured blocks, plain text, or both? If blocks, is there
  a parser or an editor upgrade? If plain text, how does the storefront render it?
- **API impact:** changes the article DTO and the editor contract.

### CQ-06 — Pet listing status enum (← OQ-PET-STATUS)

- **Module:** Pets. **Page / component:** pet detail status badge.
- **Operation:** pet create/update/read.
- **Unknown:** wire status is a flat 5-value enum; the UI needs kind-discriminated
  `SaleListingStatus` (3) and `AdoptionStatus` (6).
- **Why it matters:** `application_review`, `home_visit`, and `temporarily_unavailable` cannot be
  expressed by the flat enum.
- **Evidence:** `src/types/pet.ts:125,140`; `src/lib/api/schemas.ts:39`;
  [schemas/enums.md §3](schemas/enums.md).
- **Exact question:** Should the API carry `kind` + a kind-discriminated status (recommended) and drop
  the flat enum?
- **API impact:** fixes request/response validation and status-transition rules.

### CQ-07 — Wallet summary contract (← OQ-WALLET-1)

- **Module:** Finance. **Page / component:** `/dashboard/wallet` (7 KPIs).
- **Operation:** `getWallet` (`GET /me/wallet`).
- **Unknown:** field names differ (`availableToman`/`pendingEarningsToman`/`netEarningsToman`/
  `salesToman`/`refundsToman`/`paidOutToman` vs
  `earnedToman`/`refundedToman`/`paidToman`/`commissionToman`), and the UI’s `availableToman` can be
  negative while the wire `money` forbids it.
- **Why it matters:** the panel cannot render the wallet from the wire shape; a negative available
  balance is a real state (reserved > available).
- **Evidence:** `src/features/dashboard/domain/finance.ts`; `src/lib/api/schemas.ts` `walletSchema`;
  `src/features/dashboard/components/provider/provider-wallet.tsx`.
- **Exact question:** Adopt the UI `WalletSummary` (recommended), allow negative `availableToman` or
  expose `reservedToman` separately, and reconcile field names?
- **API impact:** fixes the wallet DTO and ledger consistency.

### CQ-08 — Ledger endpoint and timestamps (← OQ-LEDGER-1)

- **Module:** Finance. **Page / component:** `/dashboard/wallet`, `/dashboard/wallet/transactions`.
- **Operation:** `listLedger` (proposed `GET /me/wallet/transactions`).
- **Unknown:** no wire schema/endpoint exists; the ledger is derived from orders + payouts. Transition
  timestamps (`completedAt/cancelledAt/refundedAt`, `requestedAt/decidedAt/paidAt`) are missing from
  the wire.
- **Why it matters:** without either a ledger endpoint or full lifecycle timestamps, the server and
  client cannot derive the same signed entries.
- **Evidence:** `src/features/dashboard/domain/finance.ts` (`buildSellerLedger`);
  `src/lib/api/schemas.ts` (`orderSchema`/`payoutSchema` lifecycle only).
- **Exact question:** Return a signed `LedgerEntry[]` endpoint, or return orders+payouts with complete
  timestamps and let the client derive? Which is authoritative?
- **API impact:** adds a ledger read or expands order/payout DTOs; fixes auditability.

### CQ-09 — Analytics read models and range semantics (← OQ-ANALYTICS)

- **Module:** Analytics. **Page / component:** `/admin`, `/dashboard`, `/dashboard/analytics`.
- **Operation:** `adminAnalytics`, `providerAnalytics`.
- **Unknown:** the generic wire envelope (`metrics[]`, `series[]`) cannot express the typed widget read
  models, multi-measure trend points, or performance rows. Range is preset-only in the UI
  (7/30/90/180/365); granularity is implied.
- **Why it matters:** a backend returning the generic envelope leaves every widget unpopulatable.
- **Evidence:** `src/features/dashboard/domain/selectors.ts`; `src/lib/api/schemas.ts`
  `analyticsSchema`; [analytics.md](endpoints/analytics.md).
- **Exact question:** Define per-widget typed payloads (or one typed dashboard payload per role),
  arbitrary or preset-only `from`/`to`, granularity rules, and which measures are server-computed.
- **API impact:** fixes the analytics endpoints, date validation, and cache keys.

### CQ-10 — Pet sale price unit (← OQ-MONEY-1)

- **Module:** Pets / Products / Finance.
- **Page / component:** pet sale detail and form; `formatPrice`.
- **Operation:** pet create/update/read; product prices; all money fields.
- **Unknown:** the public pet sale price is **Rial** in the UI, while wire money and panel financials are
  integer **Toman**; `formatPrice` divides by 10.
- **Why it matters:** a backend that stores Rial as Toman (or vice versa) is off by 10×.
- **Evidence:** `src/types/pet.ts` `sale.transaction.price`; `src/lib/price.ts`;
  `src/lib/number.ts`; `src/lib/api/schemas.ts` `money`.
- **Exact question:** Standardize the wire on integer Toman with boundary conversion (recommended), or
  explicitly keep Rial for pet sale? What does the pet form submit?
- **API impact:** fixes every pet price write/read and prevents a 10× financial error.

---

## Part C — Remaining tracked questions (non-critical)

Full entries, evidence, and recommendations are in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md).

| Id | One-line question | Severity |
| --- | --- | --- |
| OQ-ID-1 | Opaque server ids vs id-or-slug paths; composite cart keys; referential integrity/cascades | Major |
| OQ-SLUG-1 | Slug uniqueness and id-vs-slug resolution order | Major |
| OQ-PATH-1 | Standardize `/pets` and `/shelters/{id}/pets` vs the fetcher TODOs `/pets/list`, `/shelters/pets` | Major |
| OQ-PAGE-1 | Server pagination defaults (12, blog 9, max 100) and envelope | Major |
| OQ-FILTER-1 | Comma-joined URL lists vs repeated query keys | Major |
| OQ-SORT-1 | Per-resource sort allowlists and `422` on unknown sort | Major |
| OQ-FACET-1 | Managed category taxonomy vs derived facets (see also BQ-05) | Major |
| OQ-TAXONOMY | Unify `Species` (`rodent`) with shelter `AnimalType` (`rabbit`/`other`) | Major |
| OQ-UPLOAD-1 | Presigned vs multipart upload, content types, count, `/media/` paths (see BQ-06) | Major |
| OQ-SHOP-1 | Snapshot vs id sync, cart versioning, anonymous merge, stock revalidation | Major |
| OQ-REPORT-1 | Nested report shape and decision-note minimum (5 vs 1) | Major |
| OQ-IDEMP-1 | Idempotency/concurrency and `MutationResult` reason→HTTP mapping | Major |
| OQ-DATE-1 | Persist all transition timestamps as ISO UTC; Jalali is display-only | Major |
| OQ-MONEY-2 | Integer-Toman arithmetic, commission rounding, 7-day hold, refund reversal | Major |
| OQ-SHELTER-STATUS | Shelter status 4-value UI enum vs 2-value wire | Minor |
| OQ-SHELTER-VERIFY | Does `rejected` verification exist? | Minor |
| OQ-SHELTER-ADOPTION-STATUS | Resolve the three `AdoptionStatus` value sets/name collision | Minor |
| OQ-GENDER | Pet `male\|female` vs shelter `+unknown` | Minor |
| OQ-BLOG-STATUS | Does `scheduled` publishing exist? | Minor |
| OQ-BLOG-TAGS | Wire tag array vs editor comma/space string | Minor |
| OQ-REPORT-TYPE | Canonical `blog` vs `blog-post` token | Minor |
| OQ-AUDIT-ACTOR | Actor id vs name string (see BQ-11) | Minor |
| OQ-COMMENT-1 | Rich comment display shape vs minimal wire; inert write form | Minor |
| OQ-QA-1 | Multiple answers vs single wire answer; per-entity filtering; inert writes | Minor |
| OQ-I18N-1 | Localized content vs raw data + client localization | Minor |

**Retired:** `OQ-AUTH-1` (session mechanism) is out of scope and owned by
[`final-auth-system/`](final-auth-system/). It is not counted above.

---

## Resolution log

Append decisions here; do not rewrite history.

| Date | Question | Decision | Decided by | Docs updated |
| --- | --- | --- | --- | --- |
| — | — | — | — | — |
