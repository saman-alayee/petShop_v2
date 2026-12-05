# Workflow — Listing CRUD (Product / Pet / Shelter)

Create, edit, preview, and delete a listing in the admin or provider panel. Operations:
[products.md §4–§5](../endpoints/products.md), [pets.md §4–§5](../endpoints/pets.md),
[shelters.md §5–§6](../endpoints/shelters.md). Request bodies: [requests.md §1–§3](../schemas/requests.md).
Response envelopes: [responses.md §3](../schemas/responses.md).

> **Demo-local today.** `ListingForm.save()` (`listing-form.tsx:119`) builds the **rich domain
> aggregate** from the draft **plus a cloned template** (`productMock` / `allPetMocks` / `shelterMock`),
> then `replaceDemoData(...)`. Delete uses `deleteDemoRecord` (admin) / `deleteProviderDemoRecord`
> (scoped). **This template-cloning is exactly why the flat wire DTO cannot populate the UI** — the
> backend must return/persist the full aggregate (**OQ-PRODUCT-1 / OQ-PET-1 / OQ-SHELTER-1**).

---

## 1. Create

**UI:** `/admin/{products|pets|shelters}/new` or `/dashboard/{products|pets}/new`.
**Gate (Confirmed, `createUnavailable`):** provider create is allowed only for
`product + seller`, `pet + pet_lister|shelter_operator`. **Shelter create is admin-only** (no provider
shelter-create form). Wrong workspace → `providerCreateUnavailable` notice.

**Steps:**
1. User fills `ListingForm` (RHF, `onBlur`, schema `productDraftSchema`/`petDraftSchema`/`shelterDraftSchema`).
2. `save()` awaits a 180 ms simulated delay, reads `getDemoData()`.
3. **Workspace guard:** product → `provider.kind === "seller"`; pet sale → `pet_lister`; pet adoption →
   `shelter_operator` (and a matching shelter must exist, else `adoptionShelterRequired`). Failure →
   `role="alert"` (`workspaceProductDenied`/`workspaceSaleDenied`/`workspaceAdoptionDenied`).
4. Builds the aggregate from `structuredClone(template)`:
   - **Product:** single chosen variant gets `price/stockCount/expirationDate/inStock`; new id/sku;
     `rating = {average:0, count:0, distribution:0…}`, `qaItems:[]`, `commentitems:[]` (**zeroed, not
     fabricated**); seller id = `provider.id` (or `"platform"` for admin).
   - **Pet:** identity/physical/location from draft; new health `status:"unknown"`, verification
     `level:"basic"` all-false; sale/adoption counters (`viewCount/favoriteCount/inquiryCount/
     shareCount`) = **0**; adoption links the operator's shelter; `listingKind` change vs template →
     `listingKindChangeBlocked`.
   - **Shelter:** `status:"inactive"`, `verification:"unverified"`, statistics/animals/rating zeroed.
5. `replaceDemoData({...allData, <collection>: [...existing, record]})` → notifies listeners.
6. `role="status"` success (`created`); list/detail re-render.

**Proposed API:** `POST /me/{products|pets}` or `POST /admin/{products|pets|shelters}` with the draft
body → `201` full aggregate. **The backend must construct the full aggregate** (defaults for nested
groups) — the draft alone is insufficient. **Errors:** `401/403` (workspace), `422` (validation),
`409` (duplicate slug — **Inferred**). **Idempotency:** none today (**OQ-IDEMP-1**).

---

## 2. Edit

**UI:** `…/[id]/edit`. **Steps:** load record into the form (`reset(defaults, {keepFieldsRef:true})`);
submit disabled when `pending || !isDirty`; `save()` maps the existing record (preserves id, rating,
counters, documents, verification, nested groups) and updates only draft-covered fields;
`replaceDemoData` maps the collection. **Pet `listingKind` switch is blocked while editing**
(Confirmed). **Proposed API:** `PUT /me/{…}/{id}` / `PUT /admin/{…}/{id}` → `200` aggregate.
**Errors:** `401/403` (ownership), `404`, `422`, `409`. **Concurrency:** no `version`/`If-Match` today
(**OQ-IDEMP-1**).

---

## 3. Preview

**UI:** `…/[id]` → `RecordPreview` (read-only aggregate). **Proposed API:** `GET /me/{…}/{id}` /
`GET /admin/{…}/{id}` → `200` aggregate; `404` → `recordNotFound` alert. No write.

---

## 4. Delete

**UI:** `ManagementList` delete with `window.confirm`. **Mutation (Confirmed):**
- Admin: `deleteDemoRecord(kind, id)` — removes the record **and** `contentStates["{kind}:{id}"]`.
  **No audit entry is written for delete** (Confirmed — unlike other mutations).
- Provider: `deleteProviderDemoRecord(kind, id)` — verifies ownership against the **scoped** data;
  returns `false` (no-op) if not owner; else delegates to `deleteDemoRecord`.

**Proposed API:** `DELETE /me/{…}/{id}` / `DELETE /admin/{…}/{id}` → `204`; `403` (not owner), `404`.
**Side-effects:** content-state removed; the entity disappears from catalogs/panels. **Cache:**
invalidate list + detail + catalog facets + analytics. **Note:** deleting a pet/shelter does **not**
cascade to orders/reports referencing it (demo) — backend must define referential integrity
(**OQ-ID-1** relationships).

---

## 5. Cross-cutting notes

- **Images:** blob preview stripped before persistence; no upload (**OQ-UPLOAD-1**, [media.md](../endpoints/media.md)).
- **Money:** product price Toman; pet sale price **Rial** (**OQ-MONEY-1**).
- **Audit:** create/update of listings via `replaceDemoData` does **not** write an audit entry in the
  demo (only order/payout/report/article/content mutations do). The backend should audit listing
  changes (**OQ-AUDIT-ACTOR** / backend decision).
- **Scoping is UX, not security** — server-side ownership checks required ([AUTHORIZATION.md](../AUTHORIZATION.md)).

## 6. Open questions
OQ-PRODUCT-1, OQ-PET-1, OQ-SHELTER-1, OQ-MONEY-1, OQ-UPLOAD-1, OQ-IDEMP-1, OQ-ID-1, OQ-AUDIT-ACTOR.
See [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).