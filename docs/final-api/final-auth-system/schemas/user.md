# Schemas — User

## Layer 1 — Domain: User account (backend-owned; concept only)

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | stable user id (`userId` on the wire) |
| `name` | string 1–100 | display name |
| `email` | string, unique | login identifier; verified flag per OQ-AUTH-2 |
| `passwordHash` | string | **backend-only**; Argon2id/bcrypt; never serialized to any client |
| `role` | Role enum | single role; operator-assigned except default `customer` |
| `providerId` | string? | workspace link for provider roles; absent for customer/admin |
| `status` | `active \| suspended \| pending_verification \| deactivated` | domain lifecycle; only `active` accounts can sign in, so wire sessions carry only `active \| suspended` (Confirmed `sessionSchema`) |
| `emailVerified` | boolean | present only if verification adopted (OQ-AUTH-2) |
| `createdAt` / `updatedAt` | ISO datetime | backend audit fields |

`pending_verification`/`deactivated` are domain states proposed for OQ-AUTH-2; they
never appear in `sessionSchema` (an unverified/deactivated account gets 403 at sign-in,
not a session).

## Layer 2 — Wire: `CurrentUser` (PROPOSED — `GET /auth/me`)

```ts
currentUserSchema = z.strictObject({
  userId: id,
  name: text(1, 100),
  email: z.email(),
  role: roleSchema,
  providerId: id.optional(),          // omitted for customer/admin
  status: z.enum(["active", "suspended"]),
  expiresAt: z.iso.datetime(),        // session expiry, not account lifetime
  emailVerified: z.boolean().optional(), // only when verification is adopted
});
```

## Layer 2 — Public profile

No public-profile endpoint exists or is required by the current project (no user
profile pages). **Not specified** — do not invent one. If added later it must exclude
email, status, role, and provider linkage unless the product explicitly decides
otherwise.

## Layer 3/4 — what the client may see

The client session carries only: `id`, `name?`, `email?`, `role`, `providerId?`,
`status`, bounded `expiresAt`, and validated effective `permissions`
([nextauth-session.md](nextauth-session.md), selected target). No demo identity or flag.
No password material, verification secrets or backend internals in the public session;
backend tokens are confined to the server handoff/encrypted JWT, not public Session.