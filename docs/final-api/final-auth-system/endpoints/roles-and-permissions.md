# Endpoint Module — Backend Role and Permission Authority

**PROPOSED requirements; not a claim of current enforcement.**
The only specified endpoint here is [GET /auth/permissions](current-user.md), also in [OpenAPI](../openapi.yaml). No role-management endpoints are invented.

## Assignment and effective grants

- Exactly [five roles](../ROLE_CATALOG.md), one immutable role per authenticated session.
- The [40-identifier catalog](../PERMISSION_CATALOG.md) comprises **39 production permissions plus local-demo-only `demo.reset`**.
- The role matrix defines maximum eligibility. The backend may grant a subset; role membership alone never grants an action in the selected target.
- Registration defaults to customer; callers cannot submit role, status or permissions.
- Role/provider/identity changes invalidate existing sessions and require reauthentication. Suspension, deletion and security-sensitive changes require backend revocation policy; ownership and operational details remain OQ-AUTH-1/3.
- Every real-session JWT read must obtain explicit effective grants, verify the same role, reject unknown/role-ineligible identifiers and immediately apply removals. No cached/default fallback on failure.

## Enforcement on each future protected operation

The backend must authenticate the bearer, require an active unexpired session, validate the effective permission against its own authoritative store, check resource ownership and enforce business state transitions. A frontend cookie or hidden button is not proof of authorization.

| Resource | Ownership for provider operations | Administrative access |
| --- | --- | --- |
| products | seller providerId | explicit applicable admin permission |
| pet listings | pet_lister or shelter_operator providerId | explicit applicable admin permission |
| shelters | shelter_operator providerId | explicit applicable admin permission |
| orders | seller providerId | explicit order action permission |
| wallet/payouts | seller providerId | finance read/decide permissions only |

Provider identity must exist in the validated binding. Never substitute a browser workspace, URL owner or missing provider's user ID. Compare with the actual resource owner from trusted data. Return 404 for inaccessible foreign resources where existence must not leak. Admin's ownership exemption applies only to explicitly eligible/granted actions, not arbitrary access.

Order transitions require both permission and valid state: admin may confirm, ship, complete, refund or cancel; seller may only confirm/ship owned orders. Cancel is admin-only and only from pending/confirmed. See the catalog for the exact transition table.

## Current implementation boundary

The existing policy checks role eligibility and some owner arguments but not backend effective grants. Dashboard navigation uses demo workspace kind. Current mutations are local demo operations, not production APIs and not server-protected. Later implementation must align trusted-session UI checks, independent server guards/actions/handlers and backend enforcement. Sensitive backend operations require audit logging without credentials/tokens; role assignment and suspension administration remain backend responsibilities, not a new frontend contract.
