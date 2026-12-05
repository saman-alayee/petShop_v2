# Authentication — Selected Flows & Backend Contract

Backend /auth/* endpoints are PROPOSED. This is the target, not working integration;
see [audit/COVERAGE_MATRIX.md](audit/COVERAGE_MATRIX.md). Server-only services use
createApiClient({baseUrl: process.env.API_BASE_URL}) with relative auth/... paths.

## Registration

Retain name, email and password (12–128) fields. SignUpForm → server action → validate
RegistrationInput server-side → POST auth/register → validate existing sessionSchema-
compatible AuthSession response. Return safe success/error only, not an authenticated
session. On validated 201 navigate to localized sign-in. Never auto-login or retain
credentials for another request. Backend assigns customer, hashes passwords, throttles;
409 duplicate is a deliberate enumeration trade-off.

AuthSession accepts only active/suspended, not pending_verification. Registration's
legacy response authenticates nobody. Mandatory verification requiring another response
needs a backend contract change (OQ-AUTH-2); it is not already representable and does
not prove email delivery. Failures show honest errors, not success.

## Login

SignInForm → NextAuth v4 signIn(credentials, redirect:false) → CSRF provider callback
→ server CredentialInput validation → backend auth/sign-in. Require complete existing
token envelope, active unexpired known identity, providerId for provider roles and
expiry ordering. Reject session-only/partial responses. Bound lifetime to
`min(expiresAt, accessTokenExpiresAt, login+24h)`. Validate authoritative session and
grants before granting access.

Backend: generic 401 wrong/unknown credentials, 403 restricted account, 422 validation,
429 throttling, 5xx faults. Error bodies are discarded today: suspended versus unverified
is indistinguishable (OQ-AUTH-4). Do not infer verification guidance from generic 403.
See [ERROR_CONTRACTS.md](ERROR_CONTRACTS.md). No credentials/tokens in URLs, logs,
web storage or public sessions. Sanitize and localize continuation/callbackUrl.

## Session reads and logout

Each real-session JWT read GETs auth/session (immutable user/provider/role, active,
unexpired), then auth/permissions (matching role, explicit catalog grants). Unknown
grants/network failures fail closed; removals apply on the next read. Changed identity/
role/provider requires reauth. Refresh is disabled, including RSC getServerSession.
See [SESSION_MANAGEMENT.md](SESSION_MANAGEMENT.md).

NextAuth clears cookies after best-effort sign-out event (one attempt, 10-second timeout).
No remote-revocation claim on error; backend must revoke families despite access bearer
expiry. Session registry/logout-all remain recommendations, not defined endpoints.

## Password, verification and MFA

Existing proposed POST /auth/recovery and /auth/reset remain deferred. Keep informational
routes; hide forgot-password link while unsupported. POST /auth/verify and /auth/verify/resend
also remain deferred; verify is informational. No phone OTP, MFA, password-change or
additional session endpoint is invented. Privileged MFA ownership is OQ-AUTH-7, not an
assurance-level claim.

Actual registration/reset DTO minimum is 12, maximum 128. NIST SP 800-63B-4's 15-character
minimum for single-factor passwords is an unresolved backend/product upgrade, not
compliance achieved (OQ-AUTH-8). Blocklists, hash parameters and throttle operations/
ownership remain release requirements. Recovery/reset proposals need uniform responses,
single-use hashed expiring tokens, limits and revocation; not invoked in this target.

## Lifecycle, profile and preview

Activation/reinstatement allows new login. Suspension/deletion/revocation must make
authoritative reads deny. Role/provider/user changes invalidate binding and require
reauth; permission-only changes replace grants per read. Backend independently enforces
each future operation. Browser roles/local workspace cannot override it.

GET /auth/me remains proposed, not a login dependency; fabricate no absent name/email.
AuthSession permissions optional on wire, effective grants mandatory internally.
Public session exposes identity/status/expiry/grants, never tokens. No demo provider
or fake users; local demo data/mutations are not server-authorized operations.
