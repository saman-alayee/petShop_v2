# Authentication — pointer

Implemented authentication is specified in [final-auth-system/](final-auth-system/README.md) and is
**out of scope** for this business-API specification by audit mandate. Authentication documentation is
not duplicated here.

- Authentication is **implemented** (NextAuth: route handler
  `src/app/api/auth/[...nextauth]/route.ts`, server action `src/lib/auth/actions.ts`, proxy gating in
  `src/proxy.ts`). Its contracts, session model, and open decisions live in `final-auth-system/` only.
- The former content of this file (session model, demo adapter, proposed credential flows, OQ-AUTH-1)
  was retired on 2026-11-26 when the finalized auth specification landed in `final-auth-system/`.
- **Business-API surface:** business operations state "authenticated user required" where evident and
  may rely only on the wire `sessionSchema` (`src/lib/api/schemas.ts:12`) as the session shape —
  registry in [TYPE_INDEX.md](TYPE_INDEX.md).
- **Business role/ownership policy** (roles, the `authorize()` decision order, panel gates as UI,
  ownership rules): [AUTHORIZATION.md](AUTHORIZATION.md).
