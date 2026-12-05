# How authentication works

## Responsibility split

- NextAuth 4.24.15 owns CSRF, encrypted JWT cookies, session decoding, sign-in/sign-out protocol and client session synchronization.
- The backend owns credential verification, password hashing, token issuance, session revocation, account status, effective grants and resource authorization.
- The frontend owns validation, localized forms, permission-aware navigation and fail-closed server rendering. It cannot implement or verify absent backend controls.
- The existing dashboards still mutate browser-local demonstration data. A trusted session does not turn that data into production business records.

## Login

`SignInForm` calls `next-auth/react` signIn with `redirect: false`. The Credentials provider accepts only declared identifier/password fields. The server-only auth service uses the existing validated API client, `API_BASE_URL`, and relative `auth/sign-in` paths.

A successful response must contain an active identity and all four access/refresh token fields. The wire schema rejects missing/partial envelopes, unknown fields, mismatched provider-role shape and invalid expiry ordering. Before issuing a cookie, the provider verifies `auth/session` and `auth/permissions` using the access token. It rejects a changed user, role, provider, unknown grant, local-only grant or grant above the role ceiling.

The application deadline is the earliest of backend session expiry, access expiry and login plus 24 hours. It is not extended on reads. NextAuth's rolling cookie lifetime is not the application deadline.

## Session reads

Every existing real-session JWT callback rechecks backend identity and effective grants. React request-scoped cache avoids duplicate `getSession` calls during the same server render; no cross-request identity cache is introduced. Session-update payloads from the browser are ignored.

A failed check returns `SessionInvalid` with no public user. Consumers must check both this error and the user, rather than trusting NextAuth's client `status` alone. The public session exposes only identity, role, provider, status, deadline and effective permissions; no bearer or refresh token is serialized to Client Components.

Automatic refresh is deliberately disabled. Refresh rotation/replay/idempotency and durable rotated-cookie persistence need a confirmed backend contract. An expired access token requires signing in again. A request failure denies that request; parallel requests and distributed revocation still need authoritative backend enforcement.

## Registration and logout

Registration is a validating Next Server Action. It sends name/email/password only, returns a safe success/error result, and navigates to sign-in without creating a session. Role assignment is exclusively a backend operation.

Logout requires explicit form submission through NextAuth, not navigation or prefetch. The sign-out event attempts backend revocation once with the API timeout; NextAuth awaits it. Local cookie cleanup can succeed even if remote revocation fails, so the UI does not claim global revocation.

## Configuration and unavailable operation

`NEXTAUTH_SECRET` must have at least 32 characters and be generated with adequate entropy. `NEXTAUTH_URL` is a canonical origin: HTTPS in production, HTTP allowed only on loopback in development. The backend URL and secret are server-only. Unconfigured sign-in remains on the form with a localized unavailable error; the public session endpoint returns an anonymous response without breaking the storefront.

No demo identity, custom session adapter, OAuth provider, database adapter or token storage in local/sessionStorage is introduced. Recovery, verification, MFA and authenticated password changes are not falsely presented as working features.

See [../SESSION_MANAGEMENT.md](../SESSION_MANAGEMENT.md) and [../audit/OPEN_QUESTIONS.md](../audit/OPEN_QUESTIONS.md).
