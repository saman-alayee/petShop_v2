# NextAuth Configuration — Selected Target (v4.24.15)

**Not all implemented.** See [audit/COVERAGE_MATRIX.md](audit/COVERAGE_MATRIX.md).
Retain one authOptions in src/auth.ts, existing GET/POST handler outside [locale],
v4 APIs, encrypted JWT strategy and maxAge 86400. updateAge is database-only, not an
hourly JWT renewal control. Keep debug false and secure framework cookie defaults;
production NEXTAUTH_URL must be canonical HTTPS. Credentials is the only provider.

## 1. Credentials and service boundary

Authorize extracts declared fields, validates CredentialInput (identifier 3–254,
password 1–128, optional safe continuation), then calls the server-only auth service.
Use `createApiClient({ baseUrl: process.env.API_BASE_URL })` with relative paths,
e.g. `auth/sign-in`; leading slash creates an empty segment rejected by the client.
Retain HTTPS, no-store, redirect:error, credentials:omit, timeout and schema validation.
Missing base URL yields NOT_CONFIGURED. Client components must not import the service;
shared UI error mapping must remain free of server-only imports.

Require complete SignInResponse: nonempty tokens, ordered future expiries, active
unexpired identity, known role and providerId for provider roles. Session-only/partial
envelopes fail. Bind immutable userId/providerId/role and fixed deadline
`min(expiresAt, accessTokenExpiresAt, loginTime+24h)`. Validate authoritative session and
grants before accepting login. Use only stable [error codes](ERROR_CONTRACTS.md).

## 2. Protocol and callbacks

NextAuth owns /api/auth/* sign-in, callback, session, CSRF and sign-out, not backend
/auth/* or CRUD. Its React client supplies CSRF for protocol POSTs. Registration's
future server action uses Next.js same-origin/action safeguards and server validation;
it is not covered by NextAuth protocol CSRF.

- signIn: real Credentials and validated active identity only.
- jwt login: store binding, envelope, effective grants and fixed deadline.
- jwt every real-session read: reject legacy/demo/incomplete cookies and expired
  deadlines. GET auth/session with Bearer: same userId/providerId/role, active/unexpired.
  GET auth/permissions: matching role and explicit catalog-valid grants. Replace grants,
  including empty array; never merge defaults. Unknown/role-ineligible grants,
  HTTP/schema/network/identity failures deny, without cached-grant fallback. Backend
  expiry may shorten, never extend, the bound. Cookie cleanup only where writable;
  RSC denial must not depend on persistence. Client updates cannot set claims.
  **Never invoke auth/token/refresh** in callbacks, RSC, Proxy or timers.
- session: construct a fresh allowlist: id, optional validated name/email, role,
  providerId where applicable, active status, bounded expiresAt and effective grants;
  bounded expires where available. No tokens/expiries, demo flag, raw errors or spread
  of unknown objects. Failed reads expose no authenticated user/old grants. RSC v4
  getServerSession strips expires; policy uses user.expiresAt.

## 3. Logout

With token material, POST auth/sign-out (Bearer, no body, no retry, **10-second timeout**,
empty 204 schema). Catch errors without secrets. NextAuth awaits the event before
cookie cleanup: it can delay logout up to its bound. Local logout completes despite
failure. Undecodable/expired JWTs or absent tokens prevent the attempt; no remote-revoke
claim. Backend must securely revoke the family despite bearer expiry, without granting
other expired-token access.

## 4. Preview, Proxy and retrieval

Remove demo-preview authentication, synthetic users and PANEL_DEMO_ROLE identity
selection. Local data/notices confer no session; demo.reset is not a backend grant.
Do not bypass guards to retain preview access.

Keep Node src/proxy.ts, next-intl and segment-aware classification. Anonymous panels
redirect directly to localized sign-in with safe callbackUrl; overwrite inbound path
hints. Wrong roles reach server denial, not loops. Public traffic works without secret.
Cookie decoding alone cannot verify revocation/grants. Layouts/pages independently use
getSession → connection → getServerSession and explicit effective grants. Sidebar and
controls use trusted session, never local workspace kind. Client session is presentation
only; no polling or push-revocation promise.

## 5. Environment

NEXTAUTH_SECRET / AUTH_SECRET, NEXTAUTH_URL and API_BASE_URL are server-only;
NEXT_PUBLIC_SITE_URL is SEO-only. Remove demo-auth config usage during implementation.
This pass edits no .env.example, dependency, setting or source config.
