# Route Access Matrix

Source inventory: 50 page files = 21 storefront + 1 account + 1 catch-all + 27 panel
files (17 admin, 10 provider). The 27 existing RouteGuard-wrapped panel files expand
allowed [section] values into **44 protected route patterns: 26 admin + 18 provider**.
Counts exclude locale multiplication and concrete [id]/[slug] values. Grouped rows below
represent multiple patterns; invalid routes are not counted. Account [flow] expands to
9 valid flows. All page routes have /{locale}; prefix omitted below.

**Target behavior**, not a claim of runtime/backend verification. Existing route-policy
and wrappers provide the foundation; fresh effective grants, action gates, trusted sidebar
and safe localized Proxy redirects remain implementation work. Real resource ownership
must be checked before backend data access; current demo records are local, not server-protected.

Behavior codes:
- **SI** = redirect to `/{locale}/account/sign-in?callbackUrl=<original path>`
  (sanitized by `safeContinuation()`; NextAuth origin-validates `callbackUrl`).
- **AD** = `AuthStatus` access-denied page (`role="status"`), no protected content,
  `robots: noindex, nofollow` inherited from the panel layouts.
- **404** = `notFound()` → localized not-found.

## 1. Storefront — public (21 route patterns)

| Route | Type | Required permission | Allowed roles | Unauthenticated | Unauthorized |
| --- | --- | --- | --- | --- | --- |
| `/` | public | — | everyone | full access | n/a |
| `/Products` | public | — | everyone | full access | n/a |
| `/Products/ProductsList` | public | — | everyone | full access | n/a |
| `/Products/ProductsList/[slug]` | public | — | everyone | full access; unknown slug → 404 (`dynamicParams=false`) | n/a |
| `/Products/[id]` | public | — | everyone | full access; unknown id → 404 | n/a |
| `/Pets` | public | — | everyone | full access | n/a |
| `/Pets/PetsList` | public | — | everyone | full access | n/a |
| `/Pets/PetsList/[slug]` | public | — | everyone | full access; unknown slug → 404 | n/a |
| `/Pets/[id]` | public | — | everyone | full access; unknown id → 404 | n/a |
| `/Shelters` | public | — | everyone | full access | n/a |
| `/Shelters/SheltersList` | public | — | everyone | full access | n/a |
| `/Shelters/SheltersList/[slug]` | public | — | everyone | full access; unknown slug → 404 | n/a |
| `/Shelters/ShelterPetsList` | public | — | everyone | full access | n/a |
| `/Shelters/ShelterPetsList/[slug]` | public | — | everyone | full access; unknown slug → 404 | n/a |
| `/Shelters/[id]` | public | — | everyone | full access; unknown id → 404 | n/a |
| `/Shelters/PetDetail/[id]` | public | — | everyone | full access; unknown id → 404 | n/a |
| `/Blog` | public | — | everyone | full access | n/a |
| `/Blog/[id]` | public | — | everyone | full access; unknown id → 404 | n/a |
| `/Cart` | public (local data) | — | everyone | full access (browser-local list) | n/a |
| `/Favorites` | public (local data) | — | everyone | full access | n/a |
| `/Adoption` | public (local data) | — | everyone | full access | n/a |

## 2. Account flows — public (9 flows, one dynamic route)

| Route | Type | Required permission | Allowed roles | Unauthenticated | Authenticated |
| --- | --- | --- | --- | --- | --- |
| `/account/sign-in` | public | — | everyone | credential form (demo entry when demo mode) | active allowed session → `SignedInCard` |
| `/account/register` | public | — | everyone | registration form | active allowed session → `SignedInCard` |
| `/account/forgot-password` | public | — | everyone | informational card (backend pending) | same |
| `/account/reset-password` | public | — | everyone | informational card | same |
| `/account/verify` | public | — | everyone | informational card | same |
| `/account/sign-out` | public | — | everyone | informational card | real `signOut` action |
| `/account/access-denied` | public | — | everyone | `AuthStatus` card (also NextAuth `pages.error`) | same |
| `/account/session-expired` | public | — | everyone | `AuthStatus` card | same |
| `/account/suspended` | public | — | everyone | `AuthStatus` card | same |
| `/account/[other]` | invalid | — | — | 404 (`authFlows` allowlist) | 404 |

## 3. Admin panel — role `admin` (17 page files / 26 expanded patterns)

All rows: unauthenticated → **SI**; authenticated non-admin → **AD**; layout gate
`authorize(session, ["admin"])` + page-level permission check.

| Route | Type | Required permission | Allowed roles | Unauth. | Unauthz. |
| --- | --- | --- | --- | --- | --- |
| `/admin` | permission | `admin.read` | admin | SI | AD |
| `/admin/orders` | permission | `orders.read` (any) | admin | SI | AD |
| `/admin/orders/[id]` | permission + ownership-exempt | `orders.read`; actions `orders.confirm`, `orders.ship`, `orders.complete`, `orders.cancel`, `orders.refund` | admin | SI | AD; unknown id → 404 |
| `/admin/sellers` | permission | `sellers.read` | admin | SI | AD |
| `/admin/sellers/[id]` | permission | `sellers.read` | admin | SI | AD; unknown id → 404 |
| `/admin/finance` | permission | `finance.read`; action `payouts.decide` | admin | SI | AD |
| `/admin/products` | permission | `products.read` (any) | admin | SI | AD |
| `/admin/products/new` | permission | `products.create` | admin | SI | AD |
| `/admin/products/[id]` | permission | `products.read` | admin | SI | AD; unknown id → 404 |
| `/admin/products/[id]/edit` | permission | `products.update` | admin | SI | AD; unknown id → 404 |
| `/admin/pets` (+ `/new`, `/[id]`, `/[id]/edit`) | permission | `pets.read` / `pets.create` / `pets.read` / `pets.update` (any) | admin | SI | AD |
| `/admin/shelters` (+ `/new`, `/[id]`, `/[id]/edit`) | permission | `shelters.read` / `shelters.create` / `shelters.read` / `shelters.update` (any) | admin | SI | AD |
| `/admin/users` | permission | `users.read` | admin | SI | AD |
| `/admin/reports` | permission | `reports.read`; action `reports.export` | admin | SI | AD |
| `/admin/moderation` | permission | `moderation.read`; actions `moderation.assign/decide/restore` | admin | SI | AD |
| `/admin/blog` | permission | `blog.read` | admin | SI | AD |
| `/admin/blog/new` | permission | `blog.create` | admin | SI | AD |
| `/admin/blog/[id]` | permission | `blog.update`; actions `blog.publish`, `blog.delete` | admin | SI | AD; unknown id → 404 |
| `/admin/blog/[id]/preview` | permission | `blog.read` | admin | SI | AD; unknown id → 404 |
| `/admin/activity` | permission | `activity.read` | admin | SI | AD |
| `/admin/[unknown-section]` | invalid | — | — | SI then 404 | AD/404 (`[section]` allowlist) |

## 4. Provider panel — roles `seller | pet_lister | shelter_operator` (10 page files / 18 expanded patterns)

Layout gate `authorize(session, ["seller","pet_lister","shelter_operator"])`; page-level
permission + workspace checks. Unauthenticated → **SI**; `customer`/other → **AD**.

| Route | Type | Required permission | Allowed roles | Unauth. | Unauthz. |
| --- | --- | --- | --- | --- | --- |
| `/dashboard` | permission | `dashboard.read` | seller, pet_lister, shelter_operator | SI | AD |
| `/dashboard/products` | permission + ownership | `products.read` (own) | seller | SI | AD (pet_lister/shelter_operator included) |
| `/dashboard/products/new` | permission + ownership | `products.create` | seller | SI | AD |
| `/dashboard/products/[id]` | permission + ownership | `products.read` (own) | seller | SI | AD; foreign/unknown id → 404 |
| `/dashboard/products/[id]/edit` | permission + ownership | `products.update` (own) | seller | SI | AD; foreign/unknown id → 404 |
| `/dashboard/pets` (+ `/new`, `/[id]`, `/[id]/edit`) | permission + ownership | `pets.read` / `pets.create` / `pets.read` / `pets.update` (own) | pet_lister, shelter_operator | SI | AD (seller included); foreign/unknown id → 404 |
| `/dashboard/shelters` (+ `/new`, `/[id]`, `/[id]/edit`) | permission + ownership | `shelters.read` / `shelters.create` / `shelters.read` / `shelters.update` (own) | shelter_operator | SI | AD (seller/pet_lister included); foreign/unknown id → 404 |
| `/dashboard/orders` | permission + ownership | `orders.read` (own) | **seller only** | SI | AD |
| `/dashboard/orders/[id]` | permission + ownership | `orders.read`; actions `orders.confirm`, `orders.ship` (own) | **seller only** | SI | AD; foreign/unknown id → 404 |
| `/dashboard/analytics` | permission + ownership | `analytics.read` (own) | seller, pet_lister, shelter_operator | SI | AD |
| `/dashboard/wallet` | permission + ownership | `wallet.read` (own); action `payouts.request` | **seller only** | SI | AD |
| `/dashboard/wallet/transactions` | permission + ownership | `wallet.read` (own) | **seller only** | SI | AD |
| `/dashboard/[unknown-section]` | invalid | — | — | SI then 404 | AD/404 (`[section]` allowlist) |

Delete actions on provider lists require the corresponding `*.delete` permission
(ownership-scoped); admin lists use the any-scope variant.

## 5. Framework & metadata routes

| Route | Type | Notes |
| --- | --- | --- |
| `/api/auth/[...nextauth]` | NextAuth protocol | excluded from proxy matcher; framework CSRF/session checks; `signin`/`callback`/`signout` POSTs require CSRF token; `session` GET returns the minimal client session or `{}` |
| `/robots.txt`, `/sitemap.xml` | public metadata | existing behavior unchanged |
| `/{locale}/[...rest]` | catch-all | 404 in metadata and page |
| error boundary / not-found | public | localized, no protected content |

## 6. Invariants

1. No route is unclassified; adding a route requires a row here + in `route-policy.ts`.
2. Nested/dynamic routes inherit their parent gate **and** add their own permission row.
3. Unauthenticated never sees protected content on any path (proxy redirect or layout
   fail-closed); authenticated-unauthorized never sees protected content (AD page).
4. No external redirect injection: every destination passes `safeContinuation()` and
   NextAuth origin validation.
5. Panel pages are `noindex, nofollow`; account pages `noindex`.