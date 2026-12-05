# Endpoint Module — Auth (pointer)

Authentication is **implemented** (NextAuth) and specified in
[final-auth-system/](../final-auth-system/README.md), which is **out of scope** for this business-API
specification by audit mandate. No authentication endpoints are specified or duplicated here.

- Business operations state "authenticated user required" where evident; the session shape they may
  rely on is the wire `sessionSchema` (`src/lib/api/schemas.ts:12`) — registry in
  [TYPE_INDEX.md](../TYPE_INDEX.md).
- Business role/ownership policy and panel gates as UI: [AUTHORIZATION.md](../AUTHORIZATION.md).
- The former proposed credential-endpoint table and OQ-AUTH-1 were retired on 2026-11-26 when the
  finalized auth specification landed in `final-auth-system/`; that set owns any remaining auth-side
  open decisions.
