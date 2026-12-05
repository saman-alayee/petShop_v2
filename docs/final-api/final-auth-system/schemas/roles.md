# Schemas — Roles

## Confirmed — `roleSchema` (`src/lib/api/schemas.ts`)

```ts
roleSchema = z.enum(["customer", "seller", "pet_lister", "shelter_operator", "admin"]);
type Role = z.infer<typeof roleSchema>;
```

Exactly five roles; **no roles invented**. Full semantics, assignment rules, and
per-role capabilities: [../ROLE_CATALOG.md](../ROLE_CATALOG.md).

## Layer usage

| Layer | Representation |
| --- | --- |
| Domain | single role per user account; operator-assigned except registration default `customer` |
| Wire | `sessionSchema.role`, `CurrentUser.role`, `EffectivePermissions.role` |
| NextAuth | `User.role` (required), `JWT.role` (optional until sign-in), `Session.user.role` (required) |
| UI | `SessionState` → `authorize()` allowlists; catalog lookups; never raw strings in components |

## Rules

1. Unknown role strings fail `sessionSchema.safeParse` → `authorize()` denies
   (fail closed). There is no default-role fallback for unknown values.
2. One role per session (not an array). Multi-role is a backend contract change.
3. `admin` bypasses ownership checks only — never the permission allowlist.
4. Target removes demo-provider/PANEL_DEMO_ROLE authentication. Local data preview is
   not a session. On every real JWT read, a changed role/user/provider invalidates
   the immutable binding and requires reauth; effective grants cannot be inferred from role.
5. Role literals appear only in: `roleSchema`, the permission catalog, route-policy,
   and tests. Components import derived helpers, never string literals.