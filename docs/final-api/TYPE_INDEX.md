# Type Index

Canonical registry of every domain, contract, and view-model type, with its source file and layer.
**A = Domain/Entity, B = API Contract (wire), C = UI/View Model.** Use this to find the single source
of truth for a type and to avoid duplicate definitions. Field-level schemas:
[schemas/entities.md](schemas/entities.md). Enums: [schemas/enums.md](schemas/enums.md).

---

## A. Domain / Entity types

| Type | File | Notes |
| --- | --- | --- |
| `PetFoodProduct` | `src/types/product.ts` | Rich product aggregate (brand/category/subCategory/seller/petTarget/food/origin/specifications/variants/badges/rating/qaItems/commentitems). |
| `ProductVariant` | `src/types/product.ts` | id, label, sku, package, shipping, price (Toman), oldPrice?, stockCount, inStock, expirationDate. |
| `ProductSpecification` | `src/types/product.ts` | `{label, value}` free-text pairs. |
| `SellerInfo` | `src/types/product.ts` | id, name, processingDays, returnPolicy (shared by product/pet sale). |
| `Rating` | `src/components/common/rating/types.ts` | `{average, count, distribution}`. |
| `RatingDistributionData` | `src/components/common/rating/types.ts` | `{1..5: number}`. |
| `PetDetails` | `src/types/pet.ts` | Aggregate: pet, kind, health, temperament, environment, feeding, care, pedigree?, documents, verification, sale?/adoption?. |
| `Pet` | `src/types/pet.ts` | id, identity, physical, images, video?, location, description, updatedAt?. |
| `PetIdentity` | `src/types/pet.ts` | name?, species, breed, isMixedBreed, gender, birthDate, isBirthDateEstimated, color, markings?, origin?. |
| `PhysicalCharacteristics` | `src/types/pet.ts` | size, coat, weight?, etc. |
| `PetImage` | `src/types/pet.ts` | id, src, alt, width?, height?, isPrimary?. |
| `PetLocation` | `src/types/pet.ts` | province, city, district?, approximateAddress?, exactAddressSharedAfterConfirmation, visitAvailable. |
| `PetHealthInfo` | `src/types/pet.ts` | vaccinations, dewormings, parasitePrevention, microchip, geneticTests, healthCertificate, knownIssues, allergies, medications, veterinaryVisits, isNeuteredOrSpayed, status. |
| `TemperamentTraits` | `src/types/pet.ts` | energy, socialization, separationAnxiety, vocalization, preyDrive, aggression, training, etc. |
| `LivingEnvironmentCompatibility` | `src/types/pet.ts` | environment compatibility flags. |
| `FeedingInfo` | `src/types/pet.ts` | diet/feeding details. |
| `CareInfo` | `src/types/pet.ts` | grooming/care details. |
| `PedigreeInfo` | `src/types/pet.ts` | pedigree (optional). |
| `PetDocument` | `src/types/pet.ts` | type (DocumentType), url, etc. |
| `PetVerification` | `src/types/pet.ts` | level (VerificationLevel), identityVerified, ownershipVerified, healthVerified, photosVerified, documentsVerified. |
| `PetSaleListing` | `src/types/pet.ts` | id, petId, slug, title, seller, transaction, status (SaleListingStatus), delivery, healthGuarantee, reasonForSelling?, reservedUntil?, soldAt?, counters, listedAt, updatedAt. |
| `PetTransactionInfo` | `src/types/pet.ts` | **price in RIAL (IRR)**, oldPrice?, isPriceNegotiable, deposit*, paymentMethods, platformProtectedPayment, etc. |
| `PetAdoptionListing` | `src/types/pet.ts` | id, petId, slug, title, status (AdoptionStatus 6), adoption, shelter, intake, isUrgent, isLongStay, counters, listedAt, updatedAt, reservedUntil?, adoptedAt?. |
| `AdoptionInfo` | `src/types/pet.ts` | fee {type, amount, items, includedServices}, requirements[], trialPeriodDays?, etc. |
| `ShelterInfo` | `src/types/pet.ts` | id, name, logoUrl?, description, isVerified, isRegisteredNonprofit, city, address, phone, websiteUrl?, counters. |
| `IntakeInfo` | `src/types/pet.ts` | intakeDate, reason (IntakeReason), isFostered. |
| `ShelterDetail` | `src/types/shelter.ts` | Rich shelter aggregate (identity/media/description/contact/location/hours/statistics/animals/services/adoption/donation/facilities/team/social/verification/metadata/status/rating). |
| `ShelterIdentity` | `src/types/shelter.ts` | name, type, tagline?, rating, reviewCount. |
| `ShelterMedia` | `src/types/shelter.ts` | coverImage, gallery, videos?. |
| `ShelterDescription` | `src/types/shelter.ts` | short, about, mission?, story?, values?. |
| `ShelterContact` | `src/types/shelter.ts` | phone?, email?, website?, etc. |
| `ShelterLocation` | `src/types/shelter.ts` | address, city, country, etc. |
| `ShelterHours` | `src/types/shelter.ts` | opening hours. |
| `ShelterStatistics` | `src/types/shelter.ts` | animalsCurrentlyInCare, animalsAvailableForAdoption, animalsAdopted, animalsRescued. |
| `ShelterAnimals` | `src/types/shelter.ts` | total, byType[]. |
| `ShelterService` | `src/types/shelter.ts` | type (ServiceType), etc. |
| `AdoptionInformation` | `src/types/shelter.ts` | available, requirements[], process[], fees[]. |
| `DonationInformation` | `src/types/shelter.ts` | acceptsDonations, methods[] (DonationMethodType). |
| `ShelterFacilities` | `src/types/shelter.ts` | facilities flags. |
| `ShelterTeamMember` | `src/types/shelter.ts` | team member. |
| `ShelterSocialLinks` | `src/types/shelter.ts` | social links. |
| `ShelterVerification` | `src/types/shelter.ts` | status (VerificationStatus 3). |
| `ShelterMetadata` | `src/types/shelter.ts` | createdAt, updatedAt, seo?. |
| `BlogPost` | `src/views/Blog/blog-post-details/types.ts` | Storefront article: content blocks, rich author/category/tags, stats, relatedPosts, seo. |
| `BlogPostContentBlock` | `src/views/Blog/blog-post-details/types.ts` | Discriminated union: paragraph/heading/image/quote/list/callout/video. |
| `BlogPostImage` | `src/views/Blog/blog-post-details/types.ts` | id, url, alt, caption?, width?, height?. |
| `BlogPostAuthor` (storefront) | `src/views/Blog/blog-post-details/types.ts` | id, name, slug, avatarUrl?, bio?, role?. |
| `BlogPostCategory` / `BlogPostTag` | `src/views/Blog/blog-post-details/types.ts` | {id, name, slug}. |
| `BlogPostSeo` | `src/views/Blog/blog-post-details/types.ts` | metaTitle, metaDescription, canonicalUrl?, ogImage?, noIndex?, noFollow?. |
| `BlogPostStats` | `src/views/Blog/blog-post-details/types.ts` | views, likes, commentsCount, rating {average, count, distribution}. |
| `RelatedBlogPost` | `src/views/Blog/blog-post-details/types.ts` | id, title, slug, excerpt, image, publishedAt, readingTimeMinutes, category. |
| `CommentsType` | `src/data/Comments.ts` | id, profileName, profileImage, text, date (Jalali), likes, disLikes, rate, isBuyer. |
| `QAItem` / `Answers` | `src/data/qa-mock.ts` | QAItem {id, question, answers[]}; Answers {profileName, profileImage, text, date, likes, disLikes, isBuyer}. |
| `BlogPostPreview` | `src/data/blog-posts.ts` | id, slug, title, description, imageSrc, author {name, avatarUrl?}, readingTimeMinutes, category, publishedAt (Jalali). |
| `BlogPostAuthor` (preview) | `src/data/blog-posts.ts` | {name, avatarUrl?} — **different from storefront BlogPostAuthor**. |

### Dashboard domain (admin/provider)

| Type | File | Notes |
| --- | --- | --- |
| `DashboardData` | `src/features/dashboard/types.ts` | Root snapshot: products, pets, shelters, sellers, orders, payouts, reports, contentStates, auditLog, articles. |
| `DemoSeller` | `src/features/dashboard/types.ts` | id, name, status, city, joinedAt, commissionRateBps. |
| `DemoOrder` / `DemoOrderItem` | `src/features/dashboard/types.ts` | order + line snapshots; event timestamps; refundToman; commissionRateBps. |
| `DemoPayout` | `src/features/dashboard/types.ts` | id, sellerId, amountToman, status, requestedAt, decidedAt?, paidAt?, decisionNote?. |
| `DemoReport` | `src/features/dashboard/types.ts` | id, targetType, targetId, targetTitle, contentSnapshot?, parentEntityId?, reporterName, reason, details?, createdAt, status, assignedModerator? (name), decision?, decisionNote?, decidedAt?. |
| `ContentModerationState` | `src/features/dashboard/types.ts` | state (active/review/hidden), updatedAt, note?, reportId?. |
| `DemoAuditEntry` | `src/features/dashboard/types.ts` | id, at, actor (label), action, entityType, entityId, summary, reason?. |
| `DemoArticle` | `src/features/dashboard/types.ts` | Admin CMS article: plain body, author string, tags string[], seoTitle, metaDescription, canonicalUrl?. |
| `DemoProviderRecord` | `src/features/dashboard/types.ts` | id, name, kind, sourceLabel. |
| `OrderFinancials` | `src/features/dashboard/domain/money.ts` | subtotalToman, refundToman, netSalesToman, commissionToman, sellerEarningsToman. |
| `FinancialTotals` | `src/features/dashboard/domain/finance.ts` | gmv, completedSales, netSales, refunds, commission, sellerEarnings, completedOrders, refundedOrders, cancelledOrders, openOrders. |
| `LedgerEntry` | `src/features/dashboard/domain/finance.ts` | id, sellerId, type, amountToman (signed), at, availableAt, orderId?, payoutId?. **No wire endpoint.** |
| `WalletSummary` | `src/features/dashboard/domain/finance.ts` | sellerId, availableToman (can be negative), pendingEarningsToman, reservedToman, paidOutToman, netEarningsToman, salesToman, refundsToman. |
| `SellerMetrics` / `AdminMetrics` / `ListingMetrics` | `src/features/dashboard/domain/selectors.ts` | Dashboard KPI read models. |
| `TrendPoint` / `ListingTrendPoint` | `src/features/dashboard/domain/selectors.ts` | Time-series points (order: gmv/netSales/commission/orders; listing: added/outcomes). |
| `ProductPerformanceRow` / `SellerPerformanceRow` / `ListingPerformanceRow` / `ShelterPerformanceRow` | `src/features/dashboard/domain/selectors.ts` | Performance table rows. |
| `ActivityItem` | `src/features/dashboard/domain/selectors.ts` | Activity feed item (kind, entityType, entityId, href?, amountToman?, etc.). |
| `DateRange` | `src/features/dashboard/domain/time.ts` | {from, to}; presets 7/30/90/180/365 days; DEMO_ANCHOR. |

## B. API Contract types (wire — `src/lib/api/schemas.ts`)

| zod schema / DTO | Kind | Notes |
| --- | --- | --- |
| `roleSchema`, `sessionSchema` | enum/object | `roleSchema`: the five business roles consumed by [AUTHORIZATION.md](AUTHORIZATION.md). `sessionSchema`: the session shape business operations may rely on; the session contract itself (fields, lifecycle) is implemented and specified in [final-auth-system/](final-auth-system/README.md) — out of scope here. |
| `problemSchema` | object | Proposed error envelope. |
| `pageQuerySchema` | object | List query (arrays = repeated keys). |
| `productInputSchema` / `productSchema` (`ProductDto`) | input/entity | **Flat** — diverges from `PetFoodProduct`. |
| `petInputSchema` / `petSchema` (`PetDto`) | input/entity | **Flat** — diverges from `PetDetails`. |
| `shelterInputSchema` / `shelterSchema` (`ShelterDto`) | input/entity | **Flat** — diverges from `ShelterDetail`. |
| `articleInputSchema` / `articleSchema` (`ArticleDto`) | input/entity | Plain body ≈ `DemoArticle`, not `BlogPost`. |
| `favoriteInputSchema` / `favoriteSchema` | input/entity | `{type, entityId}` ref. |
| `cartLineInputSchema` / `cartLineSchema` / `cartSchema` | input/entity | Minimal line + subtotal. |
| `adoptionSchema` | entity | `{petId, savedAt}` ref. |
| `orderStatusSchema` / `orderSchema` | enum/entity | Aligned with `DemoOrder` minus event timestamps. |
| `payoutSchema` | entity | Aligned minus event timestamps. |
| `reportInputSchema` / `reportSchema` | discriminated union | reason-discriminated; missing UI fields. |
| `providerSchema` | entity | ≈ `DemoSeller` + kind. |
| `commentInputSchema` / `commentSchema` | input/entity | Minimal vs `CommentsType`. |
| `questionInputSchema` / `questionSchema` | input/entity | Single answer vs `QAItem.answers[]`. |
| `auditSchema` | entity | actorId vs UI label. |
| `walletSchema` | entity | Field-name/negativity divergence. |
| `analyticsSchema` | entity | Generic vs rich read models. |
| `uploadInputSchema` / `uploadSchema` | input/entity | Presigned upload (no UI integration). |
| `PayoutInput`, `PayoutDecision`, `OrderTransition`, `ReportDecision`, `ReportAssignment`, `ContentState`, `Category`, `Acknowledgement` | input/misc | Mutation payloads. |
| `CredentialInput`, `RegistrationInput`, `RecoveryInput`, `TokenInput`, `ResetInput` | input | Implemented-auth DTOs — specified in [final-auth-system/](final-auth-system/README.md), out of scope here. |

## C. UI / View Model types

| Type | File | Notes |
| --- | --- | --- |
| `BaseCardData` | `src/components/common/card/types.ts` | id (number\|string), title, description, imageSrc, price (string), oldPrice?, avatarFallback, avatarImg (string\|Blob). |
| `ProductCardData` | `src/components/common/card/types.ts` | + discount?, expires?, categorySlug, species, brand?, volume?, href?. |
| `PetCardData` | `src/components/common/card/types.ts` | + href?, species?, breed?, gender?, age?, adoptionStatus?, kind?, city?, isFree?. |
| `SheltersCardData` | `src/components/common/card/types.ts` | **Mongo-style legacy**: _id, name, address, phone, shortDescription, attachmentFile, city?, createdAt, updatedAt, __v. |
| `ProductCategoryCardData` / `PetCategoryCardData` | `src/components/common/card/types.ts` | Category cards. |
| `CatalogItem` | `src/lib/catalog/types.ts` | id, href, title, imageSrc, subtitle?, price? (Toman), oldPrice?, currency? ("IRT"), chips[], category?, species?, gender?, kind?, city?, isFree?, rating?, ratingCount?, location?, isVerified?, isFreeShipping?, original. |
| `CatalogFilterSelection` | `src/lib/catalog/types.ts` | query, categories[], species[], genders[], kinds[], cities[], priceMin?, priceMax?, sort, page. |
| `CatalogPage` | `src/lib/catalog/types.ts` | items, total, page, totalPages, pageSize. |
| `CatalogSortValue` / `CatalogFilterOption` / `CatalogFilterGroup` / `CatalogSortOption` | `src/lib/catalog/types.ts` | Sort/filter view models. |
| `BlogListItem` | `src/lib/blog/types.ts` | id, href, title, excerpt, imageSrc, authorName?, authorAvatarUrl?, readingTimeMinutes?, category?, publishedAt? (ISO), publishedAtDisplay? (Jalali). |
| `BlogSortValue` / `BlogListSelection` | `src/lib/blog/types.ts` | Blog sort (adds reading-asc/desc) + selection. |
| `ShopItem` | `src/features/shopping/model.ts` | Cart/favorite product snapshot. |
| `CartLine` | `src/features/shopping/model.ts` | {item: ShopItem, quantity}. |
| `CardSnapshot` | `src/features/shopping/model.ts` | Denormalized card fields for favorites/adoption. |
| `FavoriteItem` | `src/features/shopping/model.ts` | Discriminated union by type (product/pet/shelter/blog). |
| `AdoptionItem` | `src/features/shopping/model.ts` | id, title, description, image, href, city?, status?, card?. |
| `ProductDraft` / `PetDraft` / `ShelterDraft` | `src/features/dashboard/types.ts` | **Form** models (single-variant product; tri-state pet booleans). |
| `ReportTarget` / `ReportPayload` | `src/lib/report/types.ts` | {id, type, title?}; {target, reason, details?}. |
| `ReportFormValues` | `src/lib/report/schemas.ts` | {reason, details?} (superRefine other⇒details≥5). |
| `CatalogFilterFormValues` | `src/lib/catalog/schemas.ts` | RHF filter form (list fields). |
| `MutationResult` | `src/features/dashboard/data/demo-repository.ts` | `{ok:true} \| {ok:false, reason}` — client-side demo result. |

---

## Duplicate / collision watchlist

| Concept | Types | Resolution |
| --- | --- | --- |
| Article | `BlogPost` (A), `DemoArticle` (A), `articleSchema` (B) | OQ-BLOG-1 — canonical article + projections. |
| Author | `BlogPostAuthor` (storefront, rich) vs `BlogPostAuthor` (preview, {name,avatarUrl?}) vs `authorName` (wire) | Same name, different shapes — disambiguate by module. |
| Adoption status | pet `AdoptionStatus` (6) vs shelter `AdoptionStatus` (3) | OQ — rename shelter variant. |
| Animal kind | `Species`/`PetSpecies` (rodent) vs `AnimalType` (rabbit, other) | OQ-TAXONOMY. |
| Blog token | favorite `blog` vs report `blog-post` | OQ-REPORT-TYPE. |
| Shelter id | `ShelterDetail.id` (string) vs `SheltersCardData._id` (Mongo) | OQ-ID-1 — view artifact. |
| Wallet | `WalletSummary` (A) vs `walletSchema` (B) | OQ-WALLET-1. |
| Visibility | `productSchema.visibility` (B) vs `ContentModerationState.state` (A) | Same values; unify as `ContentState`. |