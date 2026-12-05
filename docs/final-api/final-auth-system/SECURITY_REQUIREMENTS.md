# Security Requirements

**Selected target; implementation acceptance and backend verification are pending.**
This document follows [ARCHITECTURE.md](ARCHITECTURE.md) and
[SESSION_MANAGEMENT.md](SESSION_MANAGEMENT.md). Source is being changed; requirements
below are not completed runtime controls. No real backend exists or is configured,
and this integration is not production-ready.

Standards references: NextAuth v4 and local Next.js authentication guidance; OWASP
Authentication, Authorization, Session Management and Password Storage cheat sheets;
OWASP ASVS V2/V3/V4; NIST SP 800-63B-4. These are design references, not compliance
certification. RFC 9700 applies only if OAuth is adopted; none is selected.
**NextAuth alone does not eliminate the threats in [THREAT_MODEL.md](THREAT_MODEL.md).**

## R1 — Credentials and registration

- Use stable **NextAuth 4.24.15, Credentials only**. Login passwords travel in the
  POST body to `/api/auth/callback/credentials`, then server-to-server to
  `POST /auth/sign-in`. Registration instead uses a validated Server Action, then
  `POST /auth/register`; it is not a NextAuth registration endpoint or a direct
  browser-to-backend call. Require HTTPS in production.
- Validate input again on the server. Never accept client-selected roles, owners,
  status or grants. Never log/store credentials in URLs, analytics or web storage.
  Support password managers, paste and appropriate autocomplete.
- Registration returns **only a serializable success/error result**, never backend
  identity or tokens. Success requires a schema-valid backend response and does
  **not** establish a NextAuth session or automatically sign in. Activation and
  verification policy remain OQ-AUTH-2.
- Password hashing, verification, compromised-password blocking and throttling are
  backend obligations, not implemented controls here. Require generic login failures
  for unknown identifiers and wrong passwords. OWASP's Argon2id baseline is 19 MiB,
  2 iterations and parallelism 1; tune against capacity before deployment.
- **Password-policy gap:** current registration/reset contracts allow 12–128
  characters. NIST SP 800-63B-4's single-factor minimum is 15 (8 as part of MFA).
  The current contract does not satisfy that single-factor minimum. Resolve
  OQ-AUTH-8 rather than silently changing the contract or claiming compliance.
  Avoid composition requirements and arbitrary periodic password changes.

## R2 — Session, cookies, renewal and logout

- Require the complete backend login envelope: identity/role/provider/status/session
  expiry plus `accessToken`, `accessTokenExpiresAt`, `refreshToken` and
  `refreshTokenExpiresAt`. Session-only/partial responses cannot authenticate.
  Validate active status, future expiries and refresh expiry later than access expiry.
- Before login acceptance and on every subsequent real-session JWT read, including
  `getServerSession`, call `GET /auth/session` with the bearer, then
  `GET /auth/permissions`. Require the same user/role/provider binding, active status,
  future expiry and explicit validated grants. Changed binding, malformed data,
  revocation or network failure must deny; no cached-identity/role-default fallback.
- Bind the application deadline at login to
  `min(loginTime + 24 hours, backend expiresAt, accessTokenExpiresAt)`. Later backend
  expiry can shorten, never extend it. Deny at/after it even if the cookie decrypts.
  Writable JWT reads may roll cookie expiry; `maxAge: 86400` alone is not absolute
  and `updateAge` applies to database sessions, not JWT sessions.
- Retain framework JWE (`dir`/`A256GCM`), HttpOnly, SameSite=Lax, Path=/, Secure and
  the `__Secure-` session-cookie prefix on HTTPS. These defaults are source-inspected
  in `node_modules/next-auth/core/lib/cookie.js` and `jwt/index.js`; browser and
  deployment configuration remain unverified.
- Tokens are browser-held only inside the encrypted HttpOnly cookie, with transient
  server access. Never expose them in public JSON, Client Component props, logs or
  web storage. Valid public sessions allowlist identity, role/provider, active status,
  bounded expiry and effective grants. Invalid sessions carry
  `error: "SessionInvalid"` and **no `user`**; non-null does not mean authenticated.
  RSC `getServerSession` strips framework `expires`; use bounded application expiry.
- **Automatic refresh is disabled.** `POST /auth/token/refresh` is PROPOSED, never
  called by JWT callbacks, RSC, Proxy, timers or client effects. Expiry requires
  sign-in. Distributed rotation, replay/lost-response handling, response ordering and
  durable cookie persistence remain OQ-AUTH-5. A process-local lock is insufficient;
  installed `next-auth/next/index.js` has no-op RSC cookie response setters.
- NextAuth **awaits `events.signOut` before cookie cleanup**. With usable token
  material, attempt backend revocation once through the API client, bounded by its
  timeout (10 seconds by default), without retries. Catch remote failures so local
  cookie deletion can still be returned. This is not instantaneous logout.
- Cookie deletion depends on the response reaching the browser; it does not prove
  remote revocation or logout-all. Copied cookies may work until revocation is seen
  on the next live read or the fixed deadline; backend outage denies reads too.
  Token-family revocation, including safe revocation after access expiry, remains
  OQ-AUTH-1/OQ-IDEMP-1. Invalid RSC reads must deny even when cleanup cannot persist.

## R3 — Transport, CSRF and configuration

- Auth services must be server-only and use `createApiClient` with server
  `API_BASE_URL`. Without a base URL, fail `NOT_CONFIGURED` before fetch. Client
  guards require HTTPS (loopback HTTP exception), reject base userinfo/query/hash
  and unsafe path segments, and use response schemas, `credentials: "omit"`,
  `redirect: "error"` and `cache: "no-store"`.
- NextAuth provides protocol CSRF checks for Credentials sign-in/sign-out and
  session updates. Registration instead uses the Next Server Action boundary and
  origin checks, plus server validation. Neither is rate limiting or protection for
  future direct browser-to-backend requests; those remain OQ-AUTH-6.
- `NEXTAUTH_URL` must be the canonical HTTPS origin in production. Secrets/backend
  credentials stay server-only, never in `NEXT_PUBLIC_*` or commits.
- Preserve existing security headers: nosniff, framing denial, baseline CSP,
  Referrer-Policy, Permissions-Policy and conditional HSTS. CSP script tightening
  needs a separate compatibility review; the baseline is not complete XSS defense.

## R4 — Redirect safety

Require `safeContinuation()` **and** NextAuth same-origin callback validation. Reject
external/protocol-relative destinations, control characters, traversal and account
loops. Proxy path hints must overwrite inbound values and must never authorize.
Verify localized redirects and wrong-role access-denied behavior without sign-in loops.

## R5 — Permissions, route gates and resource authorization

- Five roles: `customer`, `seller`, `pet_lister`, `shelter_operator`, `admin`.
  The frontend catalog has **40 entries**, including local-only `demo.reset`, which
  is not a production grant.
- Require an **explicit effective backend grant AND the role ceiling**, plus owner
  scope when applicable. Missing/empty grants authorize nothing; unknown or
  role-ineligible grants invalidate the authoritative response. Admin role alone
  grants nothing. `orders.cancel` is admin-only; `orders.confirm` and `orders.ship`
  allow admin-any or seller-own scope, still requiring explicit grants.
- Proxy is a coarse cookie filter, not live authorization. Layouts/pages independently
  validate sessions and permissions. Protected inventory: **27 physical page files
  → 44 expanded patterns** (26 admin, 18 provider), not 44 separate files or evidence
  of backend enforcement.
- Live session/grant reads are not atomic business authorization. Backend coherence
  under role changes remains OQ-AUTH-3; open UI may be stale until its next read.
  Every future backend operation must independently check current identity, grant,
  role ceiling, authoritative owner and lifecycle before accessing protected data.
- **Server business mutations and authoritative resource ownership checks are not
  implemented.** Panels remain browser-local demo data. Workspace selection, scoped
  demo deletes, hidden buttons and route wrappers do not protect production records.
  Resource mapping/enforcement is OQ-AUTH-9, a production blocker.
- Backend/operations must implement credential-stuffing/brute-force defenses:
  identifier/IP throttling, trusted proxy handling, cooldowns, 429/Retry-After and
  monitoring. No backend protection is verified by this documentation pass.

## R6 — Error and information hygiene

Use allowlisted codes in [ERROR_CONTRACTS.md](ERROR_CONTRACTS.md), never backend
internals, stacks, secrets or raw error text. Login must be enumeration-safe;
registration's 409 duplicate-email disclosure is an explicit product trade-off.
Require `debug: false`; development displays never justify secret logging. The API
client discards problem bodies, so suspended/unverified distinctions and field-level
backend messages must not be fabricated (OQ-AUTH-4).

## R7 — Verification, reset and MFA

No password reset, verification challenge or MFA implementation is delivered by this
integration. Endpoint/schema proposals are not operating flows. Before recovery is
implemented, require random single-use tokens, hashed storage, expiry, attempt limits,
resend cooldown, enumeration-safe responses, no-store/no-referrer, URL-token removal
and log redaction. Exact limits remain backend decisions. Admin MFA/assurance requires
an explicit product/security decision (OQ-AUTH-7), not a fake UI or an assurance claim.

## R8 — No demo identity

No demo provider, synthetic user, fallback identity or environment-based bypass is
permitted in any environment. Local datasets may remain clearly labeled, but never
establish identity or bypass real route guards. Removal of old identity paths must be
verified against the final source, not inferred from these requirements.

## R9 — Dependency and version hygiene

Retain stable `next-auth@4.24.15`; use v4 APIs only, not v5/beta configuration. Installed
peer ranges include Next 16 and React 19; this is source evidence, not deployment or
latest-registry certification. No additional dependency is required by these docs.

## R10 — Acceptance and evidence

Frontend checks prove only what they execute; they cannot certify backend credential
storage, revocation, throttling, ownership or business mutations. Record commands and
results in [audit/SECURITY_AUDIT.md](audit/SECURITY_AUDIT.md). Baseline results before
source edits are not final gates. There are **11 open decisions** (9 auth + 2 inherited)
in [audit/OPEN_QUESTIONS.md](audit/OPEN_QUESTIONS.md). Production acceptance remains
blocked; unrun checks must remain explicitly unverified.