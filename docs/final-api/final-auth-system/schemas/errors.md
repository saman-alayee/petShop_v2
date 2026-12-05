# Error Schemas

Existing ApiError: code, status (0 if client-generated), optional requestId/retryAfterMs.
14 codes: NOT_CONFIGURED, INVALID_REQUEST, INVALID_RESPONSE, UNAUTHENTICATED, FORBIDDEN,
NOT_FOUND, CONFLICT, VALIDATION, RATE_LIMITED, SERVER_ERROR, HTTP_ERROR, NETWORK, TIMEOUT,
CANCELLED. See [../ERROR_CONTRACTS.md](../ERROR_CONTRACTS.md).

Existing problemSchema is z.object, NOT strict: unknown fields are stripped. Required:
type (max 200), title (1–200), status (integer 400–599), code (1–80), requestId (1–120).
Optional detail max 1000; errors max 100 entries, each field (1–160), code (1–80).
Nested error objects also strip unknown fields. OpenAPI allows extras to match accepted
wire input. requestId is REQUIRED in body examples; ApiError.requestId remains optional
because it comes from a header. Body schema exists but HTTP errors currently discard it.

No automatic field-level error mapping, suspension/verification differentiation or MFA
challenge parsing is implemented. OQ-AUTH-4 records any future parser extension.

Target NextAuth error codes: ValidationFailed, InvalidCredentials, AccountRestricted,
RateLimited, AuthUnavailable, AuthNetwork, AuthServer; defensive framework fallbacks
AccessDenied/CredentialsSignin/Configuration. Current UI mapping is incomplete; target
localized key parity must be tested in fa/en. Never render raw backend/framework text.
Policy decisions remain allowed/unavailable/unauthenticated/expired/suspended/forbidden;
requireAccess throws AUTH_<DECISION> for server callers, not HTTP response bodies.
