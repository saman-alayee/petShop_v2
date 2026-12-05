# Architecture — Selected Authentication Target

**Frontend implemented; backend integration pending.** The source now implements this
target: Credentials-only NextAuth, required token envelope, no automatic refresh,
explicit backend grants. The pre-implementation gaps recorded at `9935d65` (demo
authentication, optional login tokens, role-derived grants) are closed; remaining
backend obligations are in [audit/COVERAGE_MATRIX.md](audit/COVERAGE_MATRIX.md) and
[FINAL_REPORT.md](FINAL_REPORT.md).

## 1. Version decision (D1)

Retain installed stable **next-auth 4.24.15**, JWT Credentials, on Next 16.4.2 / React
19.3.1. Peer ranges support those majors; this is not a fresh registry/latest-version
check or runtime certification. Use v4 authOptions, NextAuth, getServerSession and
next-auth/react signIn/signOut; no beta/v5 API mixing.

Installed-source evidence:
- next-auth/next/index.js awaits request APIs/params. RSC getServerSession uses no-op
  response setters and removes expires; rotated cookies cannot persist there.
- core/routes/session.js invokes jwt on reads and re-encodes writable responses.
  updateAge throttles database sessions, **not JWT sessions**.
- core/routes/signout.js awaits events.signOut **before** returning cookie cleanup.
- Next's local dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md describes
  Node-runtime Proxy, not an Edge-only authentication boundary.

## 2. Approach comparison (D2)

| Approach | Decision |
| --- | --- |
| NextAuth Credentials + encrypted JWT cookie carrying backend tokens | Selected: first-party credentials, backend identity authority, NextAuth lifecycle/CSRF/cookies |
| OAuth/OIDC | Deferred: no actual provider requirement |
| NextAuth database sessions | Not a drop-in replacement for v4 Credentials JWT; no database requirement |
| Backend cookie/BFF without NextAuth | Viable but violates the single-framework mandate |

Token semantics remain unconfirmed (OQ-AUTH-1). **Session-only responses cannot establish
login.** The complete existing proposed token envelope is required by the provider.

## 3. Responsibility split (D3)

NextAuth owns orchestration, /api/auth/* protocol, encrypted HttpOnly cookies, protocol
CSRF, session reads and local sign-out. Backend owns credentials, hashing, throttling,
status, immutable session/token-family binding, revocation, grants, ownership and audit.
Every future production data operation must independently authorize at the backend.
No live backend or production mutation API exists. Browser-local demo writes are
**not server-protected** by route guards or hidden controls.

## 4. Component map (D4)

| Existing location | Selected target / work remaining |
| --- | --- |
| src/auth.ts | Credentials only; complete login validation, fixed deadline, authoritative reads; no refresh |
| src/app/api/auth/[...nextauth]/route.ts | Retain v4 GET/POST outside locale routing |
| src/lib/auth/api.ts | server-only; createApiClient({baseUrl: process.env.API_BASE_URL}); relative auth/sign-in, auth/register, auth/session, auth/permissions, auth/sign-out |
| src/lib/auth/server.ts | Retain getServerSession adapter; explicit grants, fail closed |
| src/lib/auth/policy.ts, permissions.ts, route-policy.ts | Effective grants AND role ceilings AND ownership; admin order cancellation |
| src/types/next-auth.d.ts | Separate wire/User/JWT/public Session; no public tokens |
| src/features/auth/* | Registration server action, no auto-login; remove demo entry; hide unsupported forgot-password link |
| src/proxy.ts, RouteGuard.tsx, layouts | Safe localized callbackUrl; independent server guards |
| dashboard-shell.tsx, account controls | Trusted session navigation, never local workspace role as authority |

Default apiClient currently reads API_BASE_URL, but auth services pass leading-slash
paths rejected by its segment guard and lack server-only isolation. Setting an env var
alone does not produce working integration.

## 5. Session decisions (D5–D9)

- **D5:** JWT maxAge 86400 alone is not absolute; cookie expiry can slide. Bind expiry
  at login to `min(expiresAt, accessTokenExpiresAt, login+24h)`; shorten, never extend.
- **D6:** Public allowlist: identity, role/provider, active status, bounded expiry and
  effective grant strings. No tokens, token expiries or demo flag.
- **D7:** Tokens are browser-held only inside encrypted HttpOnly JWT cookies; transient
  server access only. Never public JSON, logs, Client Components or web storage.
- **D8:** Automatic refresh **DISABLED**. POST /auth/token/refresh remains PROPOSED,
  never invoked. Distributed rotation/idempotency and durable cookie-write semantics
  need confirmation (OQ-AUTH-5). Never refresh in RSC getServerSession.
- **D9:** Before login acceptance and on each real-session JWT read, GET auth/session
  with Bearer verifies same userId/providerId/role, active status and future expiry;
  GET auth/permissions verifies matching role and explicit catalog-valid grants.
  Unknown/role-ineligible grants, changed identity/role/provider, invalid data,
  revocation and network errors fail closed. Removed grants apply on the next read.
  No polling or instant push-update claim for already-open UI.

## 6. Providers (D10)

Only credentials. No demo-preview, fake users, alternate demo adapter or env bypass.
Preview is local demonstration data, not identity. Remove existing demo-provider source
later; do not bypass real guards to preserve preview access.

## 7. Enforcement and redirects (D11–D12)

1. Node Proxy retains next-intl and segment-aware classification. Public traffic works
   without auth config. Coarse cookie check only, no refresh. Anonymous panels redirect
   directly to /{locale}/account/sign-in with safe callbackUrl. Overwrite inbound
   path-hint headers; hints never authorize.
2. Layouts/pages independently read a backend-validated session. Existing RouteGuard
   wraps **27 page files / 44 expanded panel patterns** (26 admin, 18 provider).
   Wrong-role users receive access-denied, not sign-in loops.
3. UI requires role ceiling AND grant; demo selection never changes identity or scope.
4. Future server mutations/backend check permission, owner and lifecycle. Current demo
   writes have no such server enforcement.

Use safeContinuation plus NextAuth origin validation; block external/protocol-relative
paths, traversal/control characters and account loops. Check resources before protected
data fetches; wrapping pre-fetched children alone is insufficient.

## 8. Dependencies

[audit/OPEN_QUESTIONS.md](audit/OPEN_QUESTIONS.md) tracks session binding/revocation,
registration status, coherent grant reads, errors, rotation, CSRF, MFA ownership,
password-policy upgrade and hash/throttle operations. None is silently implemented.
