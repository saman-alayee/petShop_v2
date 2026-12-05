# Endpoint Module — Categories & Filter Universes

Facet/count endpoints that populate catalog filter panels and the blog category filter. These are
**derived aggregations** over the catalog datasets, computed client-side today. Canonical query rules:
[COMMON_CONVENTIONS.md](../COMMON_CONVENTIONS.md); wire `Category` in [shared.md](../schemas/shared.md)
and [enums.md](../schemas/enums.md).

> **No backend exists.** All facet functions are synchronous derivations in `src/lib/api/catalogs.ts`
> (and `blog.ts`). Paths are **Inferred** proposals. The wire `Category {id, slug, name, count}` is
> richer than what the UI facets return (`{slug, count}` / `{city, count}` / `string[]`) — **OQ-FACET-1**.

---

## 1. `listCategories` — product species facets

| | |
| --- | --- |
| Method / Path | `GET /catalog/categories` (proposed) |
| UI feature | product catalog filter panel (species/category checkboxes with counts) |
| Fetcher | `getProductSpeciesCategories(): ProductSpeciesCategory[]` (`catalogs.ts:408`) |
| Auth / Role | public |
| Confidence | **Confirmed** (shape `{slug, count}`); path **Inferred** |

**Request:** none (or optional scope query — **Inferred**). **Response:** `200` array of
`{ slug: string, count: number }` — counts derived by reducing the product catalog. **No `id`/`name`**
(the UI uses the slug as both value and label key). Empty catalog → `[]`.

**Errors:** none expected (public aggregation); `500` on server failure. **Frontend integration:**
filter panel renders options with counts; selecting a slug writes `cat`/`species` to the URL store.
**Cache:** revalidate when products change.

---

## 2. `listPetSpecies` — pet species facets

| | |
| --- | --- |
| Method / Path | `GET /catalog/species` (proposed) |
| UI feature | pet catalog species filter |
| Fetcher | `getPetSpeciesCategories(): PetSpeciesCategory[]` (`catalogs.ts:419`) |
| Auth / Role | public |
| Confidence | **Confirmed** (`{slug, count}`); path **Inferred** |

**Response:** `200` `{ slug, count }[]`. **Seeding difference (Confirmed — `catalogs.ts:422-424`):**
unlike §1, pet species **seeds every `petCategories` slug at count 0** before tallying listings, so an
empty catalog returns **all species at 0** (not `[]`) — species without listings still have valid
empty-state pages (e.g. fish). **OQ-TAXONOMY:** pet species
(`dog|cat|bird|fish|rodent|reptile`) differ from shelter `AnimalType` — keep separate facet universes.

---

## 3. `listShelterCities` — shelter city facets

| | |
| --- | --- |
| Method / Path | `GET /catalog/cities` (proposed) |
| UI feature | shelter catalog city filter; `/Shelters/SheltersList/[slug]` city routes |
| Fetcher | `getShelterCities(): ShelterCity[]` (`catalogs.ts:434`) |
| Auth / Role | public |
| Confidence | **Confirmed** (`{city, count}`); path **Inferred** |

**Response:** `200` `{ city: string, count: number }[]`. **Note the field is `city`, not `slug`** —
city values are Persian display strings used to build percent-encoded route slugs. **OQ-FACET-1:**
the backend must decide whether to return a stable slug + display name or the raw city string.

---

## 4. `listShelterPetSpecies` — shelter-animal species facets

| | |
| --- | --- |
| Method / Path | `GET /catalog/species?scope=shelter-pets` (proposed) |
| UI feature | shelter-pets catalog species filter |
| Fetcher | `getShelterPetSpecies(): ShelterPet[]` (`catalogs.ts:336`) |
| Auth / Role | public |
| Confidence | **Confirmed** (`{slug, count}`); path **Inferred** |

**Response:** `200` `{ slug, count }[]`. Distinct universe from §2 (shelter animals only).

---

## 5. `listBlogCategories` — blog category filter

| | |
| --- | --- |
| Method / Path | `GET /blog/categories` (proposed) |
| UI feature | blog list category filter |
| Fetcher | `getBlogPostFilterCategories(): Promise<string[]>` (`blog.ts:133`) |
| Auth / Role | public |
| Confidence | **Confirmed** (`string[]`); path **Inferred** |

**Response:** `200` array of **category name strings** (a `Set` of `BlogListItem.category`, no counts,
no ids). **OQ-FACET-1 / OQ-BLOG-TAGS:** blog categories are free strings, distinct from the wire
`Category` entity and from blog `tags`. **Frontend integration:** blog URL store
(`lib/blog/use-blog-state.ts`) writes the selected category to the URL.

---

## 6. Wire `Category` vs UI facets (OQ-FACET-1)

The proposed wire `Category = { id, slug, name, count }` ([shared.md](../schemas/shared.md)) is a
**managed taxonomy entity**. The UI facets are **derived counts** with no `id`/`name`. Two distinct
concepts:
- **Managed categories** (admin taxonomy CRUD) — **not implemented in the UI**; no category-management
  screen exists. Do **not** invent category CRUD endpoints.
- **Derived facets** (this module) — counts over existing listings.

**Recommendation:** the backend may expose facets as `{ value, label, count }` (canonical) and keep a
separate managed-`Category` resource only if a taxonomy UI is added. Logged as **OQ-FACET-1**.

---

## 7. Open questions for this module

- **OQ-FACET-1:** facet shape (`{slug,count}` / `{city,count}` / `string[]`) vs wire `Category`;
  whether categories are managed entities or derived facets.
- **OQ-TAXONOMY:** pet species vs shelter animal type vs blog category — three separate universes.
- **OQ-PATH-1:** proposed `/catalog/*` paths are Inferred (no fetcher TODO pins them).

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).