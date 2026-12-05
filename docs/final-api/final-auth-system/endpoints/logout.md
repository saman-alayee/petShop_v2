# Logout — POST /auth/sign-out

PROPOSED backend, selected target; [OpenAPI](../openapi.yaml).
No body. Server event uses relative auth/sign-out with Bearer from encrypted JWT.
204 means revoked/already absent; 401 missing/unverifiable binding; 500 server fault.
Already-revoked family requests are idempotent. Backend audits without token values.

NextAuth CSRF-protected /api/auth/signout is a separate framework route. It awaits
events.signOut before returning cookie cleanup. Attempt backend revoke once with a
10-second timeout, no retry; catch errors and still complete local sign-out. The call
can delay logout up to that bound; cookies are not already cleared before the event.

Remote revoke is best-effort, not proved on timeout/error, missing token material or
expired/undecodable JWT. Backend must securely bind bearer to session family and allow
revocation despite access bearer expiry (OQ-AUTH-1); this must not authorize expired
bearers for business operations. Copied cookies can work until revoke is observed on
next authoritative read or the fixed application deadline. No logout-all endpoint/UI
is invented; see [sessions.md](sessions.md) for deferred requirements.
