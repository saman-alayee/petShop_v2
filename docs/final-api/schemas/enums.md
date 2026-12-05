# Enums and Unions — Canonical Registry

Every enumerated value in the system, its canonical source, and **divergences between the domain
(UI), wire (`schemas.ts`), and form layers**. Defined once here; referenced by all endpoint and
entity docs. Values are lowercase `snake_case` (multi-word) or kebab-case (sort/food types).

> **Consistency rule:** the same concept must use the same value set everywhere. Where the layers
> disagree today, the divergence is flagged with an OQ id and a canonical recommendation. Do not
> silently change frontend semantics.

---

## 1. Identity and access

| Enum | Values | Source |
| --- | --- | --- |
| `Role` | `customer`, `seller`, `pet_lister`, `shelter_operator`, `admin` | `schemas.ts roleSchema` (Confirmed) |
| `SessionStatus` | `active`, `suspended` | `schemas.ts sessionSchema` |
| `ProviderKind` | `seller`, `pet_lister`, `shelter_operator` | `dashboard/types.ts DashboardProviderKind`, `providerSchema.kind` |
| `ProviderStatus` / `SellerStatus` | `active`, `pending`, `suspended` | `providerSchema.status`, `DemoSeller.status` |

One role per session. `customer` is denied both panels. Admin bypasses ownership but not role gates.
See AUTHORIZATION.md. The session contract itself (`sessionSchema` and its lifecycle) is implemented
and specified in [final-auth-system/](../final-auth-system/README.md) — out of scope here; this
registry lists only the enum values that business authorization consumes.

## 2. Product

| Enum | Values | Source |
| --- | --- | --- |
| `Species` | `dog`, `cat`, `bird`, `fish`, `rodent`, `reptile` | `product.ts:12` (Confirmed) |
| `LifeStage` | `puppy_kitten`, `adult`, `senior`, `all_stages` | `product.ts:13` |
| `BreedSize` | `small`, `medium`, `large`, `giant`, `all_sizes` | `product.ts:14` |
| `FoodType` | `dry-food`, `wet-food`, `raw-food`, `treats`, `supplement`, `topper` | `product.ts:15` |
| `PackagingType` | `bag`, `pouch`, `can`, `box`, `tub` | `product.ts:22` |
| `PackageUnit` | `g`, `kg`, `ml`, `l` | `product.ts:42` |
| `NutritionalCompleteness` | `complete`, `complementary` | `product.ts food.nutritionalCompleteness` |
| `ImportStatus` | `imported`, `domestic` | `product.ts origin.importStatus` |
| `ProductBadge` | `new`, `bestseller` | `product.ts badges?` |
| `ProductVisibility` | `active`, `review`, `hidden` | `schemas.ts productSchema.visibility`; UI `ContentModerationState.state` |

**Note:** `ProductVisibility` (wire) and `ContentState` (moderation, §7) share the same value set
`active|review|hidden`. Canonical recommendation: one enum `ContentState` reused for product
visibility. The UI stores visibility in a separate `contentStates` map keyed `product:{id}`, not on
the product entity — see DATA_MODEL.md.

## 3. Pet

| Enum | Values | Source |
| --- | --- | --- |
| `PetSpecies` | `dog`, `cat`, `bird`, `fish`, `rodent`, `reptile` | `pet.ts:8` (matches product `Species`) |
| `PetGender` | `male`, `female` | `pet.ts:16` |
| `PetSize` | `toy`, `small`, `medium`, `large`, `giant` | `pet.ts:18` |
| `CoatType` | `short`, `medium`, `long`, `curly`, `wire`, `hairless`, `other` | `pet.ts:25` |
| `HealthStatus` | `healthy`, `monitoring`, `special_needs`, `unknown` | `pet.ts:34` |
| `GeneticTestResultValue` | `clear`, `carrier`, `affected`, `not_tested` | `pet.ts:40` |
| `ParasitePreventionType` | `topical`, `oral`, `collar`, `other` | `pet.ts:46` |
| `AllergySeverity` | `mild`, `moderate`, `severe` | `pet.ts:52` |
| `EnergyLevel` | `low`, `medium`, `high` | `pet.ts:57` |
| `GroomingFrequency` | `daily`, `several_times_a_week`, `weekly`, `biweekly`, `monthly`, `occasionally` | `pet.ts:66` |
| `TrainingLevel` | `none`, `basic`, `house_trained`, `advanced` | `pet.ts:74` |
| `SocializationLevel` | `low`, `medium`, `high` | `pet.ts:80` |
| `SeparationAnxietyLevel` | `none`, `mild`, `moderate`, `severe` | `pet.ts:85` |
| `VocalizationLevel` | `quiet`, `moderate`, `vocal` | `pet.ts:91` |
| `PreyDriveLevel` | `low`, `medium`, `high` | `pet.ts:96` |
| `AggressionHistory` | `none_reported`, `reported`, `unknown` | `pet.ts:101` |
| `BreedingRights` | `included`, `not_included`, `negotiable` | `pet.ts:106` |
| `DocumentType` | `health_certificate`, `vaccination_card`, `pedigree`, `microchip`, `ownership`, `sales_contract`, `adoption_contract`, `other` | `pet.ts:111` |
| `SellerType` | `individual`, `breeder` | `pet.ts:121` |
| `SaleListingStatus` | `available`, `reserved`, `sold` | `pet.ts:125` |
| `PaymentMethod` | `platform_protected_payment`, `bank_transfer`, `cash_on_pickup` | `pet.ts:130` |
| `CostPayer` | `buyer`, `seller`, `shared` | `pet.ts:135` |
| `AdoptionStatus` (pet) | `available`, `application_review`, `home_visit`, `reserved`, `adopted`, `temporarily_unavailable` | `pet.ts:140` |
| `AdoptionFeeType` | `free`, `cost_recovery`, `fixed_fee` | `pet.ts:148` |
| `AdoptionRequirement` | `application_required`, `interview_required`, `home_visit_required`, `follow_up_required`, `fenced_yard_required`, `no_young_children`, `experienced_owner_only`, `landlord_permission_required`, `other_pets_introduction_required`, `sterilization_required`, `adoption_contract_required` | `pet.ts:153` (11 values) |
| `IntakeReason` | `stray`, `owner_surrender`, `rescued`, `born_in_shelter`, `transferred_from_another_shelter`, `unknown` | `pet.ts:166` |
| `VerificationLevel` | `basic`, `identity`, `health`, `full` | `pet.ts:174` |
| `PetListingKind` | `sale`, `adoption` | `pet.ts:180` |

**Divergence OQ-PET-STATUS (critical):** the wire `petSchema.status` is a **single flat enum**
`available|reserved|sold|adopted|unavailable` (`schemas.ts:39`). The UI has **two separate listing
status enums** — `SaleListingStatus` (3) and `AdoptionStatus` (6) — selected by `kind`. The wire enum
cannot express `application_review`, `home_visit`, or `temporarily_unavailable`, and conflates sale
and adoption. **Canonical recommendation:** the pet response must carry `kind` plus a
kind-discriminated `status` (sale → `SaleListingStatus`, adoption → `AdoptionStatus`). The flat wire
enum must be replaced or the UI cannot render adoption pipelines.

**Divergence OQ-GENDER:** `PetGender` = `male|female` (no `unknown`), but shelter `AnimalGender`
adds `unknown`. The pet form only offers female/male (`listing-form.tsx:230`). Canonical: pets
`male|female`; shelter animals may be `unknown`. Keep distinct or unify with `unknown` optional —
owner decision.

## 4. Shelter

| Enum | Values | Source |
| --- | --- | --- |
| `ShelterStatus` | `active`, `temporarily_closed`, `full`, `inactive` | `shelter.ts:3` |
| `VerificationStatus` | `verified`, `pending`, `unverified` | `shelter.ts:9` |
| `ShelterType` | `animal_shelter`, `rescue_center`, `non_profit`, `private_rescue`, `municipal_shelter` | `shelter.ts:11` |
| `AnimalType` | `dog`, `cat`, `bird`, `rabbit`, `reptile`, `other` | `shelter.ts:18` |
| `AnimalGender` | `male`, `female`, `unknown` | `shelter.ts:26` |
| `AdoptionStatus` (shelter) | `available`, `pending`, `adopted` | `shelter.ts:28` |
| `ServiceType` | `adoption`, `rescue`, `foster`, `veterinary`, `vaccination`, `microchipping`, `boarding`, `education`, `donation`, `volunteering` | `shelter.ts:30` (10 values) |
| `DonationMethodType` | `online`, `bank_transfer`, `cash`, `supplies` | `shelter.ts:42` |

**Divergences:**
- **OQ-SHELTER-STATUS:** wire `shelterSchema.status` = `active|inactive` (2); UI `ShelterStatus` = 4
  values. The UI renders `temporarily_closed`/`full`. Canonical: use the 4-value UI enum.
- **OQ-SHELTER-VERIFY:** wire `shelterSchema.verification` = `unverified|pending|verified|rejected`
  (4, adds `rejected`); UI `VerificationStatus` = 3 (no `rejected`). Canonical: decide whether
  `rejected` is a real state. The UI never renders it today.
- **OQ-TAXONOMY:** shelter `AnimalType` uses `rabbit` + `other`, while pet/product `Species` uses
  `rodent` (no `rabbit`/`other`). These are **different taxonomies** for the same concept (animal
  kind). A rabbit is a rodent-adjacent lagomorph; the app treats them inconsistently. Canonical
  recommendation: unify into one `Species` enum, or document the shelter `byType` breakdown as a
  separate display taxonomy. Owner decision — do not silently merge.
- **OQ-SHELTER-ADOPTION-STATUS:** shelter `AdoptionStatus` (`available|pending|adopted`, 3) differs
  from pet `AdoptionStatus` (6). The shelter `animals.byType`/statistics use the 3-value form; the
  pet adoption listing uses the 6-value form. Same name, different sets — rename one to avoid
  collision (e.g. `ShelterAnimalAdoptionStatus`).

## 5. Blog / articles

| Enum | Values | Source |
| --- | --- | --- |
| `ArticleStatus` (admin CMS) | `draft`, `published`, `archived` | `dashboard/types.ts:128`, `schemas.ts articleSchema.status` |
| `BlogPostStatus` (storefront) | `draft`, `scheduled`, `published`, `archived` | `views/Blog/blog-post-details/types.ts` |
| `BlogPostContentBlockType` | `paragraph`, `heading`, `image`, `quote`, `list`, `callout`, `video` | blog detail types |
| `BlogPostListStyle` | `ordered`, `unordered` | blog detail types |
| `BlogPostCalloutVariant` | `info`, `warning`, `tip`, `important` | blog detail types |
| `BlogPostVideoProvider` | `youtube`, `vimeo` | blog detail types |
| `HeadingLevel` | `2`, `3`, `4` | `BlogPostHeadingBlock.level` |

**Divergence OQ-BLOG-STATUS:** storefront `BlogPostStatus` adds `scheduled`; admin `ArticleStatus`
and wire `articleSchema.status` do not. **Divergence OQ-BLOG-BODY (critical):** the storefront
`BlogPost` uses **structured content blocks** (`content: BlogPostContentBlock[]`), while the admin
`DemoArticle` and wire `articleSchema` use a **plain-text `body` string**. These are two different
article representations — see DATA_MODEL.md §5 and [endpoints/blog.md](../endpoints/blog.md). The
backend must decide whether to store blocks, plain text, or both, and how the admin editor (plain
textarea) maps to storefront blocks.

## 6. Commerce and finance

| Enum | Values | Source |
| --- | --- | --- |
| `OrderStatus` | `pending`, `confirmed`, `shipped`, `completed`, `cancelled`, `refunded` | `dashboard/types.ts:33`, `schemas.ts orderStatusSchema` (aligned) |
| `PayoutStatus` | `requested`, `approved`, `paid`, `rejected` | `dashboard/types.ts:64`, `schemas.ts payoutSchema` (aligned) |
| `LedgerEntryType` | `sale_credit`, `refund_debit`, `payout_paid` | `domain/finance.ts` (**no wire endpoint**) |

**Order transitions (Confirmed, `domain/money.ts ORDER_TRANSITIONS`):**
`pending → [confirmed, cancelled]`, `confirmed → [shipped, cancelled]`, `shipped → [completed]`,
`completed → [refunded]`, `cancelled → []`, `refunded → []` (terminal).
Seller may only `pending→confirmed`, `confirmed→shipped`. Admin cannot skip steps. See
[workflows/order-lifecycle.md](../workflows/order-lifecycle.md).

**Payout transitions (Confirmed, `demo-repository.ts payoutTransitions`):**
`requested → [approved, rejected]`, `approved → [paid, rejected]`, `paid → []`, `rejected → []`.

## 7. Moderation and reporting

| Enum | Values | Source |
| --- | --- | --- |
| `ReportReason` | `spam`, `inappropriate`, `fraud`, `misinformation`, `other` | `report/types.ts`, `schemas.ts reportInputSchema` |
| `ReportTargetType` | `comment`, `qa`, `product`, `pet`, `shelter`, `blog-post`, `profile`, `other` | `report/types.ts`, `schemas.ts` |
| `ReportStatus` | `new`, `reviewing`, `resolved`, `dismissed` | `dashboard/types.ts:85`, `schemas.ts reportSchema` |
| `ReportDecision` | `dismissed`, `no_action`, `hidden`, `restricted`, `removed`, `restored` | `dashboard/types.ts:89`, `schemas.ts` |
| `ContentState` | `active`, `review`, `hidden` | `ContentModerationState.state`, `schemas.ts ContentState` |

**Rules (Confirmed):** `reason === "other"` requires `details` ≥ 5 chars (trimmed, max 500) —
`reportFormSchema.superRefine` + `reportInputSchema` discriminated union. Decision `note` ≥ 5 chars
(max 500). Content actions (`hidden`/`restricted`/`removed`/`restored`) are supported **only** for
`product|pet|shelter|blog-post` (`selectors.supportsContentActions`); `comment|qa|profile|other`
reports have no managed content entity in the demo. `removed` deletes the entity; `hidden` →
content state `hidden`; `restricted` → `review`; `restored` → `active`. See
[workflows/moderation.md](../workflows/moderation.md).

**Divergence OQ-REPORT-TYPE:** the report target type uses `blog-post` while the favorite type uses
`blog` (§8). Same concept, different token. Canonical recommendation: pick one (`blog` or
`blog-post`) across reporting and favorites. Owner decision.

## 8. Shopping

| Enum | Values | Source |
| --- | --- | --- |
| `FavoriteType` | `product`, `pet`, `shelter`, `blog` | `shopping/model.ts`, `schemas.ts favoriteInputSchema` |
| `AdoptionStatus` (saved list) | reuses pet `AdoptionStatus` (6) | `shopping/model.ts AdoptionItem.status?` |

Favorites/cart/adoption are **fully client-side** today (zustand + `localStorage`). Wire DTOs store
normalized refs (`{type, entityId}`); the UI stores denormalized `CardSnapshot`s. See
[endpoints/shopping.md](../endpoints/shopping.md), OQ-SHOP-1.

## 9. Media upload

| Enum | Values | Source |
| --- | --- | --- |
| `UploadStatus` | `pending`, `ready`, `rejected` | `schemas.ts uploadSchema` |
| `UploadContentType` | `image/jpeg`, `image/png`, `image/webp` | `schemas.ts uploadInputSchema` |

**Unconfirmed:** no UI upload call exists; `LocalImagePicker` creates `blob:` previews only. The
presigned-upload flow is proposed. See [endpoints/media.md](../endpoints/media.md), OQ-UPLOAD-1.

## 10. Analytics and activity

| Enum | Values | Source |
| --- | --- | --- |
| `TrendGranularity` | `day`, `week`, `month` | `domain/selectors.ts:31` (implied by range length: ≤31d→day, ≤120d→week, else month) |
| `ActivityKind` | `order_created`, `order_completed`, `order_cancelled`, `order_refunded`, `payout_requested`, `payout_decided`, `pet_listed`, `shelter_joined`, `article_published`, `article_updated`, `report_created`, `report_resolved`, `audit` | `domain/selectors.ts:471` |
| `ActivityEntityType` | `order`, `payout`, `pet`, `shelter`, `article`, `report`, `audit` | `domain/selectors.ts ActivityItem.entityType` |
| `AuditActor` (UI label) | `admin`, `provider`, `visitor` | `DemoAuditEntry.actor` |

**Divergence OQ-AUDIT-ACTOR:** the UI `DemoAuditEntry.actor` is a **display label**
(`admin|provider|visitor`); the wire `auditSchema.actorId` is an **id**. The backend must return an
actor id (and optionally a label/role); the UI currently renders the label directly. Canonical:
`actorId` + derived label.

**Divergence OQ-ANALYTICS (critical):** wire `analyticsSchema` is a generic
`{from, to, metrics[{key,value,unit}], series[{date,value}]}`. The UI requires **rich typed read
models** (`AdminMetrics`, `SellerMetrics`, `ListingMetrics`, `TrendPoint` with 4 measures,
`ProductPerformanceRow`, `SellerPerformanceRow`, etc. — `domain/selectors.ts`). The generic wire
shape cannot express these. See [endpoints/analytics.md](../endpoints/analytics.md).

## 11. Sort values

See COMMON_CONVENTIONS §8. `CatalogSortValue` (7, no reading) vs `BlogSortValue` (adds
`reading-asc`/`reading-desc`) vs wire `pageQuerySchema.sort` (all 9). OQ-SORT-1.

## 12. Form-only and internal unions (not wire enums)

| Union | Values | Source | Note |
| --- | --- | --- | --- |
| `TriState` (pet form) | `""`, `yes`, `no` | `PetDraft.neutered/microchipped` | Maps to wire `boolean`; `""` = unselected (validation requires non-empty). |
| `MutationResultReason` | `notFound`, `forbidden`, `invalidTransition`, `insufficientFunds`, `invalidInput`, `unsupported` | `demo-repository.ts MutationResult` | **Client-side** demo result codes. Map to HTTP: notFound→404, forbidden→403, invalidTransition→409, insufficientFunds→422/409, invalidInput→422, unsupported→422. See ERROR_HANDLING.md. |
| `DashboardRecordKind` | `product`, `pet`, `shelter` | `dashboard/types.ts:6` | Management list/form routing. |

---

## Divergence summary (canonical recommendations)

| OQ id | Concept | Domain (UI) | Wire | Recommendation |
| --- | --- | --- | --- | --- |
| OQ-PET-STATUS | pet listing status | sale(3) / adoption(6), kind-discriminated | flat 5 | kind-discriminated status |
| OQ-SHELTER-STATUS | shelter status | 4 | 2 | use UI 4 |
| OQ-SHELTER-VERIFY | shelter verification | 3 | 4 (+rejected) | decide on `rejected` |
| OQ-TAXONOMY | animal kind | Species(rodent) vs AnimalType(rabbit,other) | species string | unify or document |
| OQ-GENDER | gender | pet male/female; shelter +unknown | male/female | keep distinct |
| OQ-BLOG-STATUS | article status | storefront +scheduled | 3 | decide on `scheduled` |
| OQ-REPORT-TYPE | blog token | `blog-post` (report) vs `blog` (favorite) | both | pick one |
| OQ-AUDIT-ACTOR | audit actor | label | actorId | id + derived label |
| OQ-SORT-1 | sort scope | catalog 7 / blog +2 | 9 | per-resource validation |

All are logged with evidence in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).