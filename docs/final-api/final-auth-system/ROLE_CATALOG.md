# Role Catalog

Source of truth: `roleSchema` in `src/lib/api/schemas.ts` (Confirmed). **No roles are
invented.** Exactly five roles exist; the wire enum and this catalog must stay equal.

| Role | Wire value | Assigned by | Panel access | Purpose (evidence) |
| --- | --- | --- | --- | --- |
| Customer | `customer` | self-registration (default) | none | Storefront browsing, local shopping lists, content reporting, own account self-service. Denied both panels (`authorize` allowlists exclude it). |
| Seller | `seller` | backend/operator | `/dashboard` (products, orders, analytics, wallet) | Sells products; order lifecycle `pending→confirmed→shipped`; payout requests. Evidence: `dashboard-shell.tsx` seller filter, `provider/order-list.tsx`, `provider-wallet.tsx`. |
| Pet lister | `pet_lister` | backend/operator | `/dashboard` (pets, analytics) | Lists pets for sale/adoption. Evidence: shell `pet_lister` filter, `ListingHome`. |
| Shelter operator | `shelter_operator` | backend/operator | `/dashboard` (pets, shelters, analytics) | Runs a shelter and its animals. Evidence: shell default filter, shelter forms. |
| Admin | `admin` | backend/operator | `/admin` (17 page files / 26 patterns); `/dashboard` denied | Platform operations: orders, sellers, finance/payouts, catalog management, users, reports, moderation, blog, activity. Evidence: `admin/*` components. |

## Role rules

1. **Deny by default:** a role not present in a gate's allowlist gets nothing. Unknown
   role strings fail `sessionSchema` parsing → `authorize()` returns a non-allowed
   decision (fail closed).
2. **No implicit inheritance:** admin is not a superset granted by code inheritance;
   every admin permission is explicitly listed in
   [PERMISSION_CATALOG.md](PERMISSION_CATALOG.md). Admin bypasses **ownership** only
   (existing `policy.ts` semantics), never the role/permission allowlist itself.
3. **Registration never grants provider/admin roles.** `RegistrationInput` has no role
   field; role assignment is a backend/operator operation
   ([endpoints/roles-and-permissions.md](endpoints/roles-and-permissions.md)).
4. **One role per session** (`sessionSchema.role` is a single enum value, not an array).
   Multi-role accounts are a backend contract change, not a frontend assumption.
5. **Selected target:** no demo provider, fake identity or PANEL_DEMO_ROLE session.
   Local preview data is not authentication. Existing demo-auth code remains a gap.
6. **Provider workspace kind ≠ role:** the demo shell's workspace selector
   (`seller`/`pet_lister`/`shelter_operator` kinds) is preview UX. In production the
   session role + `providerId` determine scope; hiding a sidebar link is not access
   control (`domain/ownership.ts` states this explicitly).

## Per-role capability summary

Target route table: [ROUTE_ACCESS_MATRIX.md](ROUTE_ACCESS_MATRIX.md).
Post-implementation description/ROLE_ROUTE_PERMISSION_MATRIX.md is deferred and does
not exist yet. Capabilities below require explicit effective grants within role ceilings;
they are not automatic role-derived grants.

- **customer** — read: all public storefront content; create: reports, local shopping
  list entries; update/delete: own local lists only; admin privileges: none; prohibited:
  every `/admin/*` and `/dashboard/*` route and every panel action.
- **seller** — read/create/update/delete: own products; read: own orders, wallet,
  analytics; update: own order status (confirm/ship only); create: payout requests;
  prohibited: pets/shelters management, admin surfaces, completing/refunding orders,
  deciding payouts, any other provider's resources.
- **pet_lister** — read/create/update/delete: own pet listings; read: own listing
  analytics; prohibited: products, shelters, orders, wallet, admin surfaces, other
  providers' resources.
- **shelter_operator** — read/create/update/delete: own pet listings and shelter
  profile; read: own analytics; prohibited: products, orders, wallet, admin surfaces,
  other providers' resources.
- **admin** — with explicit grants, read admin surfaces and all-provider data there;
  create/update/delete catalog/blog; confirm/ship/complete/cancel/refund orders only
  along valid lifecycle transitions; decide payouts and moderation; read/export reports;
  read users/activity. Prohibited: provider-family routes, provider payout requests,
  uncataloged/missing-grant actions, invalid transitions, self-service role assignment.
  Any-scope ownership exemption is not a permission bypass. Audit all future backend writes.