# Entity Schemas — the rich domain aggregates the UI requires

This file is the **canonical definition of the response body shapes** for detail and list endpoints.
Every field below was read from the actual domain types and confirmed against the views/components
that render them. Enum values live in [enums.md](enums.md); primitives (`id`, `money`, `timestamp`,
`image`, `lifecycle`) live in [shared.md](shared.md). Endpoints **reference** these entities; they do
not re-declare them.

> **The central divergence.** The UI consumes these nested aggregates. The flat wire DTOs in
> `src/lib/api/schemas.ts` (`productSchema`, `petSchema`, `shelterSchema`, `articleSchema`) **cannot
> populate them**. Each entity below records (a) the UI-required shape — **Confirmed**, the backend
> must return it — and (b) the existing flat DTO, with the gap logged as an open question. Do not
> implement the flat DTO and assume the detail pages will render.

Confidence: **Confirmed** = a rendered field / fetcher return type / demo mutation pins it.
**Inferred** = strongly implied, backend may refine. **Unconfirmed** = backend decision required.

---

## 1. Product — `PetFoodProduct`

Source: `src/types/product.ts`. Consumed by `getProduct` (`src/lib/api/products.ts`),
`views/Products/**`, `ProductCard`, purchase card, catalog adapter `productCardFromDetail`.

| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| `id` | `id` | ✓ | opaque string |
| `slug` | slug | ✓ | unique, kebab |
| `title` | string | ✓ | |
| `brand` | `{ id, name }` | ✓ | object, **not** `brandName` string |
| `category` | `{ id, name }` | ✓ | object, **not** `categoryId` |
| `subCategory` | `{ id, name }` | ✓ | absent from wire DTO |
| `seller` | `SellerInfo` (§1.1) | ✓ | object with processing/return policy |
| `shortDescription` | string | ✓ | |
| `description` | string | ✓ | |
| `images` | `image[]` | ✓ | wire `string[] \| StaticImageData[]`; backend returns `/media/` paths |
| `petTarget` | `{ petType: Species, lifeStage: LifeStage[], breedSize: BreedSize[] }` | ✓ | arrays; wire has flat `species` only |
| `food` | `{ type: FoodType, form: string, nutritionalCompleteness: "complete"\|"complementary" }` | ✓ | absent from wire |
| `origin` | `{ country: string, importStatus: "imported"\|"domestic" }` | ✓ | absent from wire |
| `specifications` | `{ label: string, value: string }[]` | ✓ | free-text seller labels (not i18n); absent from wire |
| `variants` | `ProductVariant[]` (§1.2) | ✓ | wire variant is much thinner |
| `badges` | `("new"\|"bestseller")[]` | opt | |
| `rating` | `Rating` (§1.3) | ✓ | |
| `qaItems` | `QAItem[]` (§8) | opt | embedded Q&A; also fetched separately |
| `commentitems` | `CommentsType[]` (§8) | opt | embedded comments (note lowercase `commentitems`) |

### 1.1 `SellerInfo` (product)
`{ id: string, name: string, processingDays: number, returnPolicy: string }`. Distinct from the pet
sale `SellerInfo` (§2.4) — same name, different shape. **Collision watchlist** (TYPE_INDEX).

### 1.2 `ProductVariant`
| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| `id` | `id` | ✓ | |
| `label` | string | ✓ | |
| `sku` | string | ✓ | |
| `package` | `{ netWeight: number, unit: "g"\|"kg"\|"ml"\|"l", packageType: PackagingType }` | ✓ | absent from wire |
| `shipping` | `{ weightGrams: number, dimensionsCm: { length, width, height } }` | ✓ | absent from wire |
| `price` | number (**Toman**) | ✓ | wire calls it `priceToman` |
| `oldPrice` | number (Toman) | opt | strikethrough; absent from wire |
| `stockCount` | integer ≥ 0 | ✓ | |
| `inStock` | boolean | ✓ | derived/explicit; absent from wire |
| `expirationDate` | ISO date | ✓ | wire optional |

### 1.3 `Rating`
Source `src/components/common/rating/types.ts`. Shape `{ average: number, count: number,
distribution?: RatingDistributionData }` (confirmed by card/detail usage). **Never fabricate** —
return the real aggregate or zeros. Wire DTO has no rating field at all.

**Flat wire `productSchema`** (verbatim fields): `title, slug, shortDescription, description, image,
categoryId, brandName, species, variants[{id,label,sku,priceToman,stockCount,expirationDate?}],
processingDays, returnPolicy` + `lifecycle, ownerId, visibility(active|review|hidden), images[]`.

**Gap → OQ-PRODUCT-1 (critical):** wire omits `brand`/`category`/`subCategory` objects, `seller`
object, `petTarget.lifeStage/breedSize`, `food`, `origin`, `specifications`, `badges`, `rating`,
`qaItems`, `commentitems`, and variant `package`/`shipping`/`oldPrice`/`inStock`. Wire adds
`ownerId`/`visibility` (server-managed; map to `seller.id` + content state). The backend must return
the rich shape; `visibility` maps to the moderation `ContentState` (§7), not a product field.

---

## 2. Pet — `PetDetails`

Source: `src/types/pet.ts`. Consumed by `getPetDetails` (`src/lib/api/pets.ts`), `views/Pets/**`,
`views/Shelters/**`, `PetCard`, catalog adapters. **The largest aggregate in the project.**

Top level: `{ pet, kind, health, temperament, environment, feeding, care, pedigree?, documents,
verification, sale?, adoption? }`. `kind: "sale"|"adoption"` discriminates which listing is present.

### 2.1 `pet` (`Pet`)
`{ id, identity: PetIdentity, physical: PhysicalCharacteristics, images: PetImage[], video?: PetVideo,
location: PetLocation, description, updatedAt? }`.
- `PetIdentity`: `{ name?, species: PetSpecies, breed, isMixedBreed: bool, gender: PetGender,
  birthDate: ISO date, isBirthDateEstimated: bool, color, markings?, origin? }`
- `PhysicalCharacteristics`: `{ size: PetSize, currentWeightKg: number, expectedAdultWeightKg?,
  bodyCondition?, coatType?: CoatType, eyeColor? }`
- `PetImage`: `{ id, src, alt, width?, height?, isPrimary? }`
- `PetVideo`: `{ url, poster?, title?, durationSeconds? }`
- `PetLocation`: `{ province, city, district?, approximateAddress?,
  exactAddressSharedAfterConfirmation: bool, visitAvailable: bool }`

### 2.2 `health` (`PetHealthInfo`)
`{ status: HealthStatus, lastVetVisit?, veterinaryVisits: VeterinaryVisit[],
vaccinations: VaccinationRecord[], dewormings: DewormingRecord[],
parasitePrevention: ParasitePreventionRecord[], microchip: MicrochipInfo,
isNeuteredOrSpayed: bool, geneticTests: GeneticTestResult[], healthCertificate?: HealthCertificate,
knownIssues: HealthIssue[], allergies: AllergyInfo[], medications: MedicationInfo[], specialNeeds? }`.
Sub-record fields are in `src/types/pet.ts:254-359` (each has `id` + type-specific fields + optional
`documentUrl`). All arrays are **required** (may be empty).

### 2.3 `temperament`, `environment`, `feeding`, `care`, `pedigree?`, `documents`, `verification`
- `TemperamentTraits` (`pet.ts:382`): energy/goodWith*/training/house/leash/crate/socialization/
  separationAnxiety/aggression/vocalization/preyDrive/description.
- `LivingEnvironmentCompatibility` (`pet.ts:402`): apartment/house/yard/indoor/outdoor/aloneHours/
  experiencedOwner/childrenMinAge/otherDogs/otherCats/notes.
- `FeedingInfo` (`pet.ts:418`), `CareInfo` (`pet.ts:432`): mostly optional strings/numbers.
- `PedigreeInfo` (`pet.ts:450`): `{ isPurebred, registryName?, registrationNumber?, documentUrl?,
  breedingRights: BreedingRights, sire?: PedigreeParent, dam?: PedigreeParent }`.
- `PetDocument[]` (`pet.ts:462`): `{ id, type: DocumentType, title, description?, documentUrl,
  verified: bool, uploadedAt }`.
- `PetVerification` (`pet.ts:656`): `{ level: VerificationLevel, identityVerified, ownershipVerified,
  healthVerified, photosVerified, documentsVerified, lastVerifiedAt? }` (all booleans required).

### 2.4 `sale?` (`PetSaleListing`) — present when `kind === "sale"`
`{ id, petId, slug, title, seller: SellerInfo, transaction: PetTransactionInfo,
status: SaleListingStatus, delivery: DeliveryOptions, healthGuarantee: HealthGuarantee,
reasonForSelling?, reservedUntil?, soldAt?, viewCount, favoriteCount, inquiryCount, shareCount,
listedAt, updatedAt }`.
- **`seller` (pet `SellerInfo`, `pet.ts:474`)**: `{ id, name, type: SellerType, avatarUrl?,
  isVerified, memberSince, city, responseTimeHours, rating, reviewCount, successfulSalesCount,
  activeListingsCount, allowsInPersonVisit, phoneVerified, chatAvailable, breederLicenseNumber? }`.
- **`transaction` (`PetTransactionInfo`, `pet.ts:495`)**: `price` (**RIAL/IRR** — see OQ-MONEY-1),
  `oldPrice?` (Rial), `isPriceNegotiable, depositRequired, depositAmount?, depositRefundable?,
  paymentMethods: PaymentMethod[], platformProtectedPayment, salesContractAvailable,
  invoiceAvailable, ownershipTransferIncluded, buyerCanInspectBeforePurchase, includedItems?`.
- `DeliveryOptions` (`pet.ts:515`): `transportCost?` is **Rial**; `costPayer: CostPayer`.
- `HealthGuarantee` (`pet.ts:529`).
- Counts (`viewCount`/`favoriteCount`/`inquiryCount`/`shareCount`) are **required numbers**; never
  fabricate — return real counters or 0.

### 2.5 `adoption?` (`PetAdoptionListing`) — present when `kind === "adoption"`
`{ id, petId, slug, title, status: AdoptionStatus(pet, 6 values), adoption: AdoptionInfo,
shelter: ShelterInfo, intake: IntakeInfo, isUrgent, isLongStay, viewCount, favoriteCount,
inquiryCount, shareCount, listedAt, updatedAt, reservedUntil?, adoptedAt? }`.
- `AdoptionInfo` (`pet.ts:580`): `fee: AdoptionFee` (`amount` **Rial**), `requirements:
  AdoptionRequirement[]`, trial/return/sterilization/contract/homeVisit/followUp fields.
- `ShelterInfo` (`pet.ts:609`): a **lightweight** shelter projection (≠ `ShelterDetail` §3):
  `{ id, name, logoUrl?, description?, isVerified, isRegisteredNonprofit, registrationNumber?, city,
  address?, phone?, operatingHours?, responseTimeHours, rating, reviewCount, totalAdoptionsCount,
  activeListingsCount, phoneVerified, websiteUrl?, socialMediaUrl? }`.
- `IntakeInfo` (`pet.ts:596`).

**Flat wire `petSchema`**: `name, species, breed, gender, birthDate, size, neutered: bool,
microchipped: bool, color, city, province, description, image, kind, priceToman` + `lifecycle,
ownerId, slug, status(available|reserved|sold|adopted|unavailable), images[]`.

**Gap → OQ-PET-1 (critical):** the wire collapses `pet`+`sale`/`adoption` into one flat record with a
single `id` (UI has `pet.id` ≠ `sale.id`/`adoption.id` + `petId` FK). It omits **all** of health,
temperament, environment, feeding, care, pedigree, documents, verification, the seller/shelter
objects, transaction/delivery/guarantee, intake, and the counters. `neutered`/`microchipped` booleans
map to `health.isNeuteredOrSpayed` / `health.microchip.isChipped`. Wire `status` (5 values) is a
**different enum** from `SaleListingStatus` (3) and pet `AdoptionStatus` (6) — OQ-PET-STATUS.
`priceToman` (Toman) vs `transaction.price` (Rial) — OQ-MONEY-1. The backend must return the full
`PetDetails` aggregate; the flat DTO is insufficient for `/Pets/{id}` and `/Shelters/PetDetail/{id}`.

---

## 3. Shelter — `ShelterDetail`

Source: `src/types/shelter.ts`. Consumed by `getShelter`, `views/Shelters/**`, `ShelterCard`,
catalog adapter `shelterCardFromDetail`.

Top level: `{ id, slug, identity, media, description, contact, location, hours, statistics, animals,
services, adoption, donation, facilities, team, social, verification, metadata, status, rating }`.

| Group | Type (source `shelter.ts`) | Key fields |
| --- | --- | --- |
| `identity` | `ShelterIdentity:73` | `name, legalName?, type: ShelterType, tagline?, foundedYear?, logo?, rating: number, reviewCount: number` |
| `media` | `ShelterMedia:85` | `coverImage: string, gallery: ShelterImage[], videos?: ShelterVideo[]` |
| `description` | `ShelterDescription:109` | `short, about, mission?, story?, values?: string[]` |
| `contact` | `ShelterContact:117` | `phone?, emergencyPhone?, email?, website?, preferredContactMethod?` |
| `location` | `ShelterLocation:126` | `address, addressLine2?, city, state?, country, postalCode?, coordinates?{lat,lng}, timezone?, directions?, parkingAvailable?, publicTransportAvailable?` |
| `hours` | `ShelterHours:148` | per-weekday `OpeningHours[]{open,close}?`, `holidays?` |
| `statistics` | `ShelterStatistics:165` | `animalsCurrentlyInCare, animalsAvailableForAdoption, animalsAdopted, animalsRescued, animalsFostered?, volunteers?, staffMembers?, successRate?` |
| `animals` | `ShelterAnimals:180` | `total, byType: {type: AnimalType, count}[], featured?: ShelterAnimal[]` |
| `services` | `ShelterService[]:213` | `{ type: ServiceType, title, description, available: bool }` |
| `adoption` | `AdoptionInformation:223` | `available, requirements: string[], process: AdoptionStep[], fees?: AdoptionFee[], applicationUrl?, contactForAdoption?` |
| `donation` | `DonationInformation:255` | `acceptsDonations, methods: DonationMethod[], suggestedAmounts?, currency?, recurringDonationAvailable?, donationUrl?` |
| `facilities` | `ShelterFacilities:279` | capacity/spaces/clinic/quarantine/play/grooming/accessibility/description/features |
| `team` | `ShelterTeamMember[]:297` | `{ id, name, role, image?, bio? }` |
| `social` | `ShelterSocialLinks:309` | instagram/facebook/youtube/tiktok/twitter (all optional) |
| `verification` | `ShelterVerification:317` | `status: VerificationStatus, verifiedAt?, verifiedBy?, badges?: ShelterBadge[]` |
| `metadata` | `ShelterMetadata:337` | `createdAt, updatedAt, lastVerifiedAt?, seo?{title,description,keywords,ogImage}` |
| `status` | `ShelterStatus` | active/temporarily_closed/full/inactive |
| `rating` | `Rating` (§1.3) | |

`ShelterAnimal` (`shelter.ts:193`): `{ id, name, slug, type: AnimalType, breed, age: string,
gender: AnimalGender, image, adoptionStatus: AdoptionStatus(shelter, 3 values), shortDescription? }`.
**Note:** shelter `AdoptionStatus` (available/pending/adopted) ≠ pet `AdoptionStatus` (6 values) —
OQ-SHELTER-ADOPTION-STATUS. `AnimalType` (dog/cat/bird/**rabbit**/reptile/other) ≠ `PetSpecies`
(dog/cat/bird/**fish**/**rodent**/reptile) — OQ-TAXONOMY.

**Flat wire `shelterSchema`**: `name, type, tagline, shortDescription, about, phone, email, website,
address, city, country, coverImage` + `lifecycle, ownerId, slug, status(active|inactive),
verification(unverified|pending|verified|rejected)`.

**Gap → OQ-SHELTER-1 (critical):** wire omits media gallery/videos, hours, statistics, animals,
services, adoption, donation, facilities, team, social, metadata.seo, rating, identity.rating/
reviewCount. Wire `status` has 2 values vs domain 4 (OQ-SHELTER-STATUS); wire `verification` has 4
(incl. `rejected`) vs domain `VerificationStatus` 3 (OQ-SHELTER-VERIFY). `AdoptionFee.amount` /
`DonationInformation` money units are **unconfirmed** (domain has `currency: string`) — OQ-MONEY-1.
The backend must return the full `ShelterDetail`; the flat DTO only supports the create/edit form.

---

## 4. Blog — three representations (must be reconciled)

| Representation | Source | Shape | Used by |
| --- | --- | --- | --- |
| **Storefront `BlogPost`** | `src/views/Blog/blog-post-details/types.ts` | rich: `content: BlogPostContentBlock[]`, `author/category/tags` objects, `seo`, `stats`, `relatedPosts` | `/Blog/{id}` detail view |
| **List `BlogListItem`** | `src/lib/blog/types.ts` | flat projection: `id, href, title, excerpt, imageSrc, authorName?, authorAvatarUrl?, readingTimeMinutes?, category?, publishedAt?(ISO), publishedAtDisplay?` | `/Blog` list |
| **Admin `DemoArticle`** | `src/features/dashboard/types.ts:131` | flat: `body` **plain text**, `author` **string**, `category` **string**, `tags: string[]`, `seoTitle`, `metaDescription`, `canonicalUrl?` | `/admin/blog` CMS |
| **Wire `articleSchema`** | `src/lib/api/schemas.ts:47` | flat: `body` 50–30000, `authorName`, `category` string, `tags: string[]`, `seoTitle`, `metaDescription`, `canonicalPath?`, `publishedAt` nullable, `readingTimeMinutes` | proposed DTO |

### 4.1 Storefront `BlogPost` (Confirmed — the detail page renders this)
`{ id, slug, title, excerpt, coverImage: BlogPostImage, category: BlogPostCategory,
tags: BlogPostTag[], author: BlogPostAuthor, status: BlogPostStatus, publishedAt, updatedAt?,
readingTimeMinutes, content: BlogPostContentBlock[], seo: BlogPostSeo, stats: BlogPostStats,
relatedPosts: RelatedBlogPost[] }`.
- `BlogPostImage`: `{ id, url, alt, caption?, width?, height? }`.
- `BlogPostAuthor`: `{ id, name, slug, avatarUrl?, bio?, role? }`.
- `BlogPostCategory`/`BlogPostTag`: `{ id, name, slug }`.
- `BlogPostStatus`: **draft/scheduled/published/archived** (4 — includes `scheduled`).
- `BlogPostContentBlock` discriminated union on `type`: `paragraph{text}`, `heading{level:2|3|4,text}`,
  `image{image}`, `quote{quote{text,author?}}`, `list{listStyle,items[]}`,
  `callout{callout{variant,title?,text}}`, `video{video{url,provider,title?}}`. Each has `id`.
- `BlogPostSeo`: `{ metaTitle, metaDescription, canonicalUrl?, ogImage?, noIndex?, noFollow? }`.
- `BlogPostStats`: `{ views, likes, commentsCount, rating{average,count,distribution} }`.
- `RelatedBlogPost`: `{ id, title, slug, excerpt, image, publishedAt, readingTimeMinutes, category }`.

**Gap → OQ-BLOG-1 (critical):** the wire `articleSchema` and admin `DemoArticle` store `body` as
**plain text** and `author`/`category` as **strings**; the storefront requires **content blocks** and
**objects**. The admin editor cannot currently produce a block-structured `BlogPost`. The backend
must decide the canonical article body representation (blocks vs plain text vs markdown) and how the
CMS maps to it. OQ-BLOG-BODY. `BlogPostStatus.scheduled` is absent from wire/admin (OQ-BLOG-STATUS).
Wire `tags: string[]` vs storefront `BlogPostTag[]` objects (OQ-BLOG-TAGS). Wire `canonicalPath` vs
domain `canonicalUrl` (naming). `authorName` (wire) vs `author` string (admin) vs `author` object
(storefront). **Do not silently pick one** — this is an owner decision.

---

## 5. Order — `DemoOrder` (Confirmed) and wire `orderSchema`

Source: `src/features/dashboard/types.ts:46`. The demo order **is** the contract the panels render;
the wire `orderSchema` matches it closely (the best-aligned entity).

| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| `id` | `id` | ✓ | |
| `number` | string | ✓ | human order number |
| `sellerId` | `id` | ✓ | FK → seller |
| `buyerName` | string | ✓ | no buyer id in demo |
| `items` | `DemoOrderItem[]` | ✓ | ≥ 1 |
| `status` | `OrderStatus` | ✓ | pending/confirmed/shipped/completed/cancelled/refunded |
| `createdAt` | `timestamp` | ✓ | |
| `updatedAt` | `timestamp` | ✓ | |
| `completedAt` | `timestamp` | opt | set on → completed |
| `cancelledAt` | `timestamp` | opt | set on → cancelled |
| `refundedAt` | `timestamp` | opt | set on → refunded |
| `refundToman` | `money` | ✓ | full refund uses status `refunded`; partial keeps `completed` |
| `commissionRateBps` | integer 0–10000 | ✓ | snapshot of seller rate at order time |

`DemoOrderItem`: `{ productId, variantId, productTitle, variantLabel, quantity: int ≥ 1,
unitPriceToman: money }` — **snapshot** fields so historical orders survive product edits/deletion.

**Wire `orderSchema`** adds `lifecycle.version` and is otherwise identical, **except** it omits the
event timestamps `completedAt`/`cancelledAt`/`refundedAt` (OQ-DATE-1) — these drive trends, activity,
and financials and **must** be returned. Financials are **derived** (§5.1), not stored.

### 5.1 `OrderFinancials` (derived — `domain/money.ts orderFinancials`)
`{ subtotalToman, refundToman, netSalesToman, commissionToman, sellerEarningsToman }`.
- `subtotalToman = Σ(unitPriceToman × quantity)`.
- Non-realized status (not completed/refunded) → all zero except subtotal.
- `refundToman = clamp(order.refundToman, 0, subtotal)`; `netSalesToman = subtotal − refund`.
- `commissionToman = round(netSales × bps / 10000)` (BigInt half-up).
- `sellerEarningsToman = netSales − commission`.
The backend may compute these server-side and return them, or return the raw order and let the client
derive (current behavior). **Inferred** — recommend returning them to avoid duplicating money math.

---

## 6. Payout — `DemoPayout` (Confirmed) and wire `payoutSchema`

Source: `types.ts:67`. `{ id, sellerId, amountToman: money, status: PayoutStatus,
requestedAt: timestamp, decidedAt?, paidAt?, decisionNote? }`.
Wire `payoutSchema` = `lifecycle + sellerId, amountToman, status, decisionNote?` — **omits**
`requestedAt`/`decidedAt`/`paidAt` (OQ-DATE-1). `requestedAt` is required by the UI (payout table
sorts on it); `decidedAt`/`paidAt` drive the ledger. The backend must return them.

---

## 7. Moderation entities

### 7.1 `DemoReport` (Confirmed — `types.ts:97`)
`{ id, targetType: ReportableContentType, targetId, targetTitle, contentSnapshot?, parentEntityId?,
reporterName, reason: ReportReason, details?, createdAt, status: ReportStatus,
assignedModerator?, decision?: ReportDecision, decisionNote?, decidedAt? }`.
- `targetType` ∈ comment/qa/product/pet/shelter/blog-post/profile/other.
- `contentSnapshot` preserves original text for non-editable targets (comment/qa/profile).
- Truncation on create (`addDemoReport`): targetId 120, targetTitle 200, contentSnapshot 2000,
  reporterName 80, details 500.

**Wire `reportSchema`** = discriminated union on `reason` + `lifecycle, status, decision (nullable),
assignedModeratorId (nullable)`. **Divergences:** wire `assignedModeratorId` (id) vs demo
`assignedModerator` (name string) — OQ-REPORT-1; wire omits `targetTitle`, `contentSnapshot`,
`parentEntityId`, `reporterName`, `details`, `createdAt`, `decidedAt`, `decisionNote`. Wire
`targetType` includes `blog-post` while favorites use `blog` — OQ-REPORT-TYPE. The moderation queue
renders the demo shape; the backend must return it.

### 7.2 `ContentModerationState` (Confirmed — `types.ts:78`)
`{ state: "active"|"review"|"hidden", updatedAt: timestamp, note?, reportId? }`, keyed by
`contentKey = "${entityType}:${id}"` (entityType ∈ product/pet/shelter/article). This is the shared
entity visibility map. Wire `ContentState` input = `{ state, note }`. **Note:** wire product
`visibility` enum is `active|review|hidden` (same values) — the product DTO's `visibility` and this
map are two representations of one concept (OQ-PRODUCT-1).

### 7.3 `DemoAuditEntry` (Confirmed — `types.ts:117`)
`{ id, at: timestamp, actor: "admin"|"provider"|"visitor", action: string,
entityType: "order"|"payout"|"report"|"article"|"product"|"pet"|"shelter", entityId, summary,
reason? }`. Wire `auditSchema` uses **`actorId: id`** instead of `actor` label, and `entityType` is a
free string(1,40). **Divergence OQ-AUDIT-ACTOR:** the UI renders the `actor` label (admin/provider/
visitor) and a fixed `entityType` union; the wire carries an `actorId`. The backend must decide
whether to return an actor label, an actor id, or both. Audit log is capped at 200 entries
(`withAudit`), newest first.

---

## 8. Engagement entities (Confirmed shapes; writes Unconfirmed)

### 8.1 `CommentsType` — `src/data/Comments.ts:2` (Confirmed)
`{ id: string, profileName: string, profileImage: string, text: string, date: string,
likes: number, disLikes: number, rate: number, isBuyer: boolean }`. The wire `commentSchema` is
minimal: `{ text, rating } + lifecycle, authorName`. **Gap OQ-COMMENT-1:** the UI renders richer
comment objects (`profileImage` avatar, `date`, `likes`/`disLikes` helpful counts, `rate`, `isBuyer`
verified-purchase badge) than the wire DTO; field names differ (`rate` vs `rating`, `profileName` vs
`authorName`). `CommentForm` is **inert** (disabled submit, `role="status"` unavailable). Comment
**creation** is Unconfirmed — no working write path exists.

### 8.2 `QAItem` / `Answers` — `src/data/qa-mock.ts:2,11` (Confirmed)
`Answers = { profileName: string, profileImage: string, text: string, date: string, likes: number,
disLikes: number }`; `QAItem = { id: string, question: string, answers: Answers[] }`. The wire
`questionSchema` is `{ text } + lifecycle, authorName, answer: string|null` (**single** answer).
**Gap OQ-QA-1:** the UI renders **multiple** answers per question with author/avatar/vote metadata;
the wire models one nullable answer string. `getQAItems()` returns **all** mock items (no per-entity
filter) though the proposed path is `/content/{type}/{id}/questions`. QA forms are **inert**.
Creation/answer writes Unconfirmed.

---

## 9. Wallet & Ledger (Confirmed UI shape; wire diverges)

### 9.1 `WalletSummary` — `domain/finance.ts:19` (the UI shape)
`{ sellerId, availableToman, pendingEarningsToman, reservedToman, paidOutToman, netEarningsToman,
salesToman, refundsToman }` — all integer Toman. **`availableToman` can be negative**
(`available − reserved`). Derived by `walletSummary(orders, payouts, sellerId, asOf)`:
- `available` = Σ ledger amounts with `availableAt ≤ asOf`, minus `reserved`.
- `reserved` = Σ requested/approved payouts with `requestedAt ≤ asOf`.
- `pendingEarnings` = Σ ledger amounts with `availableAt > asOf` (the 7-day hold).
- `paidOut` = Σ |payout_paid|; `netEarnings` = Σ all ledger amounts.
- `sales`/`refunds` = Σ realized-order netSales/refund.

**Wire `walletSchema`**: `{ sellerId, earnedToman, refundedToman, commissionToman, reservedToman,
paidToman, availableToman }` — **different field names** and **all `money` (non-negative)**.
**Gap OQ-WALLET-1 (critical):** wire lacks `pendingEarningsToman`/`netEarningsToman`/`salesToman`;
renames `paidOutToman`→`paidToman`, adds `earnedToman`/`commissionToman`; and forbids the negative
`availableToman` the UI produces. The backend must return the `WalletSummary` shape (or the UI must
change — owner decision).

### 9.2 `LedgerEntry` — `domain/finance.ts:7` (Confirmed; **no wire endpoint**)
`{ id, sellerId, type: "sale_credit"|"refund_debit"|"payout_paid", amountToman: signed int,
at: timestamp, availableAt: timestamp, orderId?, payoutId? }`. **Derived, never stored**
(`buildSellerLedger`) so replaying a sale cannot double-credit. `sale_credit` = subtotal −
grossCommission at `completedAt`, available +7 days; `refund_debit` = −(refund − refundCommission);
`payout_paid` = −amount at `paidAt`.
**Gap OQ-LEDGER-1 (critical):** the wallet transactions page (`/dashboard/wallet/transactions`)
renders this ledger, but **no wire schema or proposed endpoint exists for it**. The backend must add
a ledger/transactions listing contract. Amounts are **signed** (wire `money` is non-negative — a
ledger needs a signed integer type).

---

## 10. Provider / Seller

### 10.1 `DemoSeller` (Confirmed — `types.ts:23`)
`{ id, name, status: "active"|"pending"|"suspended", city, joinedAt: timestamp,
commissionRateBps: int }`. **Product sellers only** — pet listers/shelter operators are derived from
listings (`demoProviderRecordsFor`).

### 10.2 `DemoProviderRecord` (Confirmed — `types.ts:200`)
`{ id, name, kind: "seller"|"pet_lister"|"shelter_operator", sourceLabel }` — the workspace switcher
record. Wire `providerSchema` = `{ id, name, kind, city, status, joinedAt, commissionRateBps? }`
(matches `DemoSeller` + kind). The admin provider registry (`/admin/users`) renders provider records;
`sourceLabel` is a UI-derived display string (Inferred — backend may return it or the client derives).

---

## 11. Analytics result shapes (Confirmed — all derived client-side today)

`domain/selectors.ts` computes every dashboard widget from the full `DashboardData`. **No aggregation
endpoint exists.** The shapes the backend would need to return (or the client keeps deriving) are:
`SellerMetrics`, `AdminMetrics`, `TrendPoint`, `ListingTrendPoint`, `ProductPerformanceRow`,
`SellerPerformanceRow`, `ShelterPerformanceRow`, `ListingPerformanceRow`, `ListingMetrics`,
`ActivityItem`, and the distribution/count helpers. Full field lists are in
[endpoints/analytics.md](../endpoints/analytics.md) and [endpoints/activity.md](../endpoints/activity.md).
Wire `analyticsSchema` is a generic `{ from, to, metrics[{key,value,unit}], series[{date,value}] }`
envelope that **does not match** any specific widget shape — OQ-ANALYTICS (critical).

---

## 12. Shopping view-models (Confirmed; client-only today)

`src/features/shopping/model.ts`: `ShopItem`, `CartLine{item,quantity}`, `FavoriteItem`
(discriminated union product/pet/shelter/blog + `CardSnapshot`), `AdoptionItem`, `ShoppingData`.
These are **client view-models**, not wire DTOs. The wire equivalents are `favoriteSchema`
`{type,entityId}`, `cartLineSchema`/`cartSchema`, `adoptionSchema{petId,savedAt}` — far thinner (they
carry ids, not display snapshots). See [endpoints/shopping.md](../endpoints/shopping.md) and
OQ-SHOP-1. Composite client keys (`favoriteId`, `cartLineId`) are **not** wire ids.