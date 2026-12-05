# Workflow — Session Reads and Expiry (no automatic renewal)

Selected target; source migration/tests pending. Automatic refresh is **DISABLED**.
POST /auth/token/refresh remains a proposal only, never invoked by jwt callbacks,
RSC getServerSession, Proxy, browser timers or session reads.

1. At login require a complete envelope and bind immutable userId/providerId/role and
   min(backend expiresAt, accessTokenExpiresAt, loginTime + 24h) as fixed deadline.
2. On every real-session JWT read reject legacy/demo/incomplete cookies and elapsed
   deadlines. A session-only cookie is not an offline fallback.
3. Bearer GET auth/session must return the same userId/providerId/role, active status
   and future expiry. Changed binding/status, revocation or invalid data denies.
4. Bearer GET auth/permissions must match role and contain explicit catalog-valid,
   role-eligible grants. Replace, never merge role defaults; empty grants nothing.
   Missing, unknown or ineligible grants and all HTTP/network/schema failures deny
   without reusing stale claims. Backend consistency between reads is OQ-AUTH-3.
5. Shorten the deadline if backend expiry decreases; never extend the login bound.
   A failed read exposes no authenticated user or old grants in the public session.
6. Expiry/invalid binding requires explicit sign-in, not token refresh. Cookie cleanup
   is best-effort only where writable; denial must work without persisting cleanup.

NextAuth v4 calls jwt on session reads. RSC getServerSession cannot persist cookie
updates and strips top-level expires; policy must use bounded user.expiresAt. maxAge
86400 alone is not absolute because writable JWT cookies can slide; updateAge only
throttles database sessions. No process-local lock solves distributed rotation.

No polling or instant push-update claim for open UI. Backend must independently
validate each future protected operation. Refresh activation is blocked on confirmed
binding, rotation/replay/idempotency and durable writes (OQ-AUTH-1/5), not silently
implemented by this contract. See [SESSION_MANAGEMENT.md](../SESSION_MANAGEMENT.md).
