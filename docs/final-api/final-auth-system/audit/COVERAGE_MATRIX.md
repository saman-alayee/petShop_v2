# Coverage Matrix — Bounded Integration and Acceptance Gate

This matrix describes the **selected target**, not a completed integration. No real
backend exists or is configured. Source work is in progress; final implementation/security
and browser verification remain pending. Documentation coverage is not backend approval.

Status legend:
- **Target / pending**: intended behavior documented; final implementation evidence absent.
- **Source-inspected**: a specific source fact was read, not runtime-certified.
- **Executed**: the stated command was run, only for the stated scope.
- **Backend required / deferred**: not implemented by this frontend integration.

## 1. Architecture and framework

| Requirement | Contract | Implementation target / evidence | Required verification | Status |
| --- | --- | --- | --- | --- |
| Single framework, Credentials only, no fake/demo identity in any environment | ARCHITECTURE, SECURITY_REQUIREMENTS R1/R8 | `src/auth.ts`, NextAuth route, `src/lib/auth/server.ts`; remove demo provider/adapter/bypass | Final provider/identity inventory and negative tests for demo/legacy claims | Target / pending |
| Stable NextAuth 4.24.15; v4 APIs, no forced OAuth/OIDC | ARCHITECTURE, NEXTAUTH_CONFIGURATION | Installed `node_modules/next-auth/package.json`: 4.24.15; peer ranges include Next 16/React 19 | Final typecheck/build/runtime compatibility; no latest-registry claim | Source-inspected; final gates pending |
| Backend identity authority, frontend orchestration/UX | ARCHITECTURE, AUTHENTICATION | Server-only auth services; no parallel custom identity system | Boundary/import review and malformed/unconfigured response tests | Target / pending |
| Next 16 Proxy with locale routing and coarse cookie filter | NEXTAUTH_CONFIGURATION, ROUTE_ACCESS_MATRIX | `src/proxy.ts`; independent layout/page session/grant checks | Public routes without auth config, overwritten path hints, safe localized redirects, no wrong-role loops | Target / pending |
| Login requires complete bearer envelope, validated credentials and no secret logging | endpoints/login.md, schemas/authentication.md | `src/auth.ts`, `src/lib/auth/api.ts`, runtime schemas | Partial/session-only envelope rejection; invalid status/expiry/identity tests | Target / pending |
| Authoritative session then permissions on login and every real-session JWT read | SESSION_MANAGEMENT, endpoints/sessions.md, endpoints/roles-and-permissions.md | `getServerSession` callbacks → `GET /auth/session` → `GET /auth/permissions` | Call order, immutable binding, grant removal, unknown grants, failure/outage denial | Target / pending; backend coherence unconfirmed |
| Absolute application deadline separate from rolling JWT cookie | SESSION_MANAGEMENT, SECURITY_REQUIREMENTS R2 | `min(login + 24h, backend expiresAt, accessTokenExpiresAt)`; shorten, never extend | Boundary/time tests and repeated writable/RSC reads cannot extend access | Target / pending |
| Encrypted HttpOnly cookie, minimal public session, invalid session has no user | SESSION_MANAGEMENT, schemas/nextauth-session.md | JWE defaults source-inspected; target `SessionInvalid` and user omission | Session serialization, consumer handling, HTTPS flags, no tokens in storage/logs/props | Source-inspected defaults; implementation/browser pending |
| No automatic renewal/rotation/single-flight implementation | endpoints/token-refresh.md, workflows/session-renewal-flow.md | Never invoke proposed refresh path; require sign-in at deadline | Assert zero refresh calls across JWT/RSC/Proxy/client reads; no retry loop | Target / pending; enabling refresh blocked by OQ-AUTH-5 |

## 2. Flows and endpoints

| Requirement | Contract | Implementation target / boundary | Required verification | Status |
| --- | --- | --- | --- | --- |
| Registration validates server-side; returns only success/error; no auto-login | endpoints/registration.md, workflows/registration-flow.md | SignUpForm → validated Server Action → server-only signUp; no NextAuth signIn/session creation | Invalid input, duplicate email, unavailable/schema failure, safe return shape and no cookie/signIn on success | Target / pending |
| Credentials login and safe error mapping | endpoints/login.md, ERROR_CONTRACTS | NextAuth Credentials; generic invalid/restricted/network/server errors | Provider matrix and localized form tests; no arbitrary error text | Target / pending |
| Sign-out event awaited; revocation bounded; local deletion even on remote failure | endpoints/logout.md, workflows/logout-flow.md | `events.signOut` → one revoke call with API timeout (default 10s) → cookie cleanup | Success/failure/timeout/absent token tests; cleanup response and copied-cookie cases | Framework order source-inspected; end-to-end pending |
| Remote revocation, session registry and logout-all | endpoints/sessions.md, SESSION_MANAGEMENT | Authoritative backend family revocation; registry/logout-all UI not selected | Backend tests incl. expired-access revocation and copied cookies | Backend required / deferred |
| Effective permissions are live grants, not role catalog projection | endpoints/roles-and-permissions.md, AUTHORIZATION | Bearer-authenticated permissions read matching current session role | Empty/removed/unknown/ineligible grants and incoherent read responses | Target / pending; OQ-AUTH-3 |
| Current-user/profile endpoint | endpoints/current-user.md | `/auth/me` remains proposed; not a substitute for session/grant checks | Backend response/schema tests before profile integration | Deferred |
| Password recovery/reset/change and policy | endpoints/password-management.md, SECURITY_REQUIREMENTS R1/R7 | No reset/change implementation; 12–128 contract has documented 15-character single-factor gap | Backend/product policy approval, token abuse and enumeration tests | Backend required / deferred; OQ-AUTH-8 |
| Verification and MFA | endpoints/verification.md, endpoints/mfa.md | No challenge/verification/MFA implementation or invented success | Backend assurance/activation policy and future integration tests | Backend required / deferred; OQ-AUTH-2/7 |
| Lifecycle/status changes invalidate sessions | AUTHENTICATION, SESSION_MANAGEMENT | Reject changed identity/role/provider, suspended/expired/revoked sessions | Live-read failure matrix; coherent backend revocation tests | Target / pending; backend required |
| Backend contract distinct from NextAuth protocol | README, openapi.yaml | **11 proposed backend paths / 17 component schemas**; `/api/auth/*` frontend-owned | Structural validation; final endpoint/schema/source agreement | Structural check executed; integration pending |

## 3. Schemas and types

| Requirement | Contract | Implementation target | Required verification | Status |
| --- | --- | --- | --- | --- |
| Separate wire DTOs, NextAuth User/JWT/public Session and UI/policy state | schemas/common.md, schemas/nextauth-session.md | `src/lib/api/schemas.ts`, `src/types/next-auth.d.ts`, policy/forms | Typecheck and serialization review; no secret fields across public boundaries | Target / pending |
| Complete login envelope and validated live identity/grants | schemas/authentication.md, session.md, permissions.md | Runtime validation before authentication; no session-only fallback | Negative envelope/expiry/binding tests and runtime/OpenAPI agreement | Target / pending |
| Invalid session contains `SessionInvalid` and no user; valid session exposes bounded expiry/grants only | schemas/nextauth-session.md, ERROR_CONTRACTS | Session callback, server adapter and client consumers | Invalid-object/key allowlist tests; optional-user handling and no authenticated UI on error | Target / pending |
| Proposed schemas are not delivered workflows | schemas/*, openapi.yaml | 17 component schemas include deferred recovery/reset/verification/refresh shapes | Do not infer working endpoints/MFA from schema presence | Documented scope; backend required |

## 4. RBAC, permissions and routes

| Requirement | Contract | Implementation target | Required verification | Status |
| --- | --- | --- | --- | --- |
| Five roles and 40 catalog entries | ROLE_CATALOG, PERMISSION_CATALOG | `permissions.ts`; local-only `demo.reset` cannot be a production grant | Catalog/doc/schema equality; unknown grants denied | Source-inspected inventory; final tests pending |
| Explicit grant AND role ceiling, including admin | AUTHORIZATION, SECURITY_REQUIREMENTS R5 | `hasPermission`/`hasAnyPermission`/`hasAllPermissions`/`canAccessRoute` | Missing/empty/forged grants, invalid role, family root plus route grant, own-scope checks | Target / pending |
| Order action ceilings | PERMISSION_CATALOG | `orders.cancel` admin-only; confirm/ship admin-any or seller-own; all require grants | Seller cannot cancel; admin confirm/ship need grants; lifecycle tests remain backend work | Source-inspected rules; final tests pending |
| Complete protected route inventory | ROUTE_ACCESS_MATRIX | **27 physical page files → 44 expanded patterns** (26 admin, 18 provider) | Final inventory/policy agreement incl. unknown/nested/dynamic routes | Physical inventory inspected; final policy tests pending |
| Resource ownership and business-mutation authorization | AUTHORIZATION, THREAT_MODEL | **Not implemented**; panels still operate on local demo records | Backend authoritative owner mapping and per-operation grant/role/lifecycle tests | Backend required; OQ-AUTH-9 production blocker |
| Permission-aware nav/actions without loading flash | AUTHORIZATION | Trusted session/grants, never local workspace as authority | Component/browser tests in fa/en, both themes and mobile/desktop; hidden ≠ enforcement | Target / pending |

## 5. Security, documentation and evidence

| Requirement | Contract | Evidence / verification | Status |
| --- | --- | --- | --- |
| Credential protection, CSRF, redirects, session/logout boundaries | SECURITY_REQUIREMENTS, THREAT_MODEL | Design requirements reconciled; source defaults do not certify deployment | Target / final security checks pending |
| Threat inventory with honest residual risk | THREAT_MODEL | 16 rows distinguish intended controls from missing backend protections | Documentation reviewed; no penetration-test claim |
| OpenAPI structural validity | openapi.yaml | Executed `node "E:/project/buisness-pet-shop/scripts/validate-openapi.mjs" "E:/project/buisness-pet-shop/docs/final-api/final-auth-system/openapi.yaml"`: **VALID OpenAPI 3.1.0, 11 paths, 17 component schemas** | Executed; structure only |
| Markdown, OpenAPI and final source agreement | endpoints/*, schemas/*, openapi.yaml | These five owned docs reconciled; full package/runtime agreement must be rechecked after source edits settle | Pending; structural validation is not semantic agreement |
| Open decisions | OPEN_QUESTIONS.md | **11 total: OQ-AUTH-1…9 + OQ-SHOP-1 + OQ-IDEMP-1** | Source-inspected register; unresolved |
| Secret/configuration hygiene | NEXTAUTH_CONFIGURATION, SECURITY_REQUIREMENTS R3 | Final diff/config and browser inspection required; no config edits in this pass | Pending |
| Final explanation/report | description/* and SECURITY_AUDIT.md | Must describe final source and distinguish frontend checks from backend work | Pending |
| Typecheck, lint, Vitest, build, browser/auth-security checks | SECURITY_AUDIT.md | Execute on the settled source; no inherited PASS accepted | Pending |

## Gate decision and baseline

The bounded target may proceed: Credentials-only NextAuth, mandatory token envelope,
live session/grant checks, fixed deadline, no refresh or demo identity, registration
without login, and timeout-bounded revocation with local cleanup on failure.

**Production acceptance is blocked.** No backend credential storage, throttling,
revocation, coherent grant reads or authoritative business ownership/mutations have
been verified. Eleven decisions remain open. Panel data is local demonstration data,
not evidence of server-protected business records.

Supplied baseline **before source edits**: typecheck passed; Vitest **472 passed /
2 failed**, both failures in ShoppingPages tests. These results were not rerun in this
documentation pass and are not final gates. Executed documentation checks: OpenAPI
structure, local links/selected obsolete claims across the five assigned files, and
`git diff --check`. Final typecheck/lint/test/build/browser/security results are pending.
See [SECURITY_AUDIT.md](SECURITY_AUDIT.md).