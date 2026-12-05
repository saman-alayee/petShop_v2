# Workflow — Logout (selected target)

Implementation alignment/tests pending; [configuration](../NEXTAUTH_CONFIGURATION.md)
and [logout endpoint](../endpoints/logout.md) define the target.

1. Explicit user action calls next-auth/react signOut with a safe localized callback.
   NextAuth obtains CSRF and POSTs /api/auth/signout.
2. With decodable token material, events.signOut attempts server-only POST
   `auth/sign-out`, Bearer access token, no body, no retry, 10-second timeout.
   Backend must revoke the bound session/token family and audit without token logging.
3. **NextAuth v4 awaits the event before returning cookie cleanup.** Catch failures
   without leaking secrets so local sign-out can complete. The attempt can delay
   cleanup up to the timeout; it is not a background call after cookie deletion.
4. Framework expires all session-cookie chunks, then redirects safely. The client
   becomes unauthenticated; subsequent protected reads must deny/redirect.

Undecodable/expired JWT or absent token material can prevent remote revocation. Backend
failure is not proof of revocation; local cookie deletion cannot invalidate a stolen
copy. OQ-AUTH-1 must define securely bound revocation even after bearer expiry without
allowing other expired-token operations. Already-revoked families return 204; missing
or unverifiable material returns 401. Next authoritative session read must reject a
revoked family; open UI is not instantly synchronized.

No demo-auth branch. Logout-all/session inventory remain backend recommendations,
not implemented UI or proven remote effects. Never claim remote success when only
local cleanup occurred.
