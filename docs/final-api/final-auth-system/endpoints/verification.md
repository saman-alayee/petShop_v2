# Endpoint Module — Verification

**Status: PROPOSED; whether verification is required at all is UNCONFIRMED — OQ-AUTH-2.**
Machine-readable: [../openapi.yaml](../openapi.yaml) `POST /auth/verify`, `POST /auth/verify/resend`.

## `POST /auth/verify` — confirm verification token (PROPOSED)

### Request — `TokenInput` (Confirmed DTO)

```json
{ "token": "…16–2048 chars…" }
```

### Responses

| Status | Meaning |
| --- | --- |
| 200 | account verified → `status: "active"`; body `Acknowledgement` |
| 401 | token invalid/expired/used (generic) |
| 429 | attempt limit reached |

## `POST /auth/verify/resend` — resend verification (PROPOSED)

### Request — `RecoveryInput` (Confirmed DTO)

`{ "identifier": "…" }` — same shape as recovery.

### Responses

| Status | Meaning |
| --- | --- |
| 202 | always for well-formed input (enumeration-safe); body `Acknowledgement` |
| 422 | malformed identifier |
| 429 | resend cooldown / throttling + `Retry-After` |

## Backend requirements

- Cryptographically random tokens/codes; hashed at rest; single-use; expiry
  (≤ 24 h for email links recommended); per-account attempt limits; resend cooldown
  (e.g. 60 s) and daily cap.
- Never disclose the code/token in responses or logs; uniform responses for unknown
  identifiers.
- Verification state transitions are audit-logged; sign-in of an unverified account
  returns 403 until verified (if OQ-AUTH-2 chooses mandatory verification).
- **Phone verification is not required by any current surface** — not specified.
  If added later, code length/attempt/expiry limits must be defined before any UI.

## Frontend behavior

`/account/verify` remains an honest informational card until the backend supports
verification. Registration does not claim "verification email sent" unless the backend
response says so. **No fake verification form, code input, or success state exists.**