# Workflow — Login (selected target)

Implementation pending; [ARCHITECTURE.md](../ARCHITECTURE.md) controls this flow.
Retain stable NextAuth 4.24.15, JWT Credentials only. No demo provider or fake user.

1. Localized SignInForm validates identifier (3–254), password (1–128), and safe
   continuation; calls next-auth/react signIn("credentials", { redirect:false, ... }).
2. NextAuth obtains CSRF and POSTs /api/auth/callback/credentials. Server authorize
   validates again and calls the server-only service with relative `auth/sign-in`
   through createApiClient({baseUrl: API_BASE_URL}); no browser-to-backend call.
3. Validate the complete SignInResponse: active identity, known role, required
   providerId for provider roles (omitted for customer/admin), all four token fields,
   nonempty tokens, future expiries and refresh expiry later than access expiry.
   Session-only or partial responses cannot establish login.
4. Bind immutable userId/providerId/role and deadline
   min(expiresAt, accessTokenExpiresAt, loginTime + 24h).
5. Before accepting login, Bearer GET auth/session must match that binding and be
   active/unexpired; GET auth/permissions must match role and contain explicit,
   catalog-valid, role-eligible grants. Missing/malformed grants, identity changes,
   revocation, HTTP/network failures deny. Empty grants allow no protected capability.
6. JWT stores binding, complete envelope, effective grants and deadline inside the
   encrypted HttpOnly cookie. The public session allowlist exposes no tokens or token
   expiries. Tokens are browser-held only as encrypted cookie content, not public JSON.
7. Only validated success redirects through safeContinuation plus NextAuth origin
   validation; errors map to localized stable codes, never raw backend text.

Every subsequent real-session JWT read repeats both authoritative GETs, replaces grants
and may shorten, never extend, the deadline. No refresh call, stale-grant fallback,
polling or push-revocation promise. See [session-renewal-flow.md](session-renewal-flow.md).

Failure branches: generic InvalidCredentials (401), AccountRestricted (403/status),
RateLimited (429), AuthUnavailable (missing configuration), AuthNetwork (transport),
AuthServer (invalid response/other fault). Retry-After is metadata, not automatic POST
retry or a currently verified UI countdown. Already-active users may see SignedInCard
only after authoritative validation. No session or success is fabricated on failure.
