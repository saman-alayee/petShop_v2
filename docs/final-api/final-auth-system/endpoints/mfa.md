# MFA — Evaluation & Conditional Contract

**Status: Recommendation — NOT implemented. No fake MFA exists anywhere in the UI.**
Tracked as **OQ-AUTH-7**. Nothing MFA-related appears in `openapi.yaml`.

## Evaluation

| Question | Finding |
| --- | --- |
| Does any current project surface require MFA? | No. No MFA field exists in any DTO (`schemas.ts`), form, or panel action. |
| Does the backend support MFA? | No backend exists. |
| Is MFA recommended? | **Yes, for `admin` accounts** (and optionally payout-approving operators): the admin role can decide payouts, moderate content, and manage all catalog records — high-value targets (THREAT_MODEL T10/T12). NIST SP 800-63B AAL2 is a sensible target for admins. |
| Decision | Document the conditional contract below; implement nothing until the backend/product decides (OQ-AUTH-7). Adding a challenge UI without backend verification would be fake security and is forbidden. |

## Conditional contract (if the backend adopts MFA)

All shapes below are sketches for the backend team, **not** implemented endpoints.

### Enrollment
1. `POST /auth/mfa/enroll` (Bearer, re-authenticated) → `{ secret, otpauthUrl, recoveryCodes[] }`
   — TOTP secret shown once; recovery codes single-use, hashed at rest.
2. `POST /auth/mfa/enroll/confirm` `{ code }` → activates MFA; wrong/expired code → 401
   with attempt limiting.

### Challenge at sign-in
- `POST /auth/sign-in` with valid credentials but MFA-enabled account → `401` problem
  with `code: "mfa_required"` + a short-lived, single-purpose `mfaChallengeToken`
  (not a session, not an access token).
- `POST /auth/mfa/verify` `{ mfaChallengeToken, code }` → on success returns the normal
  `SignInResponse`; the NextAuth `authorize()` flow would then complete.
- Attempt limits (e.g. 5 per challenge), challenge expiry (≤ 5 min), throttling.

### Recovery & disable
- Recovery code consumes one code and completes the challenge; codes are single-use.
- `POST /auth/mfa/disable` requires re-authentication + current MFA code; audit-logged;
  admin-initiated reset of another user's MFA is a separate audited operator action.

### Frontend impact when adopted
- `authorize()` gains an `mfa_required` branch → a real second-step form (no fake
  success), error contract extended in `ERROR_CONTRACTS.md`, session unchanged.
- Until then: **no MFA UI, no MFA claims, no MFA endpoints.**