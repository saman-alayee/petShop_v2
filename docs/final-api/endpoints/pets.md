# Endpoint Module — Pets

Public pet catalog/detail/featured plus pet_lister / shelter_operator (`/me`) and admin (`/admin`)
CRUD. Canonical shapes: [entities.md §2](../schemas/entities.md) (`PetDetails`, `Pet`, `PetSaleListing`,
`PetAdoptionListing`, health/temperament/environment/feeding/care/pedigree/documents/verification),
[requests.md §2](../schemas/requests.md) (`PetDraft` + `petInputSchema`),
[responses.md §1–§3](../schemas/responses.md), [enums.md §3](../schemas/enums.md).

> **No backend exists.** Paths are proposals from fetcher TODOs (`src/lib/api/pets.ts`,
> `src/lib/api/catalogs.ts`). **Two critical divergences:** (1) detail must be the rich `PetDetails`
> aggregate, not flat `petSchema` (**OQ-PET-1**); (2) **sale price is Rial (IRR) in the UI** but Toman
> in the wire (**OQ-MONEY-1, critical**). The catalog TODO path is `/pets/list` (**OQ-PATH-1**).

---

## 1. `listPets` — public catalog

| | |
| --- | --- |
| Method / Path | `GET /pets` (proposed); fetcher TODO is **`/pets/list?`** — **OQ-PATH-1** |
| UI feature | `/Pets/PetsList`, `/Pets/PetsList/[slug]` (species), `/Pets` hub |
| Fetcher | `getPetCatalog(request: CatalogRequest)` → `CatalogItem[]`; `getPetListings()` |
| Auth / Role | public |
| Confidence | **Confirmed** (fetcher); path/pagination **Inferred/Unconfirmed** |

**Request — query:** same `CatalogRequest` as products ([products.md §1](products.md)), plus the
pet-relevant facets `species`, `gender`, `kind` (`sale|adoption`), `city`, `priceMin/priceMax`.
`speciesPath` pins the `[slug]` route. Comma-list vs repeated-key (**OQ-FILTER-1**), 7-value sort
allowlist (**OQ-SORT-1**), unpaginated client-side (**OQ-PAGE-1**).

**Response:** `200` page envelope of **`CatalogItem`** projections. Pet card `original` is
`PetCardData`; `href` defaults to `/Pets/{id}`; `kind`/`isFree` drive the adoption-vs-sale badge.
**Price normalization:** the catalog adapter sets `price = isAdoption ? 0 : sale.transaction.price`
— and `sale.transaction.price` is **Rial** (**OQ-MONEY-1**). Empty → `CatalogEmptyState`.

**Errors:** `422` invalid query, `400` malformed. **Frontend integration:** identical URL-synced
catalog store as products; ISR 300.

---

## 2. `getPetDetails` — public detail

| | |
| --- | --- |
| Method / Path | `GET /pets/{id}` (proposed; fetcher TODO) |
| UI feature | `/Pets/[id]` — identity, health, temperament, environment, feeding, care, pedigree, documents, verification, sale/adoption panel |
| Fetcher | `getPetDetails(id)` → `PetDetails \| null`; matches **`pet.id` / `sale.slug` / `adoption.slug`** |
| Auth / Role | public |
| Confidence | **Confirmed** |

**Request — path:** `id` (normalized). Matches three identifiers (**OQ-ID-1 / OQ-SLUG-1**).

**Response:** `200` with the **full `PetDetails`** ([entities.md §2](../schemas/entities.md)):
`pet: Pet{id,identity,physical,images,video?,location,description,updatedAt?}`, `kind: "sale"|"adoption"`,
`health`, `temperament`, `environment`, `feeding`, `care`, `pedigree?`, `documents`, `verification`,
and **exactly one** of `sale?: PetSaleListing` (when `kind==="sale"`) or `adoption?: PetAdoptionListing`
(when `kind==="adoption"`). `PetSaleListing.transaction.price` is **Rial** (**OQ-MONEY-1**).
`404` → `null` → `notFound()`.

**Errors:** `404 NOT_FOUND`. **Frontend integration:** `generateStaticParams` + ISR 300; page builds
`ItemPage`/adoption JSON-LD. `getPetTitle` = `(kind sale ? sale.title : adoption.title) ??
identity.name ?? identity.breed`. Sale listing exposes `viewCount/favoriteCount/inquiryCount/shareCount`
— **do not fabricate** these; they come from the listing record. **Cache:** revalidate detail on
update/delete. **Related pets (Confirmed):** the detail page selects related pets **client-side** from
`getPetCards()` (`views/Pets/pet-details/index.tsx:44`); there is **no separate related-pets endpoint**
for pets (unlike products — [products.md §3](products.md)). **Purchase/contact CTAs (Confirmed inert):**
the sale purchase button and contact-seller action render **disabled** with honest unavailable notices
(`PetSaleCard.tsx:56-62`, `MobileStickyCTA.tsx:17-24`); no operation exists — **BQ-13** (purchase out of
scope per AGENTS.md §19.14; contact/inquiry undecided).

---

## 3. `getFeaturedPets` — public featured list

| | |
| --- | --- |
| Method / Path | `GET /pets?featured=true&limit=8` (proposed; fetcher TODO) |
| UI feature | **None today (Confirmed)** — `getFeaturedPets` is exported but has **no UI consumer**; the landing/hub pet carousels render `getPetCards()` (`catalogs.ts:393`) instead |
| Fetcher | `getFeaturedPets(limit = 8)` → `PetDetails[]` (`pets.ts:50`; `allPetMocks.slice(0, max(0, limit))`) |
| Auth / Role | public |
| Confidence | **Confirmed** (signature); **no UI caller**; selection rule **Inferred** |

**Request:** query `featured=true`, `limit` (default **8**). **Response:** `200` array of `PetDetails`
(or card projections — **Inferred**). "Featured" selection is **not evidenced** — backend decision
(**BQ-03**). **Frontend integration (Confirmed):** no component calls `getFeaturedPets` today; the
landing/hub carousels (`PetPreview.tsx`, `PetsCarousels.tsx`) use `getPetCards()`. This endpoint is a
**proposal** for a future featured feed — do not assume the current carousel depends on it.

---

## 4. Provider CRUD — `/me/pets` (Inferred paths; Confirmed mutations)

Provider panel `/dashboard/pets`. **Create is gated by workspace kind:** `pet_lister` creates **sale**
listings; `shelter_operator` creates **adoption** listings. Scoping is UX, not security
(`providerScopedPets`: pet_lister → `sale.seller.id === providerId`; shelter_operator →
`adoption.shelter.id === providerId`).

| Op | Method / Path | Trigger | Conf |
| --- | --- | --- | --- |
| `meListPets` | `GET /me/pets` | `ManagementList` (`/dashboard/pets`) | I |
| `meCreatePet` | `POST /me/pets` | `ListingForm` (`/dashboard/pets/new`) | I |
| `meGetPet` | `GET /me/pets/{id}` | `RecordPreview` (`/dashboard/pets/[id]`) | I |
| `meUpdatePet` | `PUT /me/pets/{id}` | `ListingForm` (`…/[id]/edit`) | I |
| `meDeletePet` | `DELETE /me/pets/{id}` | `ManagementList` delete (confirm) | I |

**Request body:** **`PetDraft`** ([requests.md §2.2](../schemas/requests.md)): `name, sellerName,
species, breed, gender, neutered: ""|"yes"|"no", microchipped: ""|"yes"|"no", birthDate, size, color,
city, province, description, image, listingKind, price`. **Tri-state** `neutered`/`microchipped`
(`""` = unknown) vs wire `boolean` (**OQ-PET-1**). `price` is **Rial** in the form
(**OQ-MONEY-1, critical**). `listingKind` selects sale vs adoption; **the sale↔adoption kind switch is
blocked while editing** (Confirmed UI rule). Validation `petDraftSchema` (`onBlur`).

**Response:** saved `PetDetails` (or `MutationResult`); delete `204`/`{ok:true}`. Reason→HTTP mapping
per [responses.md §3.3](../schemas/responses.md).

**Errors:** `401`, `403` (wrong kind / not owner), `404`, `422` (validation, kind-switch-while-editing),
`409` slug conflict (**Inferred**). **Frontend integration:** `ListingForm` pending/success/error
states; demo repository notifies listeners. Create gated by workspace kind in the shell.

---

## 5. Admin CRUD — `/admin/pets` (Inferred paths; Confirmed mutations)

Admin role, unscoped. Routes `/admin/pets`, `/new`, `/[id]`, `/[id]/edit`. Same `PetDraft` body and
`PetDetails` response as §4. Admin may set content state via [moderation.md](moderation.md).
Pet listing **status** (`available|reserved|sold|adopted|unavailable` wire vs the 6-value adoption
`AdoptionStatus` / `SaleListingStatus` domain) is **OQ-PET-STATUS**. **Errors:** `401/403/404/422/409`.

---

## 6. Open questions for this module

- **OQ-PET-1 (critical):** flat `petSchema` cannot populate `PetDetails`; tri-state booleans; nested
  sale/adoption listing with counters.
- **OQ-MONEY-1 (critical):** pet sale price is **Rial** in UI/form, Toman in wire. Reconcile units.
- **OQ-PET-STATUS:** wire pet status enum vs domain `SaleListingStatus` / 6-value `AdoptionStatus`.
- **OQ-GENDER:** wire `male|female` vs domain gender representation.
- **OQ-PATH-1:** catalog TODO `/pets/list` vs proposed `/pets`.
- **OQ-ID-1 / OQ-SLUG-1 / OQ-PAGE-1 / OQ-FILTER-1 / OQ-SORT-1 / OQ-UPLOAD-1:** shared with products.

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).