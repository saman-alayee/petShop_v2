# Authorization — RBAC, Effective Grants & Ownership

Selected target, not verified production enforcement. Existing policy/RouteGuard remain;
current helpers still derive grants from role alone. See
[audit/COVERAGE_MATRIX.md](audit/COVERAGE_MATRIX.md).

## Model and central evaluation

Five existing roles, explicit grants and ownership; no invented ABAC. Target catalog:
40 identifiers (39 production + local-only demo.reset). Role matrix is a ceiling:
allowed role AND backend grant required. Unknown roles/permissions deny. Admin only
bypasses ownership where any-scoped, never grant checks.

Retain authorize, hasPermission, hasAnyPermission, hasAllPermissions and canAccessRoute:
1. Freshly validated active unexpired session; no unavailable/anonymous/malformed.
2. Known role allowed by route family and permission rule.
3. Explicit effective array contains grant; missing denies, empty grants nothing.
4. Own-scoped ownerId matches trusted providerId; missing binding denies. Legacy userId
   fallback must not replace providerId for real provider authorization.
5. Valid business transition independently of permission (e.g. pending→confirmed).

Optional wire AuthSession.permissions is compatibility, not optional internal grants:
GET auth/permissions is required. Route scope is not object ownership. Authorize
protected data before fetching it, not just wrapping pre-fetched JSX children.

## Enforcement layers

| Layer | Target | Current evidence / limitation |
| --- | --- | --- |
| Node Proxy | Segment-aware cookie filter, next-intl, safe localized callbackUrl; wrong roles reach denial | withAuth is not backend verification |
| Layouts | Fresh session + panel role | existing guards |
| Pages | Fresh session + route grant before protected data | 27 RouteGuard files / 44 expanded patterns |
| Navigation/action UI | Trusted role AND grant, no loading flash | sidebar uses demo workspace; actions not comprehensively grant-gated |
| Future server action/handler | Session, action grant, owner, lifecycle | no production data mutations |
| Future backend | Independently enforce token/role/grant/owner/status | no live backend; not verified |

Planned registration action validates input but grants no authenticated privilege.
NextAuth handlers own protocol, not CRUD. Browser-local demo mutations are NOT
server-protected. Hidden controls never replace backend authorization enforcement.

## Routes and ownership

[ROUTE_ACCESS_MATRIX.md](ROUTE_ACCESS_MATRIX.md) inventories routes. Admin family
requires admin; provider family requires seller/pet_lister/shelter_operator even when
admin has any-scoped grants. Pages add permissions; unknown sections 404. Storefront,
local lists and local reports remain public.

| Resource | Provider owner | Admin capability |
| --- | --- | --- |
| Products | seller providerId | explicit product grants, any scope |
| Pets | pet_lister / shelter_operator providerId | explicit pet grants, any scope |
| Shelters | shelter_operator providerId | explicit shelter grants, any scope |
| Orders | seller providerId | read/confirm/ship/complete/cancel/refund as cataloged |
| Wallet / payouts | seller providerId | finance read / payout decisions, not provider routes |

Owners come from trusted backend data, never query parameters/demo selector. Foreign
resources must not leak detail; buyer-order access remains out of scope.

## Freshness and counts

Every real-session JWT read GETs auth/session (same user/provider/role, active/unexpired)
and auth/permissions (matching role/catalog). Identity/role/provider changes require
reauth. Permission removals replace grants immediately for the read; unknown or
role-ineligible grants/network errors invalidate, no cached/default fallback. No refresh
or 24-hour stale-grant allowance. Open UI is not push-synchronized; backend checks operations.

[PERMISSION_CATALOG.md](PERMISSION_CATALOG.md) defines 25 non-read action identifiers:
24 production + local demo.reset. This counts identifiers, not buttons, role assignments,
lifecycle edges or proven server checks. Admin confirm/ship and admin-only cancel are
included. UI enforcement and future server tests remain implementation work.
