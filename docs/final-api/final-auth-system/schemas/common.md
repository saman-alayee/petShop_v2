# Schemas — Common Conventions

Four strictly separated type layers (no duplicated entities, no layer leakage):

```
Layer 1  Domain entities        backend-owned concepts (user account, session, token family)
Layer 2  Backend wire types     zod schemas in src/lib/api/schemas.ts (DTOs crossing HTTP)
Layer 3  NextAuth types         module augmentation: User / JWT / Session (src/types/next-auth.d.ts)
Layer 4  UI view models         SessionState (policy.ts), form values, error keys, account menu model
```

Rules:
- **Layer 2 → Layer 3** happens only in `authorize()`/jwt callback after zod validation.
- **Layer 3 → Layer 4** happens only in the session callback (allowlist) and
  `getSession()` mapping. Tokens never cross into Layer 4.
- **Layer 1 never appears in frontend code** except as documented concepts; password
  hashes, verification secrets, and token families are backend-only.

## Conventions (Confirmed from `src/lib/api/schemas.ts`)

| Concern | Convention |
| --- | --- |
| Object shape | `z.strictObject` — unknown keys rejected |
| Dates | ISO 8601 strings; `z.iso.date()` / `z.iso.datetime()` (zod v4 idioms) |
| Ids | existing `id` helper: string 1–120, no trimming; auth identity binding uses exact backend identifiers, never catalog URL lowercasing |
| Text | existing `text(min, max)` bounds only; auth UI trims identifier/name/email explicitly, password verbatim |
| Optional vs nullable | **optional = omitted** (`?` / `.optional()`); the wire contract does not use `null` for absent identity fields (`providerId` is omitted, not null). Precise per-field rules in each schema doc |
| Money | integer Toman (`money`) — not used by auth schemas |
| Validation location | every boundary: route params, query, form values, backend responses. Client validation is never a substitute for server validation |
| Typing | strict TS; no `any`, no unsafe assertions, no `@ts-ignore` |

## Naming

- Wire DTO names match `contractSchemas` keys (`CredentialInput`, `RegistrationInput`,
  `RecoveryInput`, `TokenInput`, `ResetInput`, `Acknowledgement`).
- New PROPOSED schemas: `SignInResponse`, `RefreshInput`, `TokenEnvelope`,
  `CurrentUser`, `EffectivePermissions` — added to `contractSchemas` in the same change
  that wires them, with tests.
- NextAuth augmentation lives in one file; UI models live with their feature
  (`features/auth`, `lib/auth`).