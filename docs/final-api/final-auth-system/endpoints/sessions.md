# Endpoint — Current Session

**PROPOSED backend contract; selected frontend target, not implemented.**
Machine-readable: [OpenAPI](../openapi.yaml), `GET /auth/session`.

## Contract

- Server-only client calls relative path `auth/session` with `Authorization: Bearer <accessToken>`.
- **200:** [AuthSession](../schemas/session.md): `userId`, `role`, optional `providerId`, `status`, `expiresAt`, optional wire `permissions`.
- **401:** invalid, expired or revoked bearer/session.
- **403:** restricted account. **500:** backend failure.
- No request body; no tokens in the response.

## Required use in the selected target

After strict sign-in validation and on **every real-session NextAuth JWT read**, fetch this endpoint and then `GET /auth/permissions`. This is not an optional future renewal check. Use uncached authoritative responses. Network, timeout, schema or authorization failures deny the session; never retain cached grants as a fallback.

Compare `userId`, `role` and the exact optional `providerId` with the immutable sign-in binding. A changed identity, role or provider invalidates the session and requires reauthentication; never overwrite the original binding. Require active status and future expiry. The original application deadline is `min(signIn.expiresAt, accessTokenExpiresAt, loginTime + 24h)`; later checks can shorten it, never extend it.

Wire `permissions` remains optional for legacy compatibility. It does not replace the explicit, validated effective grants from `GET /auth/permissions`; missing internal grants mean deny. See [permissions](roles-and-permissions.md).

The backend must make revocation and account restrictions visible immediately, bind the bearer to one immutable session identity, and coordinate the two reads consistently (OQ-AUTH-1/3). A change occurring after a frontend check must still be enforced by the backend on each protected operation.

## Scope and current gaps

Current source does not perform these authoritative reads. Automatic refresh is **disabled in the selected target**, including RSC `getServerSession`; the current refresh implementation must be removed from that path later.

There is no active-session registry UI or confirmed logout-all contract. Listing/revoking other devices is a deferred product/security recommendation, with no endpoint or schema invented here. Logout of the current session uses only [the existing proposed sign-out contract](logout.md).
