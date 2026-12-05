# Endpoint Module — Password Management

**Status: PROPOSED** for recovery/reset (forms exist as informational cards today);
**Recommendation** for authenticated change (no UI exists).
Machine-readable: [../openapi.yaml](../openapi.yaml) `POST /auth/recovery`, `POST /auth/reset`.

## `POST /auth/recovery` — forgot password (PROPOSED)

### Request — `RecoveryInput` (Confirmed DTO)

```json
{ "identifier": "sara@example.com" }
```

`identifier`: 3–254 chars (email or username).

### Responses

| Status | Meaning |
| --- | --- |
| 202 | **always** for well-formed input, whether or not the account exists (enumeration-safe). Body: `{ "accepted": true }` (`Acknowledgement` DTO) |
| 422 | malformed identifier |
| 429 | throttled (per identifier + per IP) + `Retry-After` |

### Backend requirements

- Generate a cryptographically random single-use reset token; store **hashed**;
  expiry ≤ 15 min (recommended); invalidate prior outstanding tokens for the account.
- Deliver via the account's verified channel; never return the token in the response.
- Uniform response shape/timing for known and unknown identifiers.
- Audit-log the request (no token value).

## `POST /auth/reset` — reset confirm (PROPOSED)

### Request — `ResetInput` (Confirmed DTO)

```json
{ "token": "…16–2048 chars…", "password": "new password, 12–128 chars" }
```

### Responses

| Status | Meaning |
| --- | --- |
| 200 | password updated; body `Acknowledgement`. All existing sessions/refresh families should be revoked (recommended) |
| 401 | token invalid/expired/already used (generic message, no reason detail) |
| 422 | password policy violation (`errors[]`) |
| 429 | throttled confirm attempts |

### Backend requirements

- Constant-time token lookup by hash; single-use; attempt limiting per token and per IP.
- Apply the same password policy as registration (12–128; breached-password screening
  recommended).
- On success: invalidate the token, revoke sessions (recommended), audit-log.

## Frontend behavior

`/account/forgot-password` and `/account/reset-password` are honest informational
cards today (backend unconfigured). When the backend lands, forms submit through
`apiClient` with these DTOs; success states render only on validated 2xx. No fake
"email sent" success is shown while unconfigured.

## Authenticated password change (Recommendation — not in OpenAPI, no UI)

Sketch for the backend team if the product adds it:
`POST /auth/password/change` with `{ currentPassword, newPassword }`, Bearer-authenticated,
re-authentication required, same policy as reset, revokes other sessions, audit-logged.
Not required by any current project surface; deliberately excluded from the implemented
contract and from the UI.