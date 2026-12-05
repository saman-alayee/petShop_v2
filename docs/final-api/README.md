# Final API Specification — Pet Marketplace (`buisness-pet-shop`)

**Purpose:** the primary, backend-ready technical reference for implementing the server API that this
frontend will eventually consume. Every contract here was extracted from the **actual frontend
implementation** (routes, views, forms, fetchers, domain types, and the demo repository), not from
filenames or assumptions.

> **Read this first.** This repository has **no business backend**. The only backend-coupled code is
> authentication (one route handler, `src/app/api/auth/[...nextauth]/route.ts`, and one server
> action, `src/lib/auth/actions.ts` — implemented NextAuth, specified in
> [final-auth-system/](final-auth-system/README.md) and outside this specification's scope). There
> are **no business route handlers, no business server actions, no database, and no network calls**
> for any operation documented here. `src/lib/api/client.ts` throws `ApiError("NOT_CONFIGURED")`
> before any `fetch`. All data is
> demonstration data served from `src/data/*` through `src/lib/api/*`, and all panel mutations are
> browser-local writes to a zustand/`localStorage` demo repository. **Nothing in this document is a
> live endpoint.** Every path, method, request, and response below is a **proposal derived from
> frontend evidence**, intended to guide backend implementation.

---

## How to read this specification

### Confidence legend (applies to every contract)

| Label | Meaning |
| --- | --- |
| **Confirmed** | Directly evidenced by frontend code that consumes/produces this exact shape (a fetcher return type, a form schema, a rendered field, a demo-repository mutation). The field/behavior is required for the current UI to work. |
| **Inferred** | Strongly implied by frontend structure but not pinned to an exact wire shape (e.g. a server-side aggregation that the client currently computes locally, or a path naming convention). Reasonable default; backend may refine. |
| **Unconfirmed** | The frontend does not provide enough information to determine the contract. Marked inline as **`UNCONFIRMED — Backend decision required`** and collected in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md). |

### Coverage status legend (used in [COVERAGE_MATRIX.md](COVERAGE_MATRIX.md))

| Status | Meaning |
| --- | --- |
| `DOCUMENTED` | A contract (or an explicit unresolved item) exists for this UI operation. |
| `UNCONFIRMED` | The operation is inventoried but its contract requires a backend decision; see OPEN_QUESTIONS. |
| `LOCAL-ONLY` | The operation is fully client-side today (shopping lists, demo writes) with a proposed server contract. |
| `NOT-APPLICABLE` | No API is needed (purely presentational, static, or inert UI). |

### The central finding you must understand before implementing

The frontend consumes **rich, deeply-nested domain aggregates** (`PetFoodProduct`, `PetDetails`,
`ShelterDetail`, `BlogPost`). The previously-proposed wire DTOs in `src/lib/api/schemas.ts`
(`productSchema`, `petSchema`, `shelterSchema`, `articleSchema`) are **flat** and **cannot populate
those UI aggregates**. This is the single largest gap in the existing contract.

This specification therefore documents response contracts in **two layers**:

1. **The UI-required domain shape** (Confirmed by actual rendering/fetcher usage) — see
   [schemas/entities.md](schemas/entities.md) and [DATA_MODEL.md](DATA_MODEL.md).
2. **The existing flat wire DTO** (from `schemas.ts`) — recorded verbatim, with every divergence
   flagged as an open question.

Where the two disagree, the **UI-required shape wins as the source of truth for what the backend must
return**, and the divergence is logged in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) rather than silently
"fixed". Do not implement the flat DTO and assume the UI will work.

---

## Document map

### Foundations
| File | Contents |
| --- | --- |
| [API_OVERVIEW.md](API_OVERVIEW.md) | Module inventory, full proposed operation table, no-network boundary, rendering/data-flow model. |
| [AUTHENTICATION.md](AUTHENTICATION.md) | Pointer only — implemented authentication is specified in [final-auth-system/](final-auth-system/README.md) and is out of scope here. |
| [AUTHORIZATION.md](AUTHORIZATION.md) | Roles, ownership rules, per-operation access, status-transition authority. |
| [COMMON_CONVENTIONS.md](COMMON_CONVENTIONS.md) | Naming, identifiers, money/units, dates, images, pagination, filtering, sorting, idempotency, concurrency. |
| [DATA_MODEL.md](DATA_MODEL.md) | The three-layer type system, entity relationships, and the domain↔wire divergence analysis. |
| [TYPE_INDEX.md](TYPE_INDEX.md) | Canonical registry of every domain, contract, and view-model type with its source file. |
| [ERROR_HANDLING.md](ERROR_HANDLING.md) | Client error taxonomy, the proposed problem format, HTTP status mapping, validation rules. |
| [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) | Every unresolved backend decision, with evidence and a recommendation. |
| [BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md) | Consolidated decision register from the 2026-11 audit: per-question module, evidence, and API impact. |
| [API_AUDIT_REPORT.md](API_AUDIT_REPORT.md) | Audit record: coverage matrices, endpoint inventory, corrections applied, readiness assessment. |
| [API_FINAL_AUDIT_REPORT.md](API_FINAL_AUDIT_REPORT.md) | Final pre-handoff QC (2026-11-28): independent re-verification, the three §12 matrices, per-module readiness, and the overall handoff assessment. |
| [COVERAGE_MATRIX.md](COVERAGE_MATRIX.md) | Every UI route/feature/action → required API → documentation file → status. |

### Canonical schemas (referenced by endpoints; defined once)
| File | Contents |
| --- | --- |
| [schemas/shared.md](schemas/shared.md) | `id`, `money`, `timestamp`, `image`/`localPath`, `lifecycle`, `problem`, page envelope. |
| [schemas/enums.md](schemas/enums.md) | Every enum/union, canonical values, and divergences between layers. |
| [schemas/entities.md](schemas/entities.md) | Rich domain aggregates the UI requires (Product, Pet, Shelter, BlogPost, Order, Payout, Report, Wallet, Ledger, …). |
| [schemas/requests.md](schemas/requests.md) | Request DTOs (create/update inputs, transitions, decisions, queries) mapped to actual forms. |
| [schemas/responses.md](schemas/responses.md) | Response envelopes, pagination metadata, list/detail projections. |

### Endpoint modules (one per actual feature area)
| File | Feature area |
| --- | --- |
| [endpoints/auth.md](endpoints/auth.md) | Pointer only — authentication endpoints are specified in [final-auth-system/](final-auth-system/README.md) and are out of scope here. |
| [endpoints/products.md](endpoints/products.md) | Public catalog/detail/related + seller/admin CRUD. |
| [endpoints/pets.md](endpoints/pets.md) | Public catalog/detail + pet_lister/shelter_operator/admin CRUD. |
| [endpoints/shelters.md](endpoints/shelters.md) | Public catalog/detail + shelter pets + operator/admin CRUD. |
| [endpoints/categories.md](endpoints/categories.md) | Catalog categories, species, cities (filter universes). |
| [endpoints/blog.md](endpoints/blog.md) | Published posts (storefront) + admin article CMS. |
| [endpoints/engagement.md](endpoints/engagement.md) | Comments, questions/answers, report submission. |
| [endpoints/shopping.md](endpoints/shopping.md) | Favorites, cart, saved-adoption list (`/me`). |
| [endpoints/orders.md](endpoints/orders.md) | Seller/admin order list/detail + status transitions. |
| [endpoints/finance.md](endpoints/finance.md) | Wallet, payouts, ledger/transactions. |
| [endpoints/providers.md](endpoints/providers.md) | Admin provider registry + provider workspaces. |
| [endpoints/moderation.md](endpoints/moderation.md) | Report queue, assignment, decisions, content state, restore. |
| [endpoints/analytics.md](endpoints/analytics.md) | Admin + provider dashboards (KPIs, trends, performance tables). |
| [endpoints/activity.md](endpoints/activity.md) | Activity feed + audit trail. |
| [endpoints/media.md](endpoints/media.md) | Image upload (proposed presigned flow; no UI integration today). |

### Workflows (multi-operation sequences)
| File | Flow |
| --- | --- |
| [workflows/listing-crud.md](workflows/listing-crud.md) | Create/edit/delete a product, pet, or shelter listing. |
| [workflows/order-lifecycle.md](workflows/order-lifecycle.md) | Order status transitions and financial side-effects. |
| [workflows/payout-lifecycle.md](workflows/payout-lifecycle.md) | Request → approve/reject → pay, with fund reservation. |
| [workflows/moderation.md](workflows/moderation.md) | Report → assign → decide → content action → restore. |
| [workflows/catalog-query.md](workflows/catalog-query.md) | URL-synced filter/sort/search/pagination. |
| [workflows/shopping-local.md](workflows/shopping-local.md) | Client-side favorites/cart/adoption and the proposed server sync. |

---

## Relationship to existing documentation

- `docs/backend-api/API_CONTRACT.md` — a previously-generated **proposed** operation table (~90
  operations). This specification cross-references it, corrects path inconsistencies found in the
  fetchers, and expands each operation into a full request/response/error/integration contract.
- `docs/backend-api/DATA_MODELS.md`, `AUTHORIZATION_MATRIX.md`, `ERRORS_AND_VALIDATION.md`,
  `BACKEND_IMPLEMENTATION_NOTES.md` — authoritative for the **implemented client boundary** and the
  **proposed** server rules. Verified against source; reused, not duplicated.
- `docs/backend-api/openapi.yaml` — an **orphaned** artifact (its generator `scripts/generate-openapi.mjs`
  is missing). **Not** treated as a source of truth here; it was not diffed against `schemas.ts`.
- `AGENTS.md` (repo root) — the verified architectural reference (routes, layering, conventions).

## Verification posture

This is a documentation deliverable. No backend was implemented, no endpoint was invented without
frontend evidence, and no frontend semantics were silently changed. Type normalization
recommendations are recorded in [DATA_MODEL.md](DATA_MODEL.md) / [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md);
any source edits are minimal, necessary, and gated behind `npm run typecheck`. See
[COVERAGE_MATRIX.md](COVERAGE_MATRIX.md) for the completeness audit and the final verification report.

**Re-audit (2026-11-26):** every source line-citation in this specification was re-verified against
the working tree at commit `ea04ab2`; the corrections applied and the remaining decision register are
recorded in [API_AUDIT_REPORT.md](API_AUDIT_REPORT.md) and
[BACKEND_OPEN_QUESTIONS.md](BACKEND_OPEN_QUESTIONS.md).

**Final pre-handoff audit (2026-11-28):** an independent endpoint-by-endpoint re-verification against the
working tree confirmed the contracts, corrected the remaining inaccuracies, and added **BQ-13**. The
complete QC record, the coverage / endpoint / data-model matrices, and the per-module readiness verdict
are in [API_FINAL_AUDIT_REPORT.md](API_FINAL_AUDIT_REPORT.md).