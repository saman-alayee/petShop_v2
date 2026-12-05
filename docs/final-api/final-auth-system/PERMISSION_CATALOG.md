# Permission Catalog

Derived from **actual** project functionality (panel routes, forms, tables, and action
buttons in `src/features/dashboard/**` and the storefront). No example permission from
the specification was adopted blindly; every id below maps to a real surface.
**Selected target: 40 identifiers, 39 production capabilities + local-only `demo.reset`.**
Current `src/lib/auth/permissions.ts` has 39 identifiers, omits `orders.cancel`, and does
not grant admin confirm/ship. Source parity and effective-grant tests are pending;
this documentation-only change does not claim executable parity.

Scope notation: **own** = ownership-scoped (`providerId ?? userId` must match the
resource owner; admin bypasses ownership). **any** = no ownership restriction.
Sensitivity: `std` = ordinary management; `fin` = financial; `mod` = moderation/
content-safety; `audit` = audit/oversight. Backend must treat `fin`/`mod` operations as
high-value audit events.

## Provider permissions (19)

| # | Permission | Module | Action → Resource | Description (evidence) | seller | pet_lister | shelter_operator | admin | Sens. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `dashboard.read` | dashboard | read → provider overview | `/dashboard` home KPIs (`provider-home.tsx`) | own | own | own | — | std |
| 2 | `products.read` | products | read → product records | provider/admin product lists & previews | own | — | — | any | std |
| 3 | `products.create` | products | create → product | `/dashboard/products/new`, `/admin/products/new` (`ListingForm`) | own | — | — | any | std |
| 4 | `products.update` | products | update → product | edit forms; variant price/stock sync | own | — | — | any | std |
| 5 | `products.delete` | products | delete → product | confirm-delete in `ManagementList` | own | — | — | any | std |
| 6 | `pets.read` | pets | read → pet listing | provider/admin pet lists & previews | — | own | own | any | std |
| 7 | `pets.create` | pets | create → pet listing | pet forms (sale/adoption kinds) | — | own | own | any | std |
| 8 | `pets.update` | pets | update → pet listing | edit forms; kind switch blocked while editing | — | own | own | any | std |
| 9 | `pets.delete` | pets | delete → pet listing | confirm-delete | — | own | own | any | std |
| 10 | `shelters.read` | shelters | read → shelter | shelter list/profile preview | — | — | own | any | std |
| 11 | `shelters.create` | shelters | create → shelter | shelter form (admin/operator) | — | — | own | any | std |
| 12 | `shelters.update` | shelters | update → shelter | shelter profile edit | — | — | own | any | std |
| 13 | `shelters.delete` | shelters | delete → shelter | confirm-delete | — | — | own | any | std |
| 14 | `orders.read` | orders | read → order | provider order list/detail; admin all orders | own | — | — | any | std |
| 15 | `orders.confirm` | orders | transition → order `pending→confirmed` | provider and admin order detail actions | own | — | — | any | std |
| 16 | `orders.ship` | orders | transition → order `confirmed→shipped` | provider and admin order detail actions | own | — | — | any | std |
| 17 | `analytics.read` | analytics | read → provider analytics | `/dashboard/analytics` (seller vs listing variants) | own | own | own | — | std |
| 18 | `wallet.read` | wallet | read → wallet, ledger, payouts | `/dashboard/wallet`, `/wallet/transactions` | own | — | — | — | fin |
| 19 | `payouts.request` | wallet | create → payout request | integer amount + insufficient-funds validation | own | — | — | — | fin |

## Admin permissions / local capability (21)

| # | Permission | Module | Action → Resource | Description (evidence) | Roles | Sens. |
| --- | --- | --- | --- | --- | --- | --- |
| 20 | `admin.read` | admin | read → platform overview | `/admin` KPIs, charts, activity feed | admin | std |
| 21 | `orders.complete` | orders | transition → order `→completed` | admin order detail | admin | fin |
| 22 | `orders.refund` | orders | transition → order `→refunded` | admin order detail | admin | fin |
| 23 | `sellers.read` | sellers | read → seller comparison/detail | `/admin/sellers`, `/[id]` (wallet link read-only) | admin | std |
| 24 | `finance.read` | finance | read → platform finance, wallets | `/admin/finance` KPIs, seller wallets | admin | fin |
| 25 | `payouts.decide` | finance | update → payout `approved/rejected/paid` | approve/reject/markPaid (`updatePayoutStatus`) | admin | fin |
| 26 | `users.read` | users | read → demo workspace/user list | `/admin/users` (`ProvidersList`, read-only) | admin | std |
| 27 | `reports.read` | reports | read → listing report | `/admin/reports` filters/table | admin | mod |
| 28 | `reports.export` | reports | export → report CSV | client-side CSV export (formula-injection escaped) | admin | mod |
| 29 | `moderation.read` | moderation | read → moderation queue | `/admin/moderation` KPIs/filters/audit | admin | mod |
| 30 | `moderation.assign` | moderation | update → report assignment | assign moderator | admin | mod |
| 31 | `moderation.decide` | moderation | update → content state | decisions `dismissed/no_action/hidden/restricted/removed` + note ≥ 5 chars, two-step removal confirm | admin | mod |
| 32 | `moderation.restore` | moderation | update → content state `restored` | restore removed/hidden content | admin | mod |
| 33 | `blog.read` | blog | read → articles | `/admin/blog` list/filters/preview | admin | std |
| 34 | `blog.create` | blog | create → article | `/admin/blog/new` editor | admin | std |
| 35 | `blog.update` | blog | update → article | save/draft; duplicate-slug guard | admin | std |
| 36 | `blog.publish` | blog | transition → article `published/archived` | publish/unpublish/archive | admin | std |
| 37 | `blog.delete` | blog | delete → article | two-step confirm delete | admin | std |
| 38 | `activity.read` | activity | read → audit trail | `/admin/activity` timeline/filters | admin | audit |
| 39 | `demo.reset` | admin | delete → demo overrides | `clearDemoOverrides` — local-demo-only metadata; never returned by backend EffectivePermissions or used as a production server grant | local preview only (admin surface), not a real role grant | std |
| 40 | `orders.cancel` | orders | transition → order `pending/confirmed→cancelled` | existing admin order detail cancellation (`admin-orders.tsx`, `domain/money.ts`) | admin (any scope) | fin |

## Action rules and count

There are **25 non-read action identifiers** (24 production + 1 local demo), not
25 server-protected operations. Count by id, not buttons or transitions: 9 catalog
create/update/delete + 5 order transitions + 2 payout + 1 report export + 3 moderation
+ 4 blog + 1 local reset = 25. The other 15 identifiers are read capabilities.

Admin order rules: pending→confirmed (`orders.confirm`), confirmed→shipped
(`orders.ship`), shipped→completed (`orders.complete`), pending/confirmed→cancelled
(`orders.cancel`), completed→refunded (`orders.refund`). Sellers only confirm/ship owned
orders. Permission alone cannot bypass lifecycle transitions.

All admin production rules are any-scoped but require explicit effective grants;
no implicit admin access. Local `demo.reset` is never in backend Permission enum or
EffectivePermissions, never a production server gate. Current action controls/demo
writes are not comprehensively permission-enforced; future server/backend checks are required.

## Public actions (no permission required)

Storefront browsing, search/filter/sort, local cart/favorites/adoption lists, and
content report submission (`ReportButton` → demo queue) are public. Report submission
is intentionally anonymous-capable (existing contract); rate limiting and abuse
control are backend responsibilities. These actions are **not** permission-gated and
must not acquire gates that break anonymous browsing.

## Rules

1. Every permission id is a literal in one catalog; components never hardcode role or
   permission strings.
2. `customer` and unknown roles hold **zero** permissions from this catalog.
3. Ownership-scoped checks require the resource owner id; when it is unavailable the
   check fails closed (except admin).
4. The backend owns the authoritative role→permission assignment
   ([endpoints/roles-and-permissions.md](endpoints/roles-and-permissions.md));
   `GET /auth/permissions` (PROPOSED, OQ-AUTH-3) will expose the effective list.
5. Adding a panel capability requires adding its permission here, in the module, in the
   route matrix, and in the tests — in the same change.