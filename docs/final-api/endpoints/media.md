# Endpoint Module — Media (Image Upload)

Image selection for listing/article forms. **There is no server upload path today** — the UI uses
local blob previews. The presigned-upload contract below is **proposed** from the wire `uploadSchema`
and `docs/backend-api/BACKEND_IMPLEMENTATION_NOTES.md`. Canonical shapes:
[requests.md §11](../schemas/requests.md), [responses.md §6](../schemas/responses.md),
[shared.md](../schemas/shared.md) (`image`/`localPath`), [enums.md §9](../schemas/enums.md).

> **No backend exists. No upload UI integration exists.** `LocalImagePicker`
> (`features/dashboard/components/listing-form.tsx:35`) creates a **`URL.createObjectURL` blob preview**,
> revoked on cleanup; **blob URLs are stripped before persistence**. The wire DTOs require
> **server-issued `/media/` paths** (`image = localPath.startsWith("/media/")`) — externally supplied
> URLs are **not** fetched by the API. **OQ-UPLOAD-1.**

---

## 1. Current client behavior (Confirmed)

`LocalImagePicker` (used by product/pet/shelter `image` and article `coverImage`):
- File input `accept="image/*"`; guard **`file.type.startsWith("image/") && file.size ≤ 5 × 1024 ×
  1024`** (5 MB). On failure shows a localized file error; on success sets a **blob:** preview.
- Also accepts a **manual text path**: `blob:`, `https://…`, or root-relative `/…` (not `//`).
- Form schemas (`productDraftSchema`/`petDraftSchema`/`shelterDraftSchema`/`articleDraftSchema`)
  **allow `blob:`/`https:` for local previews**; the demo repository **strips blob URLs** before
  persisting (no real asset is stored).
- **Single image per form field** (no multi-file picker). `PetFoodProduct.images[]` /
  `ShelterDetail.media` are multi-image **domain** shapes, but the **edit forms expose one image**.

**Divergence (OQ-UPLOAD-1):** the client guard is `image/*` (any image MIME), but the wire
`uploadInputSchema.contentType` is **only `image/jpeg|image/png|image/webp`**. The backend must reject
other MIME types (and validate magic bytes), or the client guard must narrow.

---

## 2. `createUpload` — proposed presigned upload (Unconfirmed)

| | |
| --- | --- |
| Method / Path | `POST /media/uploads` (proposed) |
| UI feature | **none today** (blob preview only) |
| Auth / Role | authenticated (provider/admin) |
| Confidence | **Unconfirmed — Backend decision required** |

**Request body:** wire `uploadInputSchema = { filename: 1–200, contentType: "image/jpeg"|"image/png"|
"image/webp", size: 1–5242880 }`. **Response:** `201` wire `uploadSchema = { id, status: "pending"|
"ready"|"rejected", uploadUrl?: https-url, assetPath?: "/media/…", expiresAt: timestamp }`.
**Proposed flow:** client requests a presigned `uploadUrl`, PUTs the bytes directly to storage, then
polls `getUpload` until `status: "ready"` and uses the returned **`assetPath`** (`/media/…`) in the
listing/article body. **Alternative:** `multipart/form-data` direct upload — **backend decision**
(OQ-UPLOAD-1: presigned vs multipart; single vs multiple; max count).

**Errors:** `401`, `413` size > 5 MB, `415` unsupported MIME, `422` filename/size bounds.
**Security (BACKEND_IMPLEMENTATION_NOTES.md):** quarantine uploads, **magic-byte checks** (not just
MIME), serve only `/media/` paths, never fetch external URLs. **No `default-src`/`script-src` CSP
change** is implied (AGENTS.md §13.5).

---

## 3. `getUpload` — proposed status poll (Unconfirmed)

| | |
| --- | --- |
| Method / Path | `GET /media/uploads/{id}` (proposed) |
| Auth / Role | authenticated (owner) |
| Confidence | **Unconfirmed** |

**Response:** `200` `uploadSchema` (`pending` → `ready` with `assetPath`, or `rejected`).
`404` unknown/expired upload. **Errors:** `401/403/404`. **Frontend integration (proposed):** the
listing form would replace the blob preview with the returned `/media/` path before submit; today it
submits the stripped/placeholder path. **Cache:** none (short-lived presigned resource).

---

## 4. Image representation rules (Confirmed)

- **Wire DTOs:** `image` must be a **`/media/` root-relative path** (`localPath` traversal guard:
  no `//`, no `%`, no `?#`, no control chars, no `.`/`..` segments). External `https:` URLs are
  **not** accepted by the wire `image` type.
- **Domain/UI:** `PetFoodProduct.images` is `string[] | StaticImageData[]`; forms allow `blob:`/`https:`
  previews. `next/image` remote hosts are allowlisted (`images.unsplash.com`, `github.com`, https only).
- **Reconciliation (OQ-UPLOAD-1 / OQ-I18N-1):** the backend issues `/media/` paths; the client must
  stop persisting blob/external URLs. The demo's `https:` mock images are a **fixture concession**, not
  a wire contract.

---

## 5. Open questions for this module

- **OQ-UPLOAD-1:** presigned vs multipart; single vs multiple; max count; `image/*` vs jpeg/png/webp;
  no UI integration today; blob→`/media/` reconciliation.
- **OQ-I18N-1:** asset path representation across domain (StaticImageData/https) vs wire (`/media/`).

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).