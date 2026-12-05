# Final Auth System — Backend Contract & Implemented Frontend

Proposed backend contract plus the implemented NextAuth v4 frontend. The source now
matches this target (Credentials-only provider, live backend revalidation, fail-closed
sessions); the backend itself does not exist yet, so every `/auth/*` operation remains
PROPOSED and no production-readiness claim is made. Verified facts, source gaps and
release blockers are separated in [audit/COVERAGE_MATRIX.md](audit/COVERAGE_MATRIX.md);
executed results are in [FINAL_REPORT.md](FINAL_REPORT.md).

- **Framework:** `next-auth@4.24.15` (stable) on `next@16.4.2`, `react@19.3.1`.
- **Session strategy:** JWT (required by the Credentials provider), encrypted
  (`dir` / `A256GCM`) HttpOnly cookie. Verified from installed source
  (`node_modules/next-auth/jwt/index.js`, `core/lib/cookie.js`).
- **Backend:** no live backend exists. Without API_BASE_URL the client throws
  NOT_CONFIGURED and the UI fails closed. Implemented: server-only
  createApiClient({baseUrl: API_BASE_URL}) with relative auth/... paths.
- **Login:** complete token envelope required; no session-only fallback. Fixed deadline
  min(expiresAt, accessTokenExpiresAt, login+24h); authoritative session/grant GETs on
  each real-session JWT read. Automatic refresh disabled, including RSC reads.
- **Preview:** no demo provider or fake authenticated user exists; panel data remains
  browser-local demo data, visibly labeled.
- **Registration:** server action validates existing fields/response; success navigates
  to sign-in, creates no session and never auto-logs in.
- **Inventory:** 11 proposed backend operations; 40 permission identifiers (39 production,
  1 local-only), 25 non-read action identifiers (24 production, 1 local-only), 5 roles,
  27 guarded page files expanding to 44 panel route patterns.

## Reading order

| Step | Document |
| --- | --- |
| 1 | [ARCHITECTURE.md](ARCHITECTURE.md) — approach comparison, responsibility split, decisions |
| 2 | [AUTHENTICATION.md](AUTHENTICATION.md) — flows: registration, login, logout, verification, password, MFA evaluation, account lifecycle |
| 3 | [NEXTAUTH_CONFIGURATION.md](NEXTAUTH_CONFIGURATION.md) — exact v4 configuration, callbacks, route handler, proxy composition |
| 4 | [SESSION_MANAGEMENT.md](SESSION_MANAGEMENT.md) — cookie/JWT lifecycle, renewal, rotation, revocation |
| 5 | [AUTHORIZATION.md](AUTHORIZATION.md) — RBAC + permission + ownership model, enforcement layers |
| 6 | [ROLE_CATALOG.md](ROLE_CATALOG.md) · [PERMISSION_CATALOG.md](PERMISSION_CATALOG.md) · [ROUTE_ACCESS_MATRIX.md](ROUTE_ACCESS_MATRIX.md) |
| 7 | [SECURITY_REQUIREMENTS.md](SECURITY_REQUIREMENTS.md) · [THREAT_MODEL.md](THREAT_MODEL.md) · [ERROR_CONTRACTS.md](ERROR_CONTRACTS.md) |
| 8 | [endpoints/](endpoints/) — backend business endpoint specs · [openapi.yaml](openapi.yaml) — OpenAPI 3.1 |
| 9 | [schemas/](schemas/) — the four type layers (domain / wire / NextAuth / UI) |
| 10 | [workflows/](workflows/) — end-to-end sequence walkthroughs |
| 11 | [audit/](audit/) — coverage gate, open questions, security audit |
| 12 | [description/](description/) — post-implementation explanation, role/route/permission matrix, access-control examples · [FINAL_REPORT.md](FINAL_REPORT.md) — executed gates and remaining backend responsibilities |

## Scope boundaries

- **NextAuth protocol endpoints** (`/api/auth/*`) are frontend-owned framework routes.
  They are documented in [NEXTAUTH_CONFIGURATION.md](NEXTAUTH_CONFIGURATION.md) and are
  **not** backend business endpoints; they do not appear in `openapi.yaml`.
- **Backend business endpoints** (`/auth/*` on the future API origin) are specified in
  [endpoints/](endpoints/) and `openapi.yaml`. The backend remains authoritative for
  credential validation, password storage, account status, token issuance/revocation,
  role assignment, ownership, and audit logging.
- The storefront shopping lists (cart/favorites/adoption) are browser-local and public;
  they are not protected resources and are out of scope for authorization enforcement.
- No OAuth/OIDC provider is forced into this first-party credentials application
  (rationale in [ARCHITECTURE.md](ARCHITECTURE.md) §2).

## Status labels used throughout

| Label | Meaning |
| --- | --- |
| **Confirmed** | Verified against repository source at the commit noted in the document |
| **PROPOSED** | Contract this frontend will implement against; backend must confirm |
| **UNCONFIRMED** | Backend/product decision required; tracked in `audit/OPEN_QUESTIONS.md` |
| **Recommendation** | Not required by current project scope; documented for the backend team |

## Validation

```sh
npm run api:validate   # scripts/validate-openapi.mjs → @apidevtools/swagger-parser
```

`openapi.yaml` is validated with `@apidevtools/swagger-parser` (already a declared
devDependency). Markdown endpoint docs and the OpenAPI document are kept in agreement;
disagreements are defects, not interpretations.