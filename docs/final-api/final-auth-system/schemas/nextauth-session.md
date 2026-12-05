# NextAuth User / JWT / Public Session — Target Types

Existing augmentation: src/types/next-auth.d.ts. Update types/callbacks together;
this target is not a claim that exposure tests passed.

| Layer | Fields / rules |
| --- | --- |
| User (server provider handoff) | id, role, providerId where required, active status, bound expiresAt, effective grants, complete token envelope; optional validated name/email |
| JWT (encrypted HttpOnly cookie) | immutable sub/userId, role/providerId, fixed deadline, effective grants, tokens and expiries; framework iat/exp/jti do not define the absolute application deadline |
| Successful public Session | user: id, optional validated name/email, role, providerId if applicable, active status, bounded expiresAt, permissions: effective production strings; bounded expires on writable framework responses |
| Failed session | no authenticated user/usable grants; adapter denies; no raw backend error or tokens |

No demo flag/user. Token material is required for valid real sessions; optional JWT type
fields represent invalid/legacy cookies, not a fallback. Never spread unknown fields
into public Session. No accessToken, refreshToken, token expiry fields, password/hash,
verification secret or internals. Base name/email types allow null; normalize absence
to omission, never fabricate. RSC getServerSession removes expires; use user.expiresAt.

Every real-session JWT read validates auth/session then auth/permissions with Bearer.
Same user/role/provider required; grant removals replace immediately for the read.
Client updates cannot write claims. Refresh is disabled, not a source of claims.
Invalidation must not rely on RSC writing cookies; deny each read independently.

SessionState is internal policy input; form values/errors remain UI models. Sidebar and
account presentation derive from trusted session, not demo workspace or another store.
