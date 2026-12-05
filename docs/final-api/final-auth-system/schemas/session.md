# Session Wire Schema

Existing sessionSchema: strict object, userId (1–120), five-value role, optional
providerId (1–120), active/suspended status, expiresAt (UTC ISO date-time).

Selected AuthSession extension: OPTIONAL permissions array of unique catalog-valid
production strings (max 39). Not yet added to source. Identity-only responses stay
valid; omission never authorizes policy. Effective grants must come from GET
auth/permissions before permission checks. Optional fields are omitted, never null.
For real login/read validation, provider roles require providerId; customer/admin omit
it. Legacy userId ownership fallback must not replace real provider binding.

Used by registration, GET /auth/session, flat SignInResponse and optional future
TokenEnvelope.session. Registration never establishes authentication. Only active
unexpired identity logs in; suspended revalidation denies. No pending_verification enum;
backend verification response is OQ-AUTH-2.

Store immutable userId/providerId/role at login. Bound expiry to
min(expiresAt, accessTokenExpiresAt, login+24h), later shorten only. Every JWT read
verifies session then grants with Bearer; network/error/mismatch denies.

SessionState remains unavailable | anonymous | authenticated with validated session.
Missing effective grants deny permission checks even when wire parsing allows omission.
getSession maps allowlisted NextAuth output server-side, never trusts client updates.
Public Session is distinct: [nextauth-session.md](nextauth-session.md).
