# Endpoints — Current User and Effective Permissions

**PROPOSED — backend unavailable; selected mandatory permissions checks are not implemented.**
Machine-readable: [OpenAPI](../openapi.yaml), `GET /auth/me` and `GET /auth/permissions`.

## `GET /auth/me` — deferred profile integration

Bearer-authenticated profile; no body. **200:** `CurrentUser`. **401/403/500:** [standard errors](../ERROR_CONTRACTS.md).

```json
{
  "userId": "u_123",
  "name": "Sara Ahmadi",
  "email": "sara@example.com",
  "role": "seller",
  "providerId": "p_9",
  "status": "active",
  "expiresAt": "2026-11-18T12:00:00Z",
  "emailVerified": true
}
```

`providerId` is optional, not nullable; omit for customer/admin in the selected target. `emailVerified` is optional pending OQ-AUTH-2. This profile response does not establish authentication or replace session/permission validation. The example is illustrative at `2026-11-17T12:00:00Z`, not a live account.

## `GET /auth/permissions` — mandatory selected integration

Server-only call to relative path `auth/permissions` with the access bearer. No body. **200:** `EffectivePermissions`. **401/403/500:** standard errors.

```json
{
  "role": "seller",
  "permissions": ["dashboard.read", "products.read", "orders.confirm"],
  "updatedAt": "2026-11-17T10:00:00Z"
}
```

At login and on each real-session NextAuth JWT read, after [session validation](sessions.md):

1. Validate the strict response and require its role to match the immutable sign-in role.
2. Require explicit permission strings from the 39 production identifiers in [the catalog](../PERMISSION_CATALOG.md); `demo.reset` is local-only, never a backend grant.
3. Reject the **whole response** for unknown or role-ineligible grants; do not silently drop unknown identifiers. Role membership is only a ceiling, not an automatic grant.
4. Replace the previous effective set. A removed permission is denied on that read; an empty set grants nothing. `updatedAt` is metadata, not permission to skip validation.
5. Fail closed on missing grants, response/network errors or identity changes. Never fall back to role-derived/cached permissions.

Public session output may contain validated effective permission strings, but never tokens or unchecked backend fields. The sidebar must use this trusted session, not the selected local demo workspace.

Current source derives policy from role and does not fetch these endpoints. Source schemas currently allow arbitrary nonempty permission strings; catalog/role validation is a pending implementation change. Backend assignment, read consistency and per-operation enforcement remain OQ-AUTH-3.
