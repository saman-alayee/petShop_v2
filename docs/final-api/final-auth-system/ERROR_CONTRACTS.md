# Error Contracts

**Selected integration target; final implementation tests are pending.** No real
backend exists or is configured. HTTP status mapping is source-inspected in
`src/lib/api/errors.ts`; UI allowlists are in `src/features/auth/errors.ts` and
provider mapping in `src/lib/auth/api.ts`. This is not verified backend behavior.

Keep five distinct surfaces separate:

1. Proposed backend HTTP failures and the client's `ApiErrorCode` mapping.
2. NextAuth Credentials sign-in result/query codes.
3. Invalid-session results during subsequent live reads.
4. Pure authorization decisions and server guard behavior.
5. Registration Server Action results.

## 1. Backend HTTP → client error codes

HTTP meanings depend on the operation. A session-read 401 is not a new credential
attempt, and a registration 401 must not be shown as "wrong password". On an existing
session read, **every** backend/transport/schema failure takes the fail-closed path
in §3 rather than exposing this table directly to the browser.

| Status / failure | `ApiErrorCode` | Login / registration handling |
| --- | --- | --- |
| 401 | `UNAUTHENTICATED` | Login: generic invalid credentials; registration: generic server error |
| 403 | `FORBIDDEN` | Generic account restricted; cannot distinguish suspended/unverified/MFA from status alone (OQ-AUTH-4) |
| 404 | `NOT_FOUND` | Generic server error for auth flows; never disclose whether a credential identifier exists |
| 409 | `CONFLICT` | Registration: duplicate email; login: generic server error |
| 422 | `VALIDATION` | Form-level validation message; no fabricated field-level backend errors |
| 429 | `RATE_LIMITED` | Safe rate-limit message; header may be parsed, but no automatic auth retry or implemented countdown |
| 5xx | `SERVER_ERROR` | Generic server error |
| Other non-success HTTP status | `HTTP_ERROR` | Generic server error; not a separate 5xx mapping |
| Missing base URL | `NOT_CONFIGURED` | Honest unavailable message, before any fetch |
| Invalid request/input/URL/header | `INVALID_REQUEST` | Provider maps to `ValidationFailed`; registration input validation must return a safe validation result, other unexpected faults stay generic |
| Malformed JSON/schema/content type | `INVALID_RESPONSE` | Generic server error; never accept a partial identity/token response |
| Unreachable / timeout | `NETWORK` / `TIMEOUT` | Safe network message |
| Aborted request | `CANCELLED` | Generic fallback; never treat cancellation as successful authentication |

Recommended problem body: `application/problem+json` with
`{ type, title, status, code, detail?, errors[]?, requestId }`, as represented by
`problemSchema`. The client **discards error bodies**. It reads `x-request-id` and
`retry-after`; that does not enable field-error rendering or status differentiation.
Adopting backend problem codes requires an explicit client/contract change (OQ-AUTH-4).

## 2. NextAuth Credentials sign-in codes

Target: provider validation/backend failures are translated to stable codes before
being thrown; v4 can surface them as sign-in result/query `error` values. All UI
rendering uses `authSignInErrorKey`, never raw `Error.message`. There is only one
provider: stable NextAuth 4.24.15 Credentials, with no fake/demo identity fallback.

| Code | Origin / meaning | UI message key |
| --- | --- | --- |
| `ValidationFailed` | Credential validation, backend 422 or invalid request | `Auth.errors.validation` |
| `InvalidCredentials` | Backend 401 during login; generic identifier/password failure | `Auth.errors.invalidCredentials` |
| `AccountRestricted` | Backend 403 or rejected inactive status; no invented distinction | `Auth.errors.restricted` |
| `RateLimited` | Backend 429 | `Auth.errors.rateLimited` |
| `AuthUnavailable` | Missing backend/auth configuration | `Auth.unavailable` |
| `AuthNetwork` | Network/timeout failure | `Auth.errors.network` |
| `AuthServer` | Other backend/schema/identity-binding failure | `Auth.errors.server` |
| `AccessDenied` | NextAuth signIn callback rejects provider/status | `Auth.errors.restricted` |
| `CredentialsSignin` | Framework fallback when provider returns null | `Auth.errors.invalidCredentials` |
| `Configuration` | Framework deployment/configuration error | `Auth.unavailable` |
| Any unknown code | Defensive opaque fallback | `Auth.errors.server` |

Login success requires a **complete** backend access/refresh token envelope and
successful live `GET /auth/session` followed by `GET /auth/permissions`. Missing
binding, session-only responses, unknown/ineligible grants or invalid deadlines
must not yield a user. Exact runtime branches must be verified in the final suite.

## 3. Session-read failures — `SessionInvalid`

`getServerSession` must invoke the configured JWT/session callbacks, not merely
trust a decrypted cookie. Every real-session read validates stored claims and the
absolute deadline, then checks backend session and permissions live with the bearer.

| Condition | Required result |
| --- | --- |
| No session cookie, undecodable cookie or no framework session | Anonymous/denied; never fabricate user fields |
| Missing/incomplete/legacy/demo binding or token envelope | Invalidate; public session has `error: "SessionInvalid"` and **no `user`** |
| At/after `min(loginTime + 24 hours, backend expiresAt, accessTokenExpiresAt)` | Same invalid result; no refresh or grace-period authentication |
| Backend session changes user, role or provider; inactive/revoked/expired | Same invalid result; never silently rebind the session |
| Missing/malformed permissions, mismatched role, unknown/role-ineligible grants | Same invalid result; no role-default or last-known-grant fallback |
| Any live-read HTTP, network, timeout or schema failure | Same invalid result; outage fails closed |
| Valid permission response with an empty grant array | Identity may remain valid, but every protected permission check denies |

The public session may retain framework metadata, but invalid results must omit
`user`; consumers must handle its absence. `SessionInvalid` is a session-state marker,
not a backend HTTP code, a successful sign-in, or a raw UI message. The server adapter
must never convert an error-bearing session into authenticated policy state. Already
open client UI can be stale until its next read; there is no push-update guarantee.

`RefreshAccessTokenError` is **not** the selected contract. Automatic refresh is
disabled until distributed rotation and durable cookie persistence are confirmed.
The proposed refresh endpoint's existence does not imply it is called. RSC reads
cannot durably clear/update cookies, so denial must work even without cleanup.

## 4. Authorization decisions and guards

The pure policy in `src/lib/auth/policy.ts` returns
`allowed | unavailable | unauthenticated | expired | suspended | forbidden`.
It does not itself perform network reads or replace effective-permission checks.

| Decision / condition | Guard behavior target |
| --- | --- |
| `unauthenticated`, including an invalid session mapped to anonymous | Localized sign-in with safe `callbackUrl`; no protected children |
| `expired` policy state | `AuthStatus session-expired`, when this state reaches the guard |
| `suspended` policy state | `AuthStatus suspended`, when this state reaches the guard |
| `forbidden`, wrong role or missing effective grant | `AuthStatus access-denied`; do not loop an authenticated user through sign-in |
| `unavailable` | Fail-closed unavailable/access-denied handling; no protected children |
| `allowed` by role policy only | Still require explicit effective grant AND role ceiling, plus relevant owner scope |

Live validation may discard expired/suspended identity before policy runs, producing
anonymous/`SessionInvalid` instead of a detailed policy state. Do not promise a
specialized page for every backend denial or leak status not available in the contract.

`requireAccess()` uses `AUTH_<DECISION>` errors internally. They are not public HTTP
responses or permission enforcement for all operations. The role policy/helper alone
does not prove authorization of production business data: **server business mutations
and authoritative ownership checks are not implemented**; panels remain local demo data.

## 5. Registration Server Action

- Validate input on the server and call `POST /auth/register` through the server-only
  client. The browser receives only a serializable success/error result, not a user,
  token envelope, backend response body or exception stack.
- Validation failure → safe validation key; 409 → `errors.emailTaken`; 422 →
  `errors.validation`; `NOT_CONFIGURED` → `unavailable`. Other errors use the
  allowlist in §1. Backend field errors are unavailable because bodies are discarded.
- Success requires a schema-valid backend 2xx. It can navigate to sign-in, but
  **does not call NextAuth signIn, create a cookie or claim authenticated state**.
  Activation/unverified outcomes remain OQ-AUTH-2; never invent verification success.
- No success UI for an unavailable backend. Registration's duplicate-email disclosure
  is deliberate; recovery/reset/verification/MFA remain unimplemented proposals.

## 6. Logout failure semantics and acceptance

NextAuth awaits `events.signOut` before returning cookie cleanup. Backend revocation
is attempted once when usable token material exists, bounded by the API timeout
(default 10 seconds). Catch remote failure/timeout so local deletion can still be
returned. Do not report remote revoke as successful merely because local logout
completed; copied cookies and undelivered cleanup remain distinct cases. No automatic
retry/refresh loop is part of this contract.

Final provider/session/registration/guard tests, browser checks and backend tests are
pending; see [audit/SECURITY_AUDIT.md](audit/SECURITY_AUDIT.md). This documentation pass
makes no production-readiness or backend enforcement claim.