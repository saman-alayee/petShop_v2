# Workflow — Authorization (selected target)

Implementation pending; example: seller opens /fa/dashboard/orders/o_42 directly.

1. **Node Proxy**, not Edge-only middleware, preserves next-intl and segment-aware
   route classification. Coarse cookie checks redirect anonymous panels directly to
   localized sign-in with safe callbackUrl; overwrite inbound path hints. Public
   traffic works without auth configuration. Cookie decoding never proves backend
   validity and Proxy never refreshes.
2. Layout independently reads getSession → getServerSession. Every real-session JWT
   read verifies Bearer GET auth/session plus GET auth/permissions as specified in
   [session-renewal-flow.md](session-renewal-flow.md). Binding is immutable; missing
   or invalid grants and failed reads deny. Wrong-role visitors receive access-denied,
   not a sign-in loop.
3. Page checks allowed route role AND explicit orders.read grant before protected
   data fetch. Own-scoped access requires trusted providerId matching resource owner;
   missing binding denies, with no userId/demo-workspace fallback. Foreign/unknown
   resources must not leak details. RouteGuard around pre-fetched JSX is insufficient.
4. UI controls require trusted role ceiling AND effective action grant. Sellers can
   confirm pending owned orders and ship confirmed owned orders only.
5. Admin family requires admin plus explicit grants: pending→confirmed (orders.confirm),
   confirmed→shipped (orders.ship), shipped→completed (orders.complete),
   pending/confirmed→cancelled (orders.cancel), completed→refunded (orders.refund).
   Admin bypasses ownership only, never grant or lifecycle checks.
6. Future server actions/handlers revalidate session, grant, owner and lifecycle before
   backend calls; backend independently authorizes and audits every protected operation.
   Current browser-local demo writes are **not server-protected** by this design.

Missing effective permissions deny; empty lists grant nothing; unknown/role-ineligible
entries invalidate. Removed grants apply on the next read, not after 24 hours or a
refresh. No live UI push-sync promise. Local workspace selection never changes identity.
Use the [route matrix](../ROUTE_ACCESS_MATRIX.md) and
[permission catalog](../PERMISSION_CATALOG.md) for scope; customer has no panel grants.
Storefront/local shopping/report flows remain public. Hidden controls are never the
backend authorization boundary. No implementation or runtime verification is claimed.
