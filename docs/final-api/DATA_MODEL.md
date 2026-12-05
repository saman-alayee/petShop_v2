# Data Model

The three-layer type system, entity relationships, and the **domain ↔ wire divergence analysis** that
is the core of this specification. This document also records the Phase 2 type-normalization
findings and recommendations.

---

## 1. The three layers (as they actually exist)

The repository **already separates** the three layers the brief asks for. The task says "do not
blindly impose" a new `src/types/{common,entities,api,forms}` structure — so this specification
documents the **existing convention**, which is sound, and recommends only targeted corrections.

| Layer | Purpose | Where it lives | Source of truth for |
| --- | --- | --- | --- |
| **(A) Domain / Entity** | Rich business aggregates the UI renders | `src/types/product.ts`, `src/types/pet.ts`, `src/types/shelter.ts`, `src/views/Blog/blog-post-details/types.ts`, `src/features/dashboard/types.ts`, `src/features/dashboard/domain/finance.ts` | **What the backend must return** (Confirmed by rendering) |
| **(B) API Contract** | Wire DTOs + validation | `src/lib/api/schemas.ts` (zod, `contractSchemas`, `*Dto` types) | The **proposed** flat wire shape (not connected) |
| **(C) UI / View Model** | Card/list/form projections | `src/components/common/card/types.ts`, `src/lib/catalog/types.ts`, `src/lib/blog/types.ts`, `src/features/shopping/model.ts`, form schemas (`lib/catalog/schemas.ts`, `lib/blog/schemas.ts`, `lib/qa/schemas.ts`, `lib/report/schemas.ts`, `features/dashboard/schemas.ts`) | What components consume; adapters map A→C |

**Data flow (Confirmed, AGENTS.md §3.3):**
```
mock data (src/data) → src/lib/api/* (async, null = not found)
  → app/[locale]/**/page.tsx (metadata + notFound + JSON-LD)
  → src/views/** (server) → client leaves (cards, catalog, purchase card)

dashboard: domain/seed.ts → data/demo-repository.ts (singleton + useSyncExternalStore + localStorage)
  → data/use-demo-data.ts → domain/selectors.ts → components
```

**Adapter rule (Confirmed, AGENTS.md §6.2):** domain→card conversion happens in **adapters**
(`pet-card-adapter.ts`, `features/shopping/items.ts`, `lib/api/catalogs.ts`), never inside cards.
Cards take a single `data` prop typed in `card/types.ts`. The backend returns layer A; the frontend
adapts A→C. The wire layer B is what crosses the network.

---

## 2. Entity relationship map

Relationships the backend must enforce (foreign keys, ownership, uniqueness). All ids are opaque
strings (COMMON_CONVENTIONS §2).

```
Seller/Provider (id, kind)
  ├─ owns → Product (seller.id)            [1 seller : N products]
  ├─ owns → PetSaleListing (seller.id)     [1 pet_lister : N sale listings]
  ├─ owns → Shelter (operator id)          [1 shelter_operator : 1 shelter]  (demo: provider.id === shelter.id)
  ├─ owns → Order (sellerId)               [1 seller : N orders]
  ├─ owns → Payout (sellerId)              [1 seller : N payouts]
  └─ owns → Wallet/Ledger (sellerId)       [1 seller : 1 wallet, N ledger entries]

Shelter (id)
  └─ hosts → PetAdoptionListing (adoption.shelter.id)  [1 shelter : N adoption listings]

Pet (pet.id)  ── the animal, independent of listing
  ├─ PetSaleListing (sale.id, sale.petId → pet.id)      [1 pet : 0..1 sale]
  └─ PetAdoptionListing (adoption.id, adoption.petId → pet.id)  [1 pet : 0..1 adoption]
  kind discriminates which listing is present (sale XOR adoption)

Product (id)
  ├─ category.id → Category
  ├─ subCategory.id → Category (nested)
  ├─ brand.id → Brand
  └─ variants[] (variant.id, product-scoped; sku unique)

Order (id)
  └─ items[] → {productId, variantId}  (line snapshots: productTitle, variantLabel, unitPriceToman)

BlogPost / Article (id, slug unique)
  ├─ author (id or name — see §5)
  ├─ category (id or name)
  ├─ tags[]
  ├─ comments[] → CommentsType
  ├─ qaItems[] → QAItem → answers[]
  └─ relatedPosts[] → BlogPost (self-FK)

Report (id)
  └─ target {targetType, targetId} → polymorphic (product|pet|shelter|blog-post|comment|qa|profile|other)
     parentEntityId? → owning entity for comment/qa reports
     contentStates[`${type}:${id}`] → moderation state of the target

Favorite (type, entityId) → polymorphic ref
CartLine (productId, variantId) → product variant ref
AdoptionItem (petId) → pet ref
```

**Key relationship facts (Confirmed):**
- **Pet id ≠ listing id.** `pet.id` is the animal; `sale.id`/`adoption.id` are listings with `petId`
  FK. `getPetDetails(id)` matches `pet.id`, `sale.slug`, or `adoption.slug` (`lib/api/pets.ts`).
- **Ownership is read from persisted relationships**, never from payload `ownerId`/`sellerId`/`role`
  (AUTHORIZATION.md). E.g. `providerScopedPets` filters `sale.seller.id === providerId` or
  `adoption.shelter.id === providerId` (`selectors.ts:58`).
- **Shelter operator ↔ shelter:** in the demo, `provider.id === shelter.id` for shelter operators
  (`listing-form.tsx:65,162`). The backend must model this as an ownership FK, not assume id equality.
- **Unique fields:** `slug` (product/pet/shelter/article), `sku` (variant). Duplicate-slug guard
  exists for articles (`demo-repository.saveArticle`). Product/pet/shelter slug uniqueness is
  **Unconfirmed** server-side (OQ-SLUG-1).
- **Variant ownership:** a cart line/order item references `{productId, variantId}`; the backend must
  verify the variant belongs to the product (ERRORS_AND_VALIDATION.md).

---

## 3. Optional vs nullable

The brief requires distinguishing optional (may be absent) from nullable (present, `null`).

| Convention | Wire (`schemas.ts`) | Domain (UI) |
| --- | --- | --- |
| Optional | `.optional()` → field may be absent | `field?: T` |
| Nullable | `.nullable()` → field present, value `null` | rarely used; UI prefers `?` |
| Both | `.nullish()` (not used) | — |

**Confirmed examples:**
- `articleSchema.publishedAt: timestamp.nullable()` — **always present**, `null` when unpublished.
- `payoutSchema.decisionNote: z.string().max(500).optional()` — may be absent.
- `questionSchema.answer: z.string().max(5000).nullable()` — single nullable answer (but UI has
  **multiple** answers — see §6).
- `reportSchema.decision` / `assignedModeratorId: .nullable()` — present, null until decided/assigned.
- Domain `PetDetails.pedigree?`, `sale?`, `adoption?` — optional (kind-discriminated).

**Recommendation:** the backend should preserve the wire's optional/nullable distinction and document
each field. The UI's `?` maps to wire `.optional()` unless the UI explicitly renders a `null` state
(e.g. "—" for missing `decidedAt`), which maps to `.nullable()`. Per-entity field tables in
[schemas/entities.md](schemas/entities.md) mark each.

---

## 4. The central divergence: rich domain vs flat wire

**This is the most important finding in the specification.** The UI consumes rich nested aggregates;
the proposed wire DTOs are flat and **cannot populate the UI**. Below, each entity's divergence is
summarized; full field tables are in [schemas/entities.md](schemas/entities.md).

### 4.1 Product — `PetFoodProduct` (domain) vs `productSchema` (wire)

| UI requires (Confirmed) | Wire provides | Gap |
| --- | --- | --- |
| `brand: {id, name}` | `brandName: string` | no brand id |
| `category: {id, name}`, `subCategory: {id, name}` | `categoryId: string` | no category name, no subCategory |
| `seller: {id, name, processingDays, returnPolicy}` | `ownerId`, `processingDays`, `returnPolicy` (flat) | no seller name/object |
| `petTarget: {petType, lifeStage[], breedSize[]}` | `species: string` | no lifeStage/breedSize |
| `food: {type, form, nutritionalCompleteness}` | — | **absent** |
| `origin: {country, importStatus}` | — | **absent** |
| `specifications: [{label, value}]` | — | **absent** (free-text seller specs) |
| `variants[].package {netWeight, unit, packageType}` | variant `{id,label,sku,priceToman,stockCount,expirationDate?}` | **no package** |
| `variants[].shipping {weightGrams, dimensionsCm}` | — | **absent** |
| `variants[].price`, `oldPrice?`, `inStock` | `priceToman`, no oldPrice, no inStock | unit name + missing fields |
| `badges?: ("new"\|"bestseller")[]` | — | **absent** |
| `rating: {average, count, distribution}` | — | **absent** |
| `qaItems?`, `commentitems?` | — | **absent** (separate endpoints) |
| `images: string[]` | `image` + `images: image[]` | aligned (paths) |
| — | `visibility`, `lifecycle.version` | UI keeps visibility in `contentStates` map |

**Impact:** a backend returning `productSchema` would leave the product detail page unable to render
brand/category names, pet target, food type, origin, specifications, package/shipping, badges, or
rating. **OQ-PRODUCT-1 (critical).**

### 4.2 Pet — `PetDetails` (domain) vs `petSchema` (wire)

The UI `PetDetails` is a **deep aggregate**: `pet {identity, physical, images, video, location,
description}`, `kind`, `health {vaccinations, dewormings, parasitePrevention, microchip, geneticTests,
healthCertificate, knownIssues, allergies, medications, veterinaryVisits, ...}`, `temperament`,
`environment`, `feeding`, `care`, `pedigree?`, `documents[]`, `verification`, and a kind-discriminated
`sale? {seller, transaction, delivery, healthGuarantee, counters, ...}` or
`adoption? {shelter, adoption, intake, counters, ...}`.

The wire `petSchema` is a **single flat record**: `name, species, breed, gender, birthDate, size,
neutered, microchipped, color, city, province, description, image, kind, priceToman, status, slug,
ownerId, images, lifecycle`.

| Gap | Detail |
| --- | --- |
| No nested aggregate | wire has no health/temperament/environment/feeding/care/pedigree/documents/verification |
| No separate listing | wire collapses pet + sale/adoption into one record; UI has `pet.id` ≠ `sale.id`/`adoption.id` |
| Status enum | wire flat 5 vs kind-discriminated sale(3)/adoption(6) — OQ-PET-STATUS |
| Price unit | wire `priceToman` (Toman) vs UI `sale.transaction.price` (**Rial**) — OQ-MONEY-1 |
| Booleans | wire `neutered/microchipped: boolean` vs UI `health.isNeuteredOrSpayed`, `health.microchip.isChipped` |
| Counters | wire has no `viewCount/favoriteCount/inquiryCount/shareCount` (UI listing performance needs them) |
| Timestamps | wire lifecycle only; UI needs `listedAt/soldAt/adoptedAt/reservedUntil` |

**Impact:** the pet detail page (health, temperament, documents, verification, sale/adoption panels)
cannot be populated from the flat wire DTO. **OQ-PET-1 (critical).**

### 4.3 Shelter — `ShelterDetail` (domain) vs `shelterSchema` (wire)

UI `ShelterDetail`: `identity {name, type, tagline, rating, reviewCount}`, `media {coverImage,
gallery, videos?}`, `description {short, about, mission?, story?, values?}`, `contact`, `location`,
`hours`, `statistics`, `animals {total, byType[]}`, `services[]`, `adoption`, `donation`, `facilities`,
`team[]`, `social`, `verification {status}`, `metadata {createdAt, updatedAt, seo?}`, `status` (4),
`rating`.

Wire `shelterSchema`: flat `name, type, tagline, shortDescription, about, phone, email, website,
address, city, country, coverImage, status (2), verification (4), slug, ownerId, lifecycle`.

**Gaps:** no statistics/animals/services/hours/team/social/donation/facilities/rating/media.gallery;
status 2 vs 4 (OQ-SHELTER-STATUS); verification 4 vs 3 (OQ-SHELTER-VERIFY). **OQ-SHELTER-1 (critical).**

### 4.4 Blog — three representations

| Representation | Body | Author | Status | Extras |
| --- | --- | --- | --- | --- |
| **Storefront `BlogPost`** (`views/Blog/.../types.ts`) | `content: BlogPostContentBlock[]` (structured) | `author: {id, name, slug, avatarUrl?, bio?, role?}` | draft/**scheduled**/published/archived | `stats {views, likes, commentsCount, rating}`, `relatedPosts[]`, `seo {metaTitle, metaDescription, canonicalUrl?, ogImage?, noIndex?, noFollow?}`, `category {id,name,slug}`, `tags[{id,name,slug}]` |
| **Admin `DemoArticle`** (`dashboard/types.ts`) | `body: string` (plain text) | `author: string` (name) | draft/published/archived | `seoTitle`, `metaDescription`, `canonicalUrl?`, `tags: string[]`, `coverImage` |
| **Wire `articleSchema`** | `body: string` (50–30000) | `authorName: string` | draft/published/archived | `seoTitle`, `metaDescription`, `canonicalPath?`, `tags: string[]`, `readingTimeMinutes`, `publishedAt: nullable` |

The wire ≈ admin `DemoArticle`, **not** storefront `BlogPost`. **OQ-BLOG-1 (critical):** the backend
must decide the canonical article storage (blocks vs plain text), how the admin plain-textarea editor
maps to storefront content blocks, and must return `stats`/`relatedPosts`/rich author/category/tags
for the storefront. The admin form's `tags` is a **string** (`articleDraftSchema.tags: z.string()`,
comma/space-separated) while the wire `articleInputSchema.tags` is an **array** — the editor splits
it (`saveArticle` dedups/trims). OQ-BLOG-TAGS.

### 4.5 Wallet — `WalletSummary` (domain) vs `walletSchema` (wire)

| UI `WalletSummary` (`domain/finance.ts`) | Wire `walletSchema` | Gap |
| --- | --- | --- |
| `availableToman` (**can be negative** = available − reserved) | `availableToman: money` (non-negative) | negativity not allowed in wire — OQ-WALLET-1 |
| `pendingEarningsToman` | — | **absent** |
| `netEarningsToman` | — | **absent** |
| `salesToman` | `earnedToman` | name mismatch |
| `refundsToman` | `refundedToman` | name mismatch |
| `paidOutToman` | `paidToman` | name mismatch |
| `reservedToman` | `reservedToman` | aligned |
| — | `commissionToman` | UI keeps commission in `FinancialTotals`, not wallet |

The wallet page renders **7 KPIs** (`provider-wallet.tsx:93-99`): availableBalance, pendingEarnings,
reservedPayouts, paidOut, netEarnings, lifetimeSales, lifetimeRefunds. The wire DTO cannot populate
`pendingEarnings`/`netEarnings`. **OQ-WALLET-1 (critical).**

### 4.6 Ledger — `LedgerEntry` (domain), **no wire endpoint**

`domain/finance.ts buildSellerLedger` derives `LedgerEntry {id, sellerId, type
(sale_credit|refund_debit|payout_paid), amountToman (SIGNED), at, availableAt, orderId?, payoutId?}`.
The wallet page shows recent transactions and `/dashboard/wallet/transactions` shows the full ledger
(`provider-wallet.tsx:140,160`). **There is no wire schema and no proposed endpoint for ledger
listing.** OQ-LEDGER-1 (critical, missing endpoint).

### 4.7 Comments / QA — rich UI vs minimal wire

| UI | Wire | Gap |
| --- | --- | --- |
| `CommentsType {id, profileName, profileImage, text, date (Jalali), likes, disLikes, rate, isBuyer}` | `commentSchema {text, rating, authorName, lifecycle}` | no avatar/votes/buyer badge/localized date |
| `QAItem {id, question, answers: Answers[]}` (multiple) | `questionSchema {text, authorName, answer: string\|null}` (single) | **single vs multiple answers**; no answer avatars/votes/buyer |
| `Answers {profileName, profileImage, text, date, likes, disLikes, isBuyer}` | — | **absent** |

Both submission forms are **inert** (`CommentForm.tsx` disabled+preventDefault; `QAForm`/`QAAnswerForm`
inert). So comment/QA **writes** are Unconfirmed; **reads** are Confirmed (the UI renders the rich
shapes from mock data). OQ-COMMENT-1, OQ-QA-1.

### 4.8 Orders / Payouts / Reports — mostly aligned, timestamp gaps

- `Order`: wire ≈ `DemoOrder` but wire lifecycle lacks `completedAt/cancelledAt/refundedAt` (needed
  for trends/financials/activity). OQ-DATE-1.
- `Payout`: wire lifecycle `createdAt/updatedAt` vs UI `requestedAt/decidedAt/paidAt`. OQ-DATE-1.
- `Report`: wire lacks `targetTitle/contentSnapshot/parentEntityId/reporterName/decisionNote/decidedAt`;
  wire `assignedModeratorId` (id) vs UI `assignedModerator` (name). OQ-REPORT-1.

### 4.9 Analytics — generic wire vs rich read models

Wire `analyticsSchema {from, to, metrics[{key,value,unit}], series[{date,value}]}` cannot express the
UI's typed `AdminMetrics`/`SellerMetrics`/`ListingMetrics`, multi-measure `TrendPoint`, or performance
rows. **Do not assume one endpoint populates all dashboard widgets.** OQ-ANALYTICS (critical). See
[endpoints/analytics.md](endpoints/analytics.md).

---

## 5. Phase 2 — type normalization findings and recommendations

The brief asks to consolidate duplicates, ensure consistent naming/enums, precise types, and explicit
relationships, **without unrelated refactors** and **preserving UI compatibility**. Findings:

1. **The three-layer separation already exists and is sound.** Do **not** impose a new
   `src/types/{common,entities,api,forms}` tree. Recommendation: keep the current convention; add a
   barrel `src/types/index.ts` only if it reduces import churn (optional, not required).
2. **Duplicate article types** (`BlogPost`, `DemoArticle`, `articleSchema`) — consolidate the
   **contract** around one canonical article entity that can carry both plain body (admin) and
   structured blocks (storefront), or document the projection split. This is a **backend decision**
   (OQ-BLOG-1), not a silent frontend refactor.
3. **Enum collisions** (`AdoptionStatus` pet vs shelter; `Species` vs `AnimalType`; `blog` vs
   `blog-post`) — rename for clarity in the **contract layer**; keep UI enums stable unless a
   necessary correction is documented. See [schemas/enums.md](schemas/enums.md).
4. **Unit inconsistency** (Rial pet price vs Toman everywhere) — OQ-MONEY-1. Requires an owner
   decision because it changes what the pet form submits. **Do not silently change.**
5. **`any` / unsafe assertions:** the frontend has **zero** `any`/`@ts-ignore` (AGENTS.md §19). The
   contract preserves precise types. No normalization needed here.
6. **Optional vs nullable:** document per-field (done in [schemas/entities.md](schemas/entities.md)).
7. **View-model legacy** (`SheltersCardData._id/__v`) — keep as a view-adapter artifact; the wire
   shelter id is `id: string`. OQ-ID-1.

**Source-edit posture:** any actual `src/` type edits are **minimal, necessary corrections**,
deferred until the panel verification matrix completes (to avoid invalidating build-consistent
evidence), and gated behind `npm run typecheck` + `npm test`. The documentation records the
recommendations; it does not silently rewrite the frontend. As of this writing, **no `src/` edits
have been made for this task** — the deliverable is the specification.

---

## 6. Canonical entity registry

Full field-by-field schemas (domain shape + wire divergence + optional/nullable) are in
[schemas/entities.md](schemas/entities.md). The type-to-file index is in [TYPE_INDEX.md](TYPE_INDEX.md).