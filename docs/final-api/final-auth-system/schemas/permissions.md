# Permission Schemas — Selected Target

[Catalog](../PERMISSION_CATALOG.md): target 40 identifiers, 39 production + local-only
demo.reset. Current source has 39 including demo.reset; orders.cancel and admin
confirm/ship grants still need implementation.

OpenAPI Permission enum contains only the 39 production ids. EffectivePermissions is
strict: required role, permissions (unique enum array, max 39), updatedAt (UTC ISO time).
Unknown strings, demo.reset or malformed fields reject the whole response. Role must
match immutable session; every grant must fit that role's ceiling. Empty array is valid
and grants nothing. Current source accepts arbitrary strings: restriction is pending.

GET auth/permissions required at login and every real-session JWT read. Replace grants,
never merge defaults. AuthSession.permissions OPTIONAL on wire for compatibility;
internal missing explicit effective grants mean deny.

Retain typed hasPermission/hasAnyPermission/hasAllPermissions/canAccessRoute. Require
active unexpired session AND allowed role AND grant AND owner for own scope. Missing
provider/owner denies. Ownership comes from trusted resource data, not arbitrary grant
strings. Admin bypasses ownership only for explicit any-scope rules. demo.reset is
local preview metadata, never a production server permission.
