# Session Management — Selected Target

Implementation/tests pending; no live backend verified. See
[audit/COVERAGE_MATRIX.md](audit/COVERAGE_MATRIX.md).

## Artifact and absolute lifetime

NextAuth 4.24.15 Credentials uses JWT: JWE dir/A256GCM, HttpOnly, SameSite=Lax, Path=/,
Secure and __Secure- naming on HTTPS; chunking is framework-managed. Tokens are
browser-held only inside this encrypted HttpOnly cookie, transiently accessed on
server; never public session JSON or web storage.

maxAge:86400 is not absolute: core/routes/session.js re-encodes writable JWT reads;
updateAge is database-only. Bind the application deadline once at login to
`min(expiresAt, accessTokenExpiresAt, loginTime+24h)`. Deny at/after it independently of
cookie validity; later backend expiry can shorten, never extend, it. Validate active
identity and future session/access/refresh expiries; refresh expiry exceeds access expiry.
Public expiry is bounded; RSC getServerSession strips framework expires: use user.expiresAt.

## Establishment and every real-session JWT read

Credentials callback validates complete envelope and authoritative session/grants before
issuing a session. Registration, session-only responses, legacy/demo cookies or fake
users cannot authenticate. Store immutable userId/providerId/role and fixed deadline.

On each subsequent real-session JWT read:
1. Validate stored binding/envelope/deadline.
2. GET auth/session with Bearer, no-store: same userId/providerId (including omission)
   and role, active, unexpired. Changed identity/role/provider invalidates; never rebind.
3. GET auth/permissions with same bearer: validate role, updatedAt and explicit catalog
   grants. Unknown/role-ineligible grants reject response; empty array grants nothing.
4. Replace grants immediately for this read. Missing/malformed data, HTTP/network/schema
   errors or revocation fail closed; no role-default or last-known-grant fallback.
5. Keep expiry within login bound/current backend expiry; expose successful allowlist only.

Not push synchronization: open UI may be stale until another read. Two GETs need coherent
backend binding (OQ-AUTH-3); later mutations must independently authorize atomically.
Wire AuthSession.permissions may be omitted for legacy compatibility (extension to
implement), but internal missing effective grants deny. demo.reset is not production.

## Automatic refresh DISABLED

POST /auth/token/refresh remains PROPOSED, not invoked, even with a refresh token.
Never refresh in JWT reads, RSC getServerSession, Proxy or timers. Reauthenticate at
the access-token-bounded deadline. No grace-window or process-local lock assumption.

Installed next-auth/next/index.js uses no-op RSC response setters: rotated cookies
would not persist; concurrent instances could consume the same token. Enabling refresh
requires reviewed distributed rotation/idempotency, replay, response-ordering and durable
cookie-write semantics (OQ-AUTH-5), preserving immutable binding. RSC denial applies on
each read even when invalid-cookie cleanup cannot persist.

## Logout and revocation

core/routes/signout.js awaits events.signOut, then returns cookie cleanup. With available
token material, attempt backend auth/sign-out once, 10-second timeout, then allow
local logout regardless. Do not claim no delay or cookies cleared before the event.
Failure/timeout, undecodable JWT, absent tokens or undelivered cleanup cannot prove
remote revoke. Backend must securely identify/revoke the family despite access bearer
expiry (OQ-AUTH-1), without granting other expired-token access.

Copied cookies may work until remote revoke is observed on the next read or the fixed
deadline; backend outage fails closed. Local sign-out alone does not revoke a copy.
Logout-all/session registry UI remain deferred recommendations. Backend security changes
must invalidate/revoke sessions, not just update frontend display claims.
