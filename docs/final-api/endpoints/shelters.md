# Endpoint Module — Shelters

Public shelter catalog/detail and shelter-pets catalog, plus shelter_operator (`/me`, **no create**)
and admin (`/admin`) CRUD. Canonical shapes: [entities.md §3](../schemas/entities.md) (`ShelterDetail`
and all sub-groups), [requests.md §3](../schemas/requests.md) (`ShelterDraft` + `shelterInputSchema`),
[responses.md §1–§3](../schemas/responses.md), [enums.md §4](../schemas/enums.md).

> **No backend exists.** Paths are proposals from fetcher TODOs (`src/lib/api/shelters.ts`,
> `src/lib/api/catalogs.ts`). Detail must be the rich `ShelterDetail` aggregate (**OQ-SHELTER-1,
> critical**). The shelter-pets catalog TODO path is `/shelters/pets` (**OQ-PATH-1**). Provider panel
> has **no shelter create** (Confirmed). Status/verification enums diverge (**OQ-SHELTER-STATUS /
> OQ-SHELTER-VERIFY**).

---

## 1. `listShelters` — public catalog

| | |
| --- | --- |
| Method / Path | `GET /shelters` (proposed; fetcher TODO `/shelters?`) |
| UI feature | `/Shelters/SheltersList`, `/Shelters/SheltersList/[slug]` (city), `/Shelters` hub |
| Fetcher | `getShelterCatalog(request)` → `CatalogItem[]`; `getShelterListings()` |
| Auth / Role | public |
| Confidence | **Confirmed** (fetcher); pagination **Inferred** |

**Request — query:** `CatalogRequest` with `cities`, `query`, `sort`; `cityPath` pins the `[slug]`
route (Persian city slugs arrive **percent-encoded**; the page calls `notFound()` manually,
`dynamicParams` left true). Comma-list vs repeated-key (**OQ-FILTER-1**), unpaginated (**OQ-PAGE-1**).

**Response:** `200` page envelope of **`CatalogItem`** projections; `original` is `SheltersCardData`.
`shelterCardFromDetail` builds the card with `_id = slug`, `__v = 0` (Confirmed adapter quirk —
**OQ-ID-1**: the card id is the slug, not a numeric id). `isVerified` drives the verification badge —
**do not fabricate**. Empty → `CatalogEmptyState`.

**Errors:** `422` invalid query, `400` malformed. **Frontend integration:** URL-synced catalog store;
ISR 300; city `[slug]` route resolves percent-encoded slugs.

---

## 2. `getShelter` — public detail

| | |
| --- | --- |
| Method / Path | `GET /shelters/{id}` (proposed; fetcher TODO) |
| UI feature | `/Shelters/[id]` — identity, media, description, contact, location, hours, statistics, animals, services, adoption, donation, facilities, team, social, verification, metadata, status, rating |
| Fetcher | `getShelter(id)` → `ShelterDetail \| null` (matches id or slug) |
| Auth / Role | public |
| Confidence | **Confirmed** |

**Request — path:** `id` (normalized; id or slug — **OQ-ID-1 / OQ-SLUG-1**).

**Response:** `200` with the **full `ShelterDetail`** ([entities.md §3](../schemas/entities.md)):
`id, slug, identity, media, description, contact, location, hours, statistics, animals, services,
adoption, donation, facilities, team, social, verification, metadata, status, rating`. Sub-group field
lists are in entities.md §3 (source `src/types/shelter.ts`). `404` → `null` → `notFound()`.

**Errors:** `404 NOT_FOUND`. **Frontend integration:** `generateStaticParams` + ISR 300; shelter
animals carousel reads `animals` / linked adoption pets. **Statistics/animal counts/rating must come
from the record** — never fabricated. **Cache:** revalidate detail on update/delete.

---

## 3. `listShelterPets` — public shelter-animals catalog

| | |
| --- | --- |
| Method / Path | `GET /shelters/{id}/pets` (proposed); fetcher TODO is **`/shelters/pets?`** — **OQ-PATH-1** |
| UI feature | `/Shelters/ShelterPetsList`, `/Shelters/ShelterPetsList/[slug]`, `/Shelters/PetDetail/[id]` |
| Fetcher | `getShelterPetCatalog(request)` → `CatalogItem[]` |
| Auth / Role | public |
| Confidence | **Confirmed** (fetcher); path **Unconfirmed** |

**Request — query:** `CatalogRequest` with `species`, `city`, `query`, `sort`; `speciesPath`/`cityPath`
pin routes. **Response:** `200` page envelope of `CatalogItem`; **`href = /Shelters/PetDetail/{pet.id}`**
(Confirmed — distinct from `/Pets/{id}`); `price = isAdoption ? 0 : sale.transaction.price`
(**OQ-MONEY-1** for sale). `original` is `PetCardData` via `pet-card-adapter.ts`.

**Errors:** `422`, `400`. **Frontend integration:** `/Shelters/PetDetail/[id]` resolves the pet via the
shelter-pet detail fetcher; the 6 shelter-animal mock ids (`"1"`–`"6"`) do **not** overlap `allPetMocks`
(known mock-404, owner-approved — `docs/refactoring/PRODUCT_PET_CARD_REFACTOR.md`). **OQ-SHELTER-ADOPTION-STATUS:**
shelter animals use the 3-value `AdoptionStatus` (`available|pending|adopted`), distinct from the
6-value pet adoption status.

---

## 4. Filter universes (see [categories.md](categories.md))

`getShelterCities()` → `{ city, count }[]`; `getShelterPetSpecies()` → `{ slug, count }[]`. These
populate the city/species filter facets. Proposed `GET /catalog/cities`, `GET /catalog/species`.

---

## 5. Operator CRUD — `/me/shelters` (Inferred paths; Confirmed mutations; **no create**)

Provider panel `/dashboard/shelters` (shelter_operator). **There is no provider shelter-create form**
(Confirmed — `ShelterDraft` is used for edit only; create exists in admin). Scoping:
`shelter.id === providerId`.

| Op | Method / Path | Trigger | Conf |
| --- | --- | --- | --- |
| `meListShelters` | `GET /me/shelters` | `ManagementList` (`/dashboard/shelters`) | I |
| `meGetShelter` | `GET /me/shelters/{id}` | `RecordPreview` (`/dashboard/shelters/[id]`) | I |
| `meUpdateShelter` | `PUT /me/shelters/{id}` | `ListingForm` (`…/[id]/edit`) | I |
| `meDeleteShelter` | `DELETE /me/shelters/{id}` | `ManagementList` delete (confirm) | I |

**Request body (update):** **`ShelterDraft`** ([requests.md §3.2](../schemas/requests.md)):
`name, type, tagline, shortDescription, about, phone, email, website, address, city, country,
coverImage`. **Matches the wire `shelterInputSchema` field-for-field** (the one entity where draft ≈
wire). `email` is `"" | email`; `website` is `"" | https-url`. Validation `shelterDraftSchema`.

**Response:** saved `ShelterDetail` (or `MutationResult`); delete `204`/`{ok:true}`.
**Errors:** `401`, `403` (not owner), `404`, `422`. **Frontend integration:** `ListingForm` states;
demo repository notifies listeners. **No `POST /me/shelters`** — do not invent one.

---

## 6. Admin CRUD — `/admin/shelters` (Inferred paths; Confirmed mutations)

Admin role, unscoped, **includes create**. Routes `/admin/shelters`, `/new`, `/[id]`, `/[id]/edit`.
`POST /admin/shelters` with `ShelterDraft`; response `ShelterDetail`. Admin sets content state via
[moderation.md](moderation.md). **Status divergence (OQ-SHELTER-STATUS):** domain `ShelterStatus` =
`active|temporarily_closed|full|inactive`; wire `shelterSchema.status` = `active|inactive`.
**Verification divergence (OQ-SHELTER-VERIFY):** domain `verified|pending|unverified`; wire
`unverified|pending|verified|rejected`. **Errors:** `401/403/404/422/409`.

---

## 7. Open questions for this module

- **OQ-SHELTER-1 (critical):** flat `shelterSchema` cannot populate `ShelterDetail` (20+ sub-groups).
- **OQ-SHELTER-STATUS / OQ-SHELTER-VERIFY:** domain vs wire enums.
- **OQ-TAXONOMY:** shelter `AnimalType` (`dog|cat|bird|rabbit|reptile|other`) vs pet `species`
  (`dog|cat|bird|fish|rodent|reptile`) — different taxonomies.
- **OQ-SHELTER-ADOPTION-STATUS:** 3-value shelter `AdoptionStatus` vs 6-value pet adoption status.
- **OQ-PATH-1:** shelter-pets TODO `/shelters/pets` vs proposed `/shelters/{id}/pets`.
- **OQ-ID-1 / OQ-SLUG-1 / OQ-PAGE-1 / OQ-FILTER-1 / OQ-SORT-1 / OQ-UPLOAD-1 / OQ-MONEY-1:** shared.

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).