# Endpoint — Token Refresh

**PROPOSED, NOT INVOKED in the selected target. OQ-AUTH-1/5 are unresolved.**
Machine-readable: [OpenAPI](../openapi.yaml), `POST /auth/token/refresh`.

Automatic refresh is disabled even though login requires a complete token envelope. The application expires at `min(expiresAt, accessTokenExpiresAt, loginTime + 24h)` and requires sign-in again. Never refresh in RSC `getServerSession`. Current source does refresh in JWT callbacks; removal is pending, not completed by this documentation pass.

## Existing proposed wire contract (retained, not enabled)

No access-bearer requirement; the body contains the refresh credential. Future transport must be server-only, relative path `auth/token/refresh`.

`RefreshInput`: strict object containing `refreshToken` (nonempty string).

```json
{ "refreshToken": "example-refresh-token-not-a-credential" }
```

**200 — TokenEnvelope**, illustrative at `2026-11-17T12:00:00Z`:

```json
{
  "accessToken": "example-access-token-not-a-credential",
  "accessTokenExpiresAt": "2026-11-17T12:15:00Z",
  "refreshToken": "example-rotated-token-not-a-credential",
  "refreshTokenExpiresAt": "2026-12-17T12:00:00Z",
  "session": {
    "userId": "u_123",
    "role": "seller",
    "providerId": "p_9",
    "status": "active",
    "expiresAt": "2026-11-18T12:00:00Z"
  }
}
```

All four envelope fields are required. Optional `session` may never rebind user/provider/role or extend the original application deadline. Future runtime checks must validate expiry ordering, activity and identity. Tokens never enter public session fields, URLs or logs.

**401/403/422/429/500:** invalid credential, restricted account, invalid body, throttle, backend fault respectively. There is no selected runtime retry/refresh behavior because the endpoint is uninvoked.

## Conditions before a separate enablement decision

Backend/security owners must confirm immutable session-family binding, expiry limits, rotation, replay detection and revocation. They must define distributed concurrent-request/idempotency behavior across instances and tabs, including failures and lost responses. Neither a process-local lock nor a guessed grace window establishes safety.

The frontend must demonstrate durable cookie persistence from a supported writable context. NextAuth v4 RSC reads have no-op response setters, so returning a rotated JWT there does not persist it. Concurrent writes and stale-cookie replay need explicit tests. Until these decisions and tests exist, retain refresh disabled; issuing a refresh token does not authorize its use.
