# Authentication Wire Schemas

Existing DTO names: src/lib/api/schemas.ts. OpenAPI describes the selected target, not
exact current-source parity. Strict objects except problemSchema (unknown keys stripped).
Passwords pass verbatim, never client-hashed.

| Request | Existing fields |
| --- | --- |
| CredentialInput | identifier 3–254; password 1–128; optional continuation starts /, max 2048 (sanitize separately) |
| RegistrationInput | name 1–100; email; password 12–128; no role or continuation |
| RecoveryInput | identifier 3–254 |
| TokenInput | token 16–2048 |
| ResetInput | token 16–2048; password 12–128 |
| Acknowledgement | accepted boolean |

## SignInResponse — selected target, PROPOSED backend

Flat AuthSession plus REQUIRED accessToken, accessTokenExpiresAt, refreshToken and
refreshTokenExpiresAt. Nonempty tokens; UTC ISO timestamps; refresh expiry later than
access expiry. Provider rejects session-only/partial envelopes, inactive/expired
identity, expired tokens or missing provider binding. Bind deadline at login to
min(expiresAt, accessTokenExpiresAt, login+24h), never extend. Current source permits
an absent envelope: correcting that is implementation work.

OpenAPI uses one closed object with property references, not allOf extending a closed
AuthSession (which rejects token fields). Cross-field/current-time validation needs
runtime tests; structural OpenAPI validation does not prove those comparisons.

## RefreshInput / TokenEnvelope — PROPOSED, not invoked

RefreshInput: required nonempty refreshToken. TokenEnvelope: all four token fields,
optional AuthSession session. Automatic refresh disabled. Optional session cannot
permit rebinding user/role/provider or retaining stale grants. Future refresh needs
immutable family binding, distributed rotation and durable cookie writes; never RSC.

Registration validates AuthSession active/suspended, creates no NextAuth session and
returns safe action success only; navigate to sign-in. pending_verification is a contract
change (OQ-AUTH-2), not accepted today. CurrentUser / EffectivePermissions:
[user.md](user.md), [permissions.md](permissions.md). UI schemas trim identity inputs,
not passwords. NIST 15-character single-factor minimum is a pending upgrade from 12.
