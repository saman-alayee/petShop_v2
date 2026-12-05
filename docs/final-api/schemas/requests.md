# Request Schemas — inputs mapped to actual forms

Canonical request bodies and query DTOs. Wire inputs are quoted from `src/lib/api/schemas.ts`
(`contractSchemas`); form drafts are quoted from `src/features/dashboard/types.ts` and the form
schemas. Each entry maps the request to the **actual UI form** that produces it, with the validation
the frontend enforces today. Primitives: [shared.md](shared.md). Enums: [enums.md](enums.md).
Response bodies: [entities.md](entities.md) / [responses.md](responses.md).

> **Two input layers exist.** (1) The **wire `*Input` DTOs** (`schemas.ts`) — the proposed server
> contract. (2) The **form drafts** (`ProductDraft`/`PetDraft`/`ShelterDraft`/`articleDraftSchema`) —
> what the UI actually collects. They differ: the drafts are thinner (single variant, inherited
> template fields) and the listing form **builds the rich entity client-side** from a template before
> calling `replaceDemoData`. There is **no create/update API function** today. The backend must accept
> enough to construct the rich entity; the gap between draft and entity is logged per resource.

---

## 1. Product create/update

### 1.1 Wire `productInputSchema` (verbatim)
```
title: string(2,120)
slug: string(2,140) /^[a-z0-9]+(?:-[a-z0-9]+)*$/
shortDescription: string(5,240)
description: string(10,5000)
image: /media/ path
categoryId: id
brandName: string(1,100)
species: string(1,40)
variants: array(1..100) of {
  id, label: string(1,100), sku: string(1,100),
  priceToman: money, stockCount: int(0,1000000), expirationDate?: ISO date
}
processingDays: int(0,60)
returnPolicy: string(0,500)
```
`strictObject` — unknown keys rejected. Server adds `ownerId`, `visibility`, `images`, `lifecycle`.

### 1.2 Actual form `ProductDraft` (`types.ts:151`) + `productDraftSchema`
`{ title, slug, variantId, sellerName, processingDays, returnPolicy, expirationDate,
shortDescription, description, image, price: number, stockCount: number }`.
- **Single variant** (`variantId` selects which template variant to edit); `price`/`stockCount` are
  the chosen variant's. The form does **not** collect multiple variants.
- `price` is **Toman**, validated ≥ 1 (`productDraftSchema`). Input labeled `priceToman`
  (`listing-form.tsx:221`).
- **Inherited from template, NOT editable:** `brand`, `category`, `subCategory`, `petTarget`, `food`,
  `origin`, `specifications`, `rating`. `save()` does `structuredClone(productMock)` and overwrites
  only the draft fields. `seller.id = admin ? "platform" : provider.id`.
- `id`/`sku` client-generated (`crypto.randomUUID`); `slug` from title (lowercase kebab; Persian →
  id fallback).
- `image`: `LocalImagePicker` → `blob:` preview (≤5 MB, `image/*`); blob stripped before persist.

**Gap → OQ-PRODUCT-1:** the draft cannot supply `brand`/`category`/`subCategory`/`petTarget`/`food`/
`origin`/`specifications`/multi-variant. The backend create contract must either (a) accept the full
rich entity, or (b) accept the draft + server-side defaults/template. **Unconfirmed — backend
decision.** The wire `productInputSchema` (multi-variant, `categoryId`, `brandName`) is closer to a
real create contract than the draft, but still lacks the nested objects the detail page renders.

**Validation enforced today (Confirmed):** RHF `onBlur`; `pending` + 180 ms simulated delay; submit
disabled when `pending || (editing && !isDirty)`; `role="alert"` error / `role="status"` success;
generic `invalidField` message (not raw zod text).

---

## 2. Pet create/update

### 2.1 Wire `petInputSchema` (verbatim)
```
name: string(1,80)
species: enum(dog,cat,bird,fish,rodent,reptile)
breed: string(1,80)
gender: enum(male,female)
birthDate: ISO date
size: enum(toy,small,medium,large,giant)
neutered: boolean
microchipped: boolean
color: string(1,60)
city: string(1,80)
province: string(1,80)
description: string(10,3000)
image: /media/ path
kind: enum(sale,adoption)
priceToman: money
```
Server adds `ownerId`, `slug`, `status`, `images`, `lifecycle`.

### 2.2 Actual form `PetDraft` (`types.ts:166`) + `petDraftSchema`
`{ name, sellerName, species, breed, gender, neutered: ""|"yes"|"no", microchipped: ""|"yes"|"no",
birthDate, size, color, city, province, description, image, listingKind, price: number }`.
- `neutered`/`microchipped` are **tri-state strings** (`""|yes|no`) in the form → mapped to booleans
  (`health.isNeuteredOrSpayed`, `health.microchip.isChipped`). Wire uses booleans directly.
- **`price` is RIAL** — input labeled `priceRial` (`listing-form.tsx:235`), stored to
  `sale.transaction.price` (Rial). Wire `priceToman` is Toman. **OQ-MONEY-1 (critical).**
- Adoption pets are **free** (`price: "0"`, `isFree: true`); `listingKind` change is **blocked while
  editing**.
- `save()` builds `pet` + `health` + `verification` + `sale`/`adoption` from `allPetMocks` template;
  provider scoping enforced (`workspaceSaleDenied`/`workspaceAdoptionDenied`/`adoptionShelterRequired`).
- Health/temperament/environment/feeding/care/pedigree/documents are **template-seeded**, not editable.

**Gap → OQ-PET-1:** the draft supplies ~16 fields; the entity needs the full aggregate (§2 of
entities.md). The backend must decide how the un-editable sections are populated (defaults vs a
richer form). **Unconfirmed.** Wire `status` (5 values) ≠ domain sale/adoption status enums
(OQ-PET-STATUS).

---

## 3. Shelter create/update

### 3.1 Wire `shelterInputSchema` (verbatim)
```
name: string(2,100)
type: enum(animal_shelter,rescue_center,non_profit,private_rescue,municipal_shelter)
tagline: string(0,160)
shortDescription: string(10,240)
about: string(30,4000)
phone: string(0,40)
email: "" | email
website: "" | https URL
address: string(2,180)
city: string(1,80)
country: string(1,80)
coverImage: /media/ path
```
Server adds `ownerId`, `slug`, `status(active|inactive)`, `verification`, `lifecycle`.

### 3.2 Actual form `ShelterDraft` (`types.ts:185`) + `shelterDraftSchema`
`{ name, type, tagline, shortDescription, about, phone, email, website, address, city, country,
coverImage }` — **matches the wire input field-for-field** (the best-aligned create form).
- `save()` sets `status: "inactive"`, `verification: "unverified"`, zeroes `statistics`, empties
  `contact` → undefined. The rich sections (hours/animals/services/adoption/donation/facilities/team/
  social) are **template-seeded**, not editable.
- **No provider create:** shelter operators may read/update/delete but **not create** shelters
  (API_CONTRACT.md; `listing-form` gates create by workspace kind). Admin creates.

**Gap → OQ-SHELTER-1:** the create form aligns with the wire input, but the **response** must be the
full `ShelterDetail`. Update of the rich sections is **Unconfirmed** (no form fields exist).

---

## 4. Article create/update (admin CMS)

### 4.1 Wire `articleInputSchema` (verbatim)
```
title: string(2,160)
slug: string(2,180) kebab regex
excerpt: string(10,400)
body: string(50,30000)            # plain text
coverImage: /media/ path
authorName: string(2,100)
category: string(1,60)
tags: array(string(1,60)) max 20
status: enum(draft,published,archived)
seoTitle: string(0,180)
metaDescription: string(0,320)
canonicalPath?: localPath(0,300)
```
Server adds `lifecycle`, `publishedAt: timestamp|null`, `readingTimeMinutes: int ≥ 1`.

### 4.2 Actual `articleDraftSchema` + `saveArticle` (`demo-repository.ts:585`)
The admin editor (`admin-article-editor.tsx`) collects a `DemoArticle`-shaped draft. `saveArticle`
enforces (Confirmed):
- `title.trim().length ≥ 2`; `slug.trim().toLowerCase()` matches `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` and
  length ≥ 2; **duplicate slug** (other id) → `invalidInput`.
- `body.trim().length ≥ 10` (note: **10**, not the wire's 50 — divergence).
- `tags` deduped/trimmed/filtered; `seoTitle` falls back to `title`; `excerpt`/`author`/`category`
  trimmed.
- `publishedAt`: set on first publish (existing ?? article ?? now); preserved when unpublished.
- Audit action: `article.created` / `article.published` / `article.unpublished` / `article.updated`.
- **No `<form>` element** — buttons call `persist()` → `trigger()` + `getValues()` (AGENTS.md §11).

**Gap → OQ-BLOG-1 / OQ-BLOG-BODY:** admin `body` is plain text (min 10), wire min 50, storefront needs
content blocks. `author` is a string here vs `authorName` (wire) vs object (storefront). The backend
must reconcile. **Unconfirmed.**

---

## 5. Order transition

Wire `OrderTransition` = `{ status: OrderStatus, note?: string(0,500) }`.
Actual: `updateOrderStatus(orderId, nextStatus, { admin?, providerId?, note? })`.
- Provider may only `pending→confirmed`, `confirmed→shipped`; admin any valid transition.
- `canTransitionOrder` (ORDER_TRANSITIONS, entities.md §5 / enums.md). Invalid → `invalidTransition`.
- Side-effects: →completed sets `completedAt`; →cancelled sets `cancelledAt` + `refundToman=0`;
  →refunded sets `refundedAt` + `refundToman=subtotal`.
- UI: `window.confirm` before transition; `note` optional. See [workflows/order-lifecycle.md](../workflows/order-lifecycle.md).

---

## 6. Payout request & decision

- **Request** wire `PayoutInput` = `{ amountToman: money }`. Actual `requestPayout(sellerId,
  amountToman, providerId)`: `providerId === sellerId` (else forbidden); integer Toman **> 0**;
  `≤ wallet.availableToman` (else insufficientFunds). UI form validates `Number.isSafeInteger` +
  `> 0` + `≤ available` before calling (`provider-wallet.tsx`).
- **Decision** wire `PayoutDecision` = `{ status: enum(approved,paid,rejected), note: string(1,500) }`.
  Actual `updatePayoutStatus(payoutId, nextStatus, { admin?, note? })`: **admin only**; transitions
  requested→[approved,rejected], approved→[paid,rejected]; →paid requires `wallet.availableToman ≥ 0`.
  Note is **optional** in the demo (`decisionNote` only set if provided) but wire requires `note(1,500)`
  — minor divergence (Inferred: backend should require a decision note).

---

## 7. Report submission

Wire `reportInputSchema` = discriminated union on `reason`:
- reason ∈ spam/inappropriate/fraud/misinformation → `{ targetType, targetId, reason, details?: string.trim(0,500) }`
- reason = other → `{ targetType, targetId, reason: "other", details: string.trim(5,500) }` (**required**)

Actual `ReportPayload` (`src/lib/report/types.ts`) = `{ target: { id, type, title? }, reason,
details? }`. **Shape divergence:** wire flattens `target.{id,type}` → `{targetId,targetType}` and
drops `target.title`; the UI sends a nested `target` with an optional display `title`.
`reportFormSchema` superRefine: `other` ⇒ `details ≥ 5` (message `detailsRequired`).
`submitReport` is anonymous (`reporterName: "Guest visitor"`); `contentSnapshot` kept for
comment/qa/profile targets. See [endpoints/engagement.md](../endpoints/engagement.md), OQ-REPORT-1.

---

## 8. Moderation assignment / decision / content state

- Wire `ReportAssignment` = `{ moderatorId: id }`. Actual `assignDemoReport(reportId, moderator="admin")`
  — `moderator` is a **name string**, not an id (OQ-REPORT-1 / OQ-AUDIT-ACTOR).
- Wire `ReportDecision` = `{ decision: enum(dismissed,no_action,hidden,restricted,removed,restored),
  note: string(1,500) }`. Actual `resolveDemoReport(reportId, decision, note, {moderator?})`: note
  **5–500** chars (wire min 1 — divergence); content decisions require the target to exist
  (`unsupported` otherwise). UI requires note ≥ 5 + two-step confirm for removal.
- Wire `ContentState` = `{ state: enum(active,review,hidden), note: string(1,500) }`. Actual
  `setContentState(key, state, {note?, reportId?, actor?})`; key = `${entityType}:${id}`.
- `restoreReportedContent(reportId)` — no wire input (path param only); requires resolved +
  hidden/restricted + owning report. See [workflows/moderation.md](../workflows/moderation.md).

---

## 9. Favorites / cart / adoption (`/me`)

- Wire `favoriteInputSchema` = `{ type: enum(product,pet,shelter,blog), entityId: id }`.
  Actual: `toggleFavorite(FavoriteItem)` / `removeFavorite({type,id})` — client carries a full
  display snapshot; wire carries only `{type,entityId}`. PUT/DELETE `/me/favorites/{type}/{entityId}`.
- Wire `cartLineInputSchema` = `{ productId, variantId, quantity: int(1,999) }`. Actual `addToCart(
  ShopItem, quantity)`, `setQuantity(lineId, quantity)`, `removeFromCart(lineId)`, `clearCart()`.
  `cartLineId = ${id}::${variantId ?? "default"}`; quantity clamped to `stockCount`; `inStock===false`
  rejects add. Wire `variantId` is **required**; the client allows a "default" variant (OQ-SHOP-1).
- Wire `adoptionSchema` = `{ petId, savedAt }`. Actual `toggleAdoption(AdoptionItem)` /
  `removeAdoption(id)` — a **saved list**, not an adoption application. See
  [endpoints/shopping.md](../endpoints/shopping.md), [workflows/shopping-local.md](../workflows/shopping-local.md).

---

## 10. Engagement writes (Unconfirmed — inert forms)

- Wire `commentInputSchema` = `{ text: string(1,5000), rating: int(1,5) }`. `CommentForm` is inert
  (disabled submit). **No working write path** — OQ-COMMENT-1.
- Wire `questionInputSchema` = `{ text: string(1,2000) }`. `QAForm`/`QAAnswerForm` inert. OQ-QA-1.
These inputs are recorded as the **proposed** contract; the backend must confirm whether/when
creation is enabled.

---

## 11. Media upload

Wire `uploadInputSchema` = `{ filename: string(1,200), contentType: enum(image/jpeg,image/png,
image/webp), size: int(1,5242880) }`. Actual: `LocalImagePicker` does **client-side blob preview only**
(`accept="image/*"`, MIME `image/`, ≤5 MB, single file). **No upload API call exists.** The wire
narrows MIME to jpeg/png/webp (the picker accepts any `image/*`) — divergence. See
[endpoints/media.md](../endpoints/media.md), OQ-UPLOAD-1.

---

## 12. Query DTOs

Wire `pageQuerySchema` (verbatim): `{ q?: string(0,200), page: int ≥1 =1, pageSize: int(1,100) =12,
cat?: string[](≤20), species?: string[](≤20), gender?: enum(male,female)[], kind?: enum(sale,
adoption)[], city?: string[](≤20), min?: money, max?: money, sort: enum(9 values) = newest }`.
Actual UI: `CatalogFilterSelection` / `BlogListSelection` serialized to URL params (comma-joined
lists). **Boundary mapping required** (comma-list → repeated keys) — OQ-FILTER-1. Per-resource sort
allowlists and 422 on unsupported — OQ-SORT-1. Full rules: [COMMON_CONVENTIONS.md](../COMMON_CONVENTIONS.md)
§6–8, [workflows/catalog-query.md](../workflows/catalog-query.md).

Analytics date-range query: `from`/`to` ISO dates (wire `analyticsSchema`); the UI uses **preset
ranges** (7/30/90/180/365 days) anchored to `DEMO_ANCHOR`, with implied granularity (≤31d day,
≤120d week, else month). See [endpoints/analytics.md](../endpoints/analytics.md).