# Final Report — Enterprise Authentication & Authorization (NextAuth)

Date: 2026-11-17 · Branch `last-check` · Base commit `9935d65` ("start auth in project") ·
All changes are uncommitted working-tree changes; nothing was committed, pushed or fetched.

**Honest scope statement.** NextAuth is the application's actual authentication and session
framework. The frontend integration is implemented and verified against a local fixture
backend. **No production backend exists**: every `/auth/*` operation is a PROPOSED contract,
panel business data remains browser-local demo data, and no claim is made that backend
authorization, password storage, rate limiting or token issuance is verified. Frontend tests
and fixture-based browser checks are **not** backend security tests.

## 1. Version and architecture decisions

| Decision | Value | Rationale |
| --- | --- | --- |
| Framework | `next-auth@4.24.15` (stable) | Installed stable release; peer ranges support `next@16.4.2` / `react@19.3.1`. v5 beta rejected; no v4/v5 API mixing. |
| Session strategy | JWT, encrypted (`dir` / `A256GCM`) HttpOnly cookie | Required by the Credentials provider; verified from installed next-auth source. |
| Provider | One Credentials provider (`id: "credentials"`) | First-party credentials app; no OAuth/OIDC forced, no demo provider, no fake user. |
| Backend access | Server-only `createApiClient({ baseUrl: API_BASE_URL })`, relative `auth/...` paths | Existing API client reused (HTTPS guard, timeouts, mandatory zod validation); no hardcoded URLs, no bypass. |
| Login contract | Complete token envelope **required** (`signInResponseSchema`); session-only responses rejected | No invented token semantics; envelope shape is PROPOSED pending OQ-AUTH-1. |
| Session lifetime | Fixed deadline `min(backend expiresAt, accessTokenExpiresAt, login + 24 h)`; never extended | No automatic refresh anywhere (including RSC reads) until rotation semantics are confirmed (OQ-AUTH-1/5). |
| Live revalidation | Every real-session JWT read calls `auth/session` then `auth/permissions` with the bearer; identity/role/provider must match, status active, expiry future, grants explicit + role-eligible + non-demo | Backend is authoritative; any failure → `token.error = "SessionInvalid"`, `permissions: []`, session callback returns **no user**. |
| Registration | Server Action `registerAccount` validates `RegistrationInput`, calls server-only `signUp`; success navigates to sign-in, creates no session, never auto-logs in | OQ-AUTH-2 activation policy remains a backend decision. |
| Logout | Explicit form submit; `signOut` event best-effort backend revoke (10 s API timeout); local cookie cleanup always completes | Never claims backend-wide revocation success to the user. |
| Configuration gate | `authConfigured()`: `NEXTAUTH_SECRET` ≥ 32 chars + canonical `NEXTAUTH_URL` origin (https, or http loopback outside production) | Unconfigured deployments fail closed: proxy redirects, route handler 503, forms show an inline unavailable notice. |
| Authorization | Pure `authorize()` + explicit-grant `hasPermission()` (role ceiling + ownership) + `canAccessRoute()` (family root grant AND route grant) | No trust in browser-provided roles; `hasAllPermissions([])` denies; `demo.reset` is local-only and never a backend grant. |
| Layered protection | Proxy (early redirect only) → layout/page gates → Server Action validation → backend (future, authoritative) | Proxy is UX, not the authorization boundary; hidden UI is never described as enforcement. |

## 2. Inventory (verified counts)

| Item | Count | Notes |
| --- | --- | --- |
| Proposed backend operations | **11** | `openapi.yaml` paths: register, sign-in, sign-out, recovery, reset, verify, refresh, session, me, permissions (+1); refresh/verify/recovery/reset documented but **not implemented** in the frontend pending decisions. |
| OpenAPI component schemas | **17** | Validated with `@apidevtools/swagger-parser` (OpenAPI 3.1.0). |
| Roles | **5** | customer, seller, pet_lister, shelter_operator, admin — no invented roles. |
| Permission identifiers | **40** | 39 production + `demo.reset` (local-only, excluded from the wire enum and from backend grants). |
| Non-read action identifiers | **25** | 24 production + 1 local-only. |
| Guarded page files | **27** | 17 admin + 10 provider, expanding to **44** panel route patterns (26 admin + 18 provider) in `ROUTE_ACCESS_MATRIX.md` / `route-policy.ts`. |
| Unresolved decisions | **11** | OQ-AUTH-1…9, OQ-SHOP-1, OQ-IDEMP-1 in `audit/OPEN_QUESTIONS.md`. |

## 3. Executed verification (this pass)

All commands were actually executed on Windows (Git Bash), Node **v22.14.0** / npm 11.4.2
(the README documents Node 24; the actual shell runtime is 22.14.0 — recorded, not hidden).

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npm run typecheck` | **exit 0** |
| Lint | `npm run lint` | **0 errors, 17 warnings** — every warning is in a file untouched at HEAD (`Carousel`, `HeaderSearch`, `ShelterHero`, `data-table.tsx`, `PetCard.tsx`, `ProductCategoryCard.tsx`); pre-existing at `9935d65` (AGENTS.md's 15-warning baseline was measured at older commit `eb7ed72`). No new warnings introduced. |
| Unit/component | `npm test` | **43 files / 645 tests: 643 passed, 2 failed.** The 2 failures are pre-existing `src/features/shopping/ShoppingPages.test.tsx` favorites/adoption card assertions; that file and the card sources are unchanged at HEAD (verified via `git diff`). Not caused by, and not silently fixed by, this auth work. |
| Auth-focused subset | `vitest run` (15 auth/contract files) | **418/418 passed** — auth core 29, auth api 21, server action 6, config 9, session server 12, policy 16, permissions 23, route-policy 166, wire schemas 19, OpenAPI parity 2, auth form schemas 19, SignInForm 35, SignUpForm 10, SignOutAction 25, dashboard shell 26. |
| Build | `npm run build` | **exit 0** (production build; `/api/auth/[...nextauth]` present as dynamic route). |
| OpenAPI structure | `npm run api:validate` | **VALID — OpenAPI 3.1.0, 11 paths, 17 component schemas.** |
| OpenAPI ↔ runtime parity | `src/lib/api/openapi-parity.test.ts` | **2/2 passed** — every named spec example parses against its runtime zod schema (clock pinned to the spec's assumed login time); Role/Permission/SessionStatus enums match the runtime catalogs exactly; `demo.reset` absent from the wire enum. |
| Real-protocol browser | `node tests/e2e/auth-nextauth.mjs` | **45/45 checks passed** (exit 0) against an owned contract fixture + owned `next dev` server. Covers: anonymous localized redirects; CSRF-less credential POST creates no session; fa admin and en seller sign-in via the real NextAuth protocol; HttpOnly + SameSite=Lax JWE cookie; no access/refresh tokens in the public session or `document.cookie`; backend session+permissions GETs observed on every JWT read; granted admin renders `/fa/admin`, `/orders`, `/moderation`; seller renders `/en/dashboard` + own-scoped `/wallet` (LTR); seller denied `/en/admin`; customer (0 grants) denied both panels; live backend grant removal empties permissions and denies the panel without refresh; backend token revocation fails closed to sign-in; logout clears cookie, calls backend revoke, re-gates panels; registration creates no session; duplicate registration / wrong password / suspended account fail inline without a session; 16 sign-in responsive/theme checks (fa/en × light/dark × 320/375/768/1440, zero overflow). Evidence: `evidence/auth-nextauth/` (results.json, screenshots, dev-server.log). |

### 3.1 Real-protocol browser verification scope

`tests/e2e/auth-nextauth.mjs` starts an **owned local HTTP backend fixture** (127.0.0.1,
ephemeral port) implementing the proposed contract, plus an **owned `next dev` server** on
port 3010 with test-only `NEXTAUTH_SECRET` / `NEXTAUTH_URL` / `API_BASE_URL` (no `.env`
writes, no committed secrets). It refuses to run if the port is occupied and verifies the
responding server is configured before testing. The browser (Chrome via Playwright)
exercises the **actual** NextAuth protocol — no demo provider, no mocked client session:

- Anonymous proxy redirects for both panel families, fa + en, with safe continuation.
- Credential POST **without CSRF token** creates no session.
- fa admin and en seller sign-in through the real form: JWE session cookie
  **HttpOnly + SameSite=Lax**, unreadable from `document.cookie`; public
  `/api/auth/session` JSON carries id/role/providerId/status/expiry/permissions and
  **no access/refresh token values or keys**; backend session+permissions GETs observed.
- Granted panel routes render (admin home/orders/moderation; seller dashboard/wallet, LTR).
- Authenticated-but-unauthorized: seller denied `/admin`; customer denied both panels.
- **Live backend grant removal** and **live token revocation** while signed in → session
  fails closed on the next read (no refresh, no cached-grant reuse).
- Logout via explicit submit: cookie cleared, session anonymous, backend revoke called,
  panels gated again afterwards.
- Registration: success navigates to sign-in **without creating a session**; duplicate
  email shows an inline error and stays anonymous.
- Wrong password and suspended account: honest inline failures, no session.
- Sign-in surface: fa/en × light/dark × 320/375/768/1440 px — no horizontal overflow,
  form visible; screenshots in `evidence/auth-nextauth/`.

Evidence: `evidence/auth-nextauth/results.json`, screenshots, `dev-server.log`.
Earlier dev-server checks additionally reproduced and verified the **unconfigured**
fail-closed path (inline unavailable notice instead of a raw framework-error redirect).

**What this does not verify:** real credential hashing, backend rate limiting, production
token issuance/rotation/revocation semantics, server-side business authorization, TLS
deployment, MFA. Those are backend release blockers (§5).

## 4. Created and modified files

Working tree vs `9935d65`: 70 tracked files changed plus the new files below
(`git diff --stat`: 2563 insertions / 2444 deletions, including documentation).

**New source**
- `src/auth.ts` (rewritten NextAuth options), `src/lib/auth/config.ts`, `src/lib/auth/actions.ts`
- `src/features/auth/SignOutAction.tsx`, `src/providers/auth-provider.tsx`
- `src/app/api/auth/[...nextauth]/route.ts` (rewritten handler with unconfigured guards + `no-store`)

**New tests**
- `src/auth.test.ts`, `src/lib/auth/{api,actions,config}.test.ts` (api rewritten),
  `src/lib/api/openapi-parity.test.ts`, `src/features/auth/SignOutAction.test.tsx`
- `tests/e2e/auth-nextauth.mjs` (real-protocol browser verification)

**New documentation**
- `docs/final-api/final-auth-system/description/{README,AUTH_SYSTEM_EXPLANATION,ROLE_ROUTE_PERMISSION_MATRIX,ACCESS_CONTROL_EXAMPLES}.md`
- `docs/final-api/final-auth-system/FINAL_REPORT.md` (this file)
- `docs/final-api/final-auth-system/evidence/auth-nextauth/` (executed results)

**Modified source (principal)**
- `src/proxy.ts` (next-intl + `getToken`, localized fail-closed redirects, `x-pathname`)
- `src/lib/auth/{api,server,permissions,route-policy}.ts` (+ their tests)
- `src/lib/api/{client,schemas}.ts` (+ schemas tests) — complete-envelope login contract
- `src/app/[locale]/(dashboard)/{admin,dashboard}/layout.tsx`, `src/features/dashboard/components/dashboard-shell.tsx` (+ test) — grant-aware gates and navigation
- `src/app/[locale]/(main)/account/[flow]/page.tsx`, `src/app/[locale]/layout.tsx` (SessionProvider)
- `src/features/auth/{SignInForm,SignUpForm,SignedInCard,errors}.ts(x)` (+ tests), `src/components/common/LoginBtn/index.tsx`
- `src/components/common/header/{DesktopHeader,MobileHeader}.test.tsx` (session mocks)
- `src/types/next-auth.d.ts`, `messages/{fa,en}.json`, `.env.example` (names/descriptions only, no secret values; `PANEL_DEMO_*` removed)

**Modified documentation** — the `docs/final-api/final-auth-system/` contract set
(ARCHITECTURE, AUTHENTICATION, NEXTAUTH_CONFIGURATION, SESSION_MANAGEMENT, AUTHORIZATION,
catalogs, matrices, security/threat/error docs, endpoints/, schemas/, workflows/, audit/,
`openapi.yaml`, README) reconciled with the implemented source.

## 5. Remaining backend responsibilities (release blockers)

1. **OQ-AUTH-1 (critical)** — confirm the token envelope, immutable token-family identity,
   access lifetime and revocation semantics. Until then automatic refresh stays disabled.
2. **OQ-AUTH-9 (critical)** — authoritative resource ownership and server-side enforcement
   on every protected business operation. Current panels are local demo data; frontend
   gates are UX only.
3. **OQ-AUTH-5** — distributed rotation, replay detection, lost-response recovery,
   grace/idempotency, durable cookie writes.
4. **OQ-AUTH-3** — coherent session/permission reads under concurrent role changes;
   changed identity/role requires reauthentication.
5. **OQ-AUTH-6** — rate limiting (identifiers, IP/proxy trust, thresholds). NextAuth CSRF
   and Server Action origin validation are not rate limiting.
6. **OQ-AUTH-8** — password policy decision (current 12–128 contract vs NIST minimum 15),
   breached-password blocklist, Argon2id work factors, reset lifetimes. No compliance claim.
7. **OQ-AUTH-7** — admin assurance/MFA enrollment decision. No fake MFA exists.
8. **OQ-AUTH-2 / OQ-AUTH-4** — registration activation/verification outcome; suspended vs
   unverified vs MFA error differentiation.
9. **OQ-IDEMP-1** — registration/business-write idempotency and revocation with expired
   credentials. **OQ-SHOP-1** — anonymous shopping merge (deferred, out of scope).
10. Production deployment: real `NEXTAUTH_SECRET`, https `NEXTAUTH_URL`, TLS, secure-cookie
    verification, and removal of any preview-only configuration.

## 6. Known limitations recorded honestly

- No backend exists; `API_BASE_URL` unset → `NOT_CONFIGURED`, everything fails closed.
- Panel mutations remain browser-local demo writes, visibly labeled; the demo notice no
  longer claims sign-in is simulated (copy corrected in both locales).
- 2 pre-existing `ShoppingPages.test.tsx` failures remain (unrelated files, unchanged at HEAD).
- `npm audit`: 8 moderate advisories (Next.js GHSA-mfr8-8qww-v76h, minimatch DoS) — no
  dependency changes were made in this pass.
- Node runtime actually used: v22.14.0 (README documents 24; no `engines` field enforces it).
- MFA, password reset/recovery and email verification flows are documented but deliberately
  not implemented pending the decisions above.