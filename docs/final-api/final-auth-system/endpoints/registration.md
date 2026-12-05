# Registration — POST /auth/register

PROPOSED backend, selected target; [OpenAPI](../openapi.yaml).
SignUpForm must call a server action that validates RegistrationInput before the
server-only service: createApiClient({baseUrl: API_BASE_URL}), relative auth/register.
Existing form imports the service directly: source correction pending.

Request: name 1–100, email (z.email), password 12–128 verbatim. UI trims name/email;
wire bounds do not trim automatically. No role or continuation field. Backend assigns
customer, revalidates input, hashes passwords and throttles; never logs credentials.
NIST 15-character single-factor minimum is a pending upgrade from actual 12 (OQ-AUTH-8).

| Response | Meaning |
| --- | --- |
| 201 AuthSession | legacy identity/status/expiry payload; establishes NO NextAuth session |
| 409 CONFLICT | duplicate email (deliberate enumeration trade-off) |
| 422 VALIDATION | generic validation notice; error bodies not parsed today |
| 429 RATE_LIMITED | throttled; Retry-After metadata |
| 500 SERVER_ERROR | backend fault |

Validate 201 with existing sessionSchema-compatible contract (active/suspended only).
Return safe action success, navigate to localized sign-in; never auto-login, mint
cookies, return the session to establish identity, or retain credentials for login.
No success if unconfigured/unreachable/schema-invalid. Pending verification is not a
wire status; if required, backend must confirm a new registration response (OQ-AUTH-2).
Do not claim verification email delivery from this response. NextAuth CSRF does not
cover this action: use Next.js same-origin/action protections and backend rate limits.
