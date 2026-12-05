# Error Handling

The client error taxonomy (Confirmed), the proposed problem format (labeled recommendation), HTTP
status mapping, and validation rules. Evidence: `src/lib/api/errors.ts`, `src/lib/api/client.ts`,
`src/lib/api/schemas.ts` (`problemSchema`), `docs/backend-api/ERRORS_AND_VALIDATION.md`,
`docs/backend-api/BACKEND_IMPLEMENTATION_NOTES.md`. AGENTS.md §10, §13, §17.

> **No universal error format is implemented.** The client maps HTTP status → an `ApiErrorCode` and
> reads `x-request-id`/`retry-after` headers; it does **not** currently parse a response error body
> (`client.ts` discards error bodies). The `problemSchema` below is a **proposed** format the backend
> should adopt and the client should be extended to read. Do not assume an existing error contract.

---

## 1. Client error taxonomy (Confirmed — `errors.ts`)

`ApiErrorCode` (14 values):
`NOT_CONFIGURED | INVALID_REQUEST | INVALID_RESPONSE | UNAUTHENTICATED | FORBIDDEN | NOT_FOUND |
CONFLICT | VALIDATION | RATE_LIMITED | SERVER_ERROR | HTTP_ERROR | NETWORK | TIMEOUT | CANCELLED`.

`ApiError` carries `{ code, status (default 0), requestId?, retryAfterMs? }`.

### 1.1 HTTP status → code (`httpError`)
| Status | Code |
| --- | --- |
| 401 | `UNAUTHENTICATED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` |
| 409 | `CONFLICT` |
| 422 | `VALIDATION` |
| 429 | `RATE_LIMITED` |
| ≥ 500 | `SERVER_ERROR` |
| other 4xx | `HTTP_ERROR` |

- `requestId` ← `x-request-id` header.
- `retryAfterMs` ← `retry-after` header: numeric → seconds×1000; HTTP-date → `max(0, date − now)`;
  invalid → undefined.
- **412 / 413 / 415 have no dedicated code** → `HTTP_ERROR`. The backend should still use them
  semantically (412 stale version, 413 payload too large, 415 unsupported media type); the client
  will surface `HTTP_ERROR` unless extended (Inferred).

### 1.2 Client-generated codes (no HTTP)
| Code | Trigger |
| --- | --- |
| `NOT_CONFIGURED` | `apiClient` has no base URL — **every call throws this before fetch today** |
| `INVALID_REQUEST` | URL guard failure, GET/HEAD with body, non-finite query number, bad header |
| `INVALID_RESPONSE` | non-JSON content type, or body fails the **mandatory zod schema** |
| `NETWORK` | fetch rejection (offline/DNS) |
| `TIMEOUT` | exceeded `timeoutMs` (default 10000) |
| `CANCELLED` | aborted via the lifecycle `AbortController` |

---

## 2. Client transport rules (Confirmed — `client.ts`)

These constrain what the backend must honor:
- **HTTPS-only** base URL (HTTP allowed for localhost/127.0.0.1/[::1]); rejects base userinfo/query/
  hash; decodes then re-encodes path segments, rejecting empty/`.`/`..`/`\`/`%`/`?`/`#`/whitespace/
  control chars.
- `credentials: "omit"`, `cache: "no-store"`, `redirect: "error"`. **No auth header, no interceptors,
  no token refresh.**
- `serializeQuery`: drops null/undefined; arrays → **repeated keys**; non-finite numbers →
  `INVALID_REQUEST`.
- Header validation (token/value regexes); sets `Accept: application/json, application/problem+json`.
- Body: JSON with a replacer rejecting non-finite numbers; GET/HEAD + body → `INVALID_REQUEST`.
- Success **requires** a JSON content type **and** a mandatory zod schema (`ApiRequest<T>`).
- **Retries:** opt-in 0/1/2, **GET/HEAD only**, on `NETWORK` or 429/502/503/504; backoff
  `retryAfterMs ?? 250·2^attempt`; aborted if delay > 2000 ms; **mutations never retried**. One
  `AbortController` for the whole lifecycle → `TIMEOUT` vs `CANCELLED`.

**Backend obligations:** honor `Retry-After` on 429/503; expose `x-request-id`; return JSON with a
correct content type; never require a body on GET; support repeated query keys for array filters.

---

## 3. Proposed problem format (recommendation — `problemSchema`)

`schemas.ts:13` (RFC 9457-style). **Proposed, not implemented:**
```jsonc
{
  "type": "string(0,200)",        // URI reference identifying the problem type
  "title": "string(1,200)",       // short human-readable summary
  "status": 400,                   // int 400–599, mirrors HTTP status
  "code": "string(1,80)",         // stable machine code (maps to ApiErrorCode)
  "detail": "string(0,1000)",     // optional human-readable detail
  "requestId": "id",              // correlates with x-request-id
  "errors": [                      // optional field-level validation errors (≤100)
    { "field": "string(1,160)", "code": "string(1,80)" }
  ]
}
```
- Content-Type `application/problem+json` (the client already sends it in `Accept`).
- `code` should align with `ApiErrorCode` (e.g. `VALIDATION`, `CONFLICT`, `NOT_FOUND`).
- `errors[]` enables field-level form display. The dashboard forms currently show a **generic
  `invalidField`** message rather than raw zod text; wiring `errors[]` would let them highlight
  specific fields (Inferred — requires a client change).
- **Do not leak internals** (stack traces, SQL, secrets) in `detail` (AGENTS.md §13.10). `error.tsx`
  shows messages only in development.

---

## 4. Validation rules (Confirmed client-side; backend must mirror)

### 4.1 Boundary normalization
- **Ids:** `decodeURIComponent(id).trim().toLowerCase()` in try/catch → `""` on malformed
  (`identifiers.test.ts`). Backend matches case-insensitively after decoding, or 404 on malformed.
- **Catalog selection:** `normalizeSelection` trims/dedupes lists, drops non-strings, requires finite
  non-negative prices, validates sort against an allowlist, coerces page to int ≥ 1
  (`catalog/filters.ts`). Unsupported filters/sorts → **422**, not silently ignored.
- **Money:** integer Toman, non-negative, ≤ MAX_SAFE_INTEGER; commission integer bps 0–10000.
  Per-context minimums (product/pet draft price ≥ 1; payout > 0; adoption free).
- **Slugs:** `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`; unique per resource. Duplicate → 409 (proposed; demo
  returns `invalidInput`). Non-Latin name slug generation is **Unconfirmed** (OQ-SLUG-1).
- **Images:** wire accepts `/media/` paths only; upload MIME jpeg/png/webp, ≤ 5 MB; magic-byte checks
  + quarantine server-side (`BACKEND_IMPLEMENTATION_NOTES.md`).
- **Report:** `other` reason ⇒ details ≥ 5 (superRefine); details ≤ 500.
- **Moderation note:** 5–500 chars (`resolveDemoReport`); wire `ReportDecision.note` min 1 —
  divergence (backend should enforce ≥ 5 to match UI).

### 4.2 Validation error response
**422** + problem with `errors[]` listing each invalid `{field, code}`. The form schemas
(`features/dashboard/schemas.ts`, `lib/catalog/schemas.ts`, `lib/blog/schemas.ts`,
`lib/report/schemas.ts`, `lib/qa/schemas.ts`) define the client rules; the backend must enforce
equivalent server-side rules — **client validation is never a substitute** (AGENTS.md §13.2).

---

## 5. Per-context error behavior (Confirmed UI states)

| Context | Failure | UI behavior |
| --- | --- | --- |
| Detail fetch | 404 / null | `notFound()` → localized `NotFoundView` (real 404, never soft) |
| Route error | thrown | `src/app/[locale]/error.tsx` with `reset()`; message dev-only |
| Catalog empty | 200 `[]` | `CatalogEmptyState` with reset |
| Mutation forbidden | 403 | `role="alert"` `actionForbidden` |
| Mutation invalid | 422 | `role="alert"` `invalidField` / `invalidAmount` |
| Insufficient funds | 409 | `role="alert"` `insufficientFunds` |
| Invalid transition | 409 | localized invalid-transition message |
| Payout success | 201/200 | `role="status"` `payoutRequested`; form cleared |
| Report submit | throw | error message shown (`submitReport` contract: resolve=success, throw=error) |
| Auth denied | gate | `AuthStatus access-denied` (`role="status"`) |
| Backend absent | `NOT_CONFIGURED` | inert forms / demo data; **never fake success** |
| Image load fail | `onError` | token-based fallback (`ImageOff`/`PawPrint` + localized message) |
| Rate limited | 429 | client retry (GET only) honoring `Retry-After`; else error |

**Demo writes must be visibly labeled demo/local** (AGENTS.md §17). A demo `MutationResult`
`{ok:false, reason}` maps to the proposed HTTP statuses in [responses.md](schemas/responses.md) §3.3.

---

## 6. Not-found vs conflict vs validation (decision guide)

- **404 NOT_FOUND:** resource id does not resolve (after normalization). Detail pages → `notFound()`.
- **409 CONFLICT:** duplicate slug; invalid state transition; insufficient funds; idempotency key
  reused with a changed payload (proposed). The demo lumps several of these into `MutationResult`
  reasons — the backend should separate them semantically.
- **422 VALIDATION:** syntactically valid request that fails business/schema rules (bad sort, price
  below minimum, note too short, unsupported report target).
- **412 (proposed):** stale `lifecycle.version` on a mutation (`If-Match`). No dedicated client code
  today (→ `HTTP_ERROR`); extend the client when concurrency is wired (OQ-IDEMP-1).
- **401 vs 403:** 401 = no/invalid/expired session; 403 = authenticated but wrong role/owner/suspended.

---

## 7. Frontend integration

The client surfaces `ApiError` to callers; pages map `NOT_FOUND` → `notFound()`, others → the error
boundary or a localized inline message. **No error body is parsed today** — adopting `problemSchema`
requires extending `client.ts` to read `errors[]` and `detail` (Inferred, documented change). The
backend must return consistent statuses (§1.1) and headers (`x-request-id`, `retry-after`) so the
existing client mapping works without modification.