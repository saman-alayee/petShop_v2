# Role, route and permission summary

The five roles are existing domain roles, not roles supplied by a browser form.

| Role | Panel family | Read surface (also requires explicit grants) | Ownership |
| --- | --- | --- | --- |
| customer | None | Public storefront and account flows | No panel permission |
| seller | `/dashboard` | Products, orders, analytics, wallet | Trusted provider identity |
| pet_lister | `/dashboard` | Pets, analytics | Trusted provider identity |
| shelter_operator | `/dashboard` | Pets, shelters, analytics | Trusted provider identity |
| admin | `/admin` | Administrative management, finance, reporting, moderation, editorial, activity | Any scope only for eligible explicit grants |

A role is a ceiling, not a grant. Every panel route requires its family root grant (`admin.read` or `dashboard.read`) AND its route grant. Creating/editing listings and articles uses create/update grants rather than only read grants. Unknown routes and unknown permissions deny.

The inventory contains **27 physical guarded page files**, expanding to **44 route patterns** before multiplying by `fa` and `en`: 26 admin and 18 provider patterns. The canonical detailed list is [../ROUTE_ACCESS_MATRIX.md](../ROUTE_ACCESS_MATRIX.md).

There are **40 catalog identifiers**: 39 production permissions plus local-only `demo.reset`. Of these, 25 are non-read action identifiers: 24 production action rules and one local-demo identifier. These are catalog counts, not claims that 24 real backend mutations exist or were tested.

`orders.confirm` and `orders.ship` permit eligible sellers and admins; `orders.cancel`, complete and refund are admin-only. `demo.reset` is never accepted as an authoritative backend grant.

For an own-scoped resource operation, the owner must be loaded from the backend and compared to the trusted session provider. The current demo workspace selector is not such a lookup and cannot establish resource ownership.

See [../PERMISSION_CATALOG.md](../PERMISSION_CATALOG.md), [../AUTHORIZATION.md](../AUTHORIZATION.md) and [ACCESS_CONTROL_EXAMPLES.md](ACCESS_CONTROL_EXAMPLES.md).
