# Threat Model

**Design-control inventory, not completed security verification.** Scope: stable
NextAuth 4.24.15 Credentials/JWT integration and the PROPOSED backend auth contract.
No real backend exists or is configured. Source implementation and final gates are pending;
no row below certifies a deployed mitigation or production readiness.

The selected target is [ARCHITECTURE.md](ARCHITECTURE.md): Credentials only, no
fake/demo identity, a complete backend token envelope, live session/grant validation,
no automatic refresh, and an absolute application deadline of
`min(loginTime + 24 hours, backend expiresAt, accessTokenExpiresAt)`. Later expiry may
shorten, never extend it. **NextAuth alone does not eliminate these threats.**

## Trust boundaries

- **Browser → NextAuth/Server Action:** credentials and inputs are untrusted. NextAuth
  owns sign-in/sign-out protocol and encrypted HttpOnly cookies. Registration uses a
  validated Server Action returning only success/error; it never logs the user in.
- **Frontend server → proposed backend:** backend authenticates the bearer and owns
  identity, status, grants, revocation and authoritative resource ownership.
  `getServerSession` must cause a live `GET /auth/session`, then
  `GET /auth/permissions`; decrypting a cookie alone is insufficient.
- **Session → panel UX:** an explicit grant and role ceiling are both required.
  Invalid sessions carry `SessionInvalid` and no user. Local panel data/workspace
  selection is demonstration state, not an identity or production data boundary.

## Threat inventory

| # | Threat | Attack | Frontend mitigation target | Backend requirement | Remaining risk / verification gap |
| --- | --- | --- | --- | --- | --- |
| T1 | Credential stuffing | Replay leaked credential pairs at scale | Generic `InvalidCredentials`; safe rate-limit message; no fake successful login | Identifier/IP throttling, trusted proxy policy, compromised-password blocking and monitoring | No backend rate limiting is implemented/verified; OQ-AUTH-6/8 block production acceptance |
| T2 | Brute force | Guess passwords online | Validate inputs without treating minimum length or CSRF as throttling | Throttling, cooldown/lockout policy and alerting | Current 12–128 registration/reset contract misses NIST's 15-character single-factor minimum; policy upgrade is OQ-AUTH-8 |
| T3 | Session theft | Replay a copied cookie or bearer | HTTPS Secure/HttpOnly/SameSite=Lax JWE; token-free public session; live bearer validation and access/session-bounded deadline | TLS, session/token-family revocation and validation on every protected operation | Copy works only until revocation is observed on the next read or the fixed deadline, not necessarily 24 hours; outage denies reads. Remote revocation remains unverified |
| T4 | Session fixation / forged identity | Supply pre-auth, legacy or demo claims | Accept only Credentials with a complete validated envelope and live matching identity/grants; reject synthetic/legacy bindings | Bind tokens to an immutable authoritative session/user/provider/role | Framework JWT encoding is source-inspected; final rejection/transition tests remain pending. Fresh `jti` alone does not prove safe identity binding |
| T5 | CSRF | Forge sign-in/out, registration or state changes | NextAuth CSRF for protocol mutations; registration Server Action origin checks and server validation; SameSite=Lax | Independent anti-replay/CSRF policy if direct browser API calls are added | Server-to-server API transport does not remove browser-facing NextAuth/Server Action attack surfaces. Runtime CSRF tests and OQ-AUTH-6 remain open |
| T6 | XSS impact | Script acts as the user or leaks data | React escaping, no new raw-HTML sinks, HttpOnly cookie and existing CSP baseline | Validate/sanitize stored content according to rendering context | HttpOnly cannot prevent same-origin actions by injected script; baseline CSP lacks comprehensive script restrictions; no penetration-test claim |
| T7 | Open redirect | Supply hostile callback or continuation | `safeContinuation()` plus NextAuth same-origin callback validation; reject traversal, controls, protocol-relative URLs and account loops | Preserve trusted origins through deployment/proxy configuration | Helpers/source are inspectable, but final fa/en redirect and deployment tests remain pending |
| T8 | IDOR | Request another owner's object id | Route/permission gates limit UI access; local demo scoping is not authoritative owner enforcement | Check authoritative resource owner, grant, role and lifecycle before every read/mutation; use safe 403/404 responses | **No server business mutation or resource-ownership enforcement is implemented**; OQ-AUTH-9 is a production blocker |
| T9 | Horizontal escalation | Provider A acts as provider B | Fixed session identity/provider binding; explicit grant plus own-scope ceiling; local workspace choice cannot change identity | Resolve ownership from trusted records, never request/UI owner claims | `providerId ?? userId` helper comparisons and seller-only UI do not secure production resources; authoritative mapping is unresolved |
| T10 | Vertical escalation | Customer/provider reaches admin actions | Five-role/40-entry catalog; explicit grants AND role ceilings; `orders.cancel` admin-only; confirm/ship admin-any or seller-own; unknown/ineligible grants deny | Protect role assignment and authorize every business operation independently | 27 physical protected page files / 44 patterns are UX coverage, not backend enforcement. Local-only `demo.reset` cannot become a production grant; final gate tests pending |
| T11 | Stale grants / revoked session | Reuse cookie claims after access changes | On each real-session JWT read, validate backend session then replace grants from live permissions; changed identity/role/provider or any read failure yields `SessionInvalid` with no user | Coherent session/grant reads, revocation on security changes and atomic authorization for operations | No automatic 24-hour stale-grant allowance: removals apply on next successful read, failures deny. Open UI may remain stale until its next read; two-read race is OQ-AUTH-3 |
| T12 | Token leakage | Expose tokens through public JSON, errors, storage or logs | Browser-held tokens only in encrypted HttpOnly JWT; server-only service calls; public session allowlist; no raw error messages | Redact logs/errors, constrain token lifetime/scope and protect secrets | Final serialization, logging, cookie and storage inspection pending; encryption is not proof of complete containment |
| T13 | Refresh-token replay / rotation races | Reuse token across tabs/instances or lose rotated response | **No automatic refresh anywhere**; expiry requires sign-in; proposed refresh path is not invoked | Define replay/family revocation, distributed rotation/idempotency and lost-response behavior before enabling renewal | A process-local lock is insufficient; RSC cookie writes cannot persist. OQ-AUTH-5 and durable response handling remain unconfirmed; disabled refresh does not itself revoke a stolen token |
| T14 | Unauthorized backend access / logout failure | Forge API auth or reuse a copied cookie after local logout | Server bearer calls; fail `NOT_CONFIGURED` when absent. Await sign-out revocation once with API timeout, then return local deletion even on remote failure | Authenticate/authorize endpoints and revoke token family, including a safe expired-access revocation policy | No backend exists. Local deletion is not remote revocation; cleanup must reach browser. Sign-out may wait up to the API timeout (default 10 seconds), not zero time; OQ-AUTH-1/OQ-IDEMP-1 remain open |
| T15 | Account enumeration | Infer registered emails from signup/recovery | Generic login failure; registration returns safe success/error only and never auto-signs-in; uniform recovery response is a proposal | Uniform recovery timing/results, throttling and approved duplicate-email policy | Registration 409 is an explicit disclosure trade-off; no working recovery flow or enumeration-resistance certification |
| T16 | Verification / reset / MFA abuse | Guess/spam tokens, replay links or bypass assurance | No fabricated challenge, reset, verification or MFA success; unsupported flows remain unavailable | Random single-use hashed tokens, expiry/attempt/cooldown policy, no-store/no-referrer, URL/log hygiene; decide admin MFA assurance | Reset/verification/MFA are **not implemented**; OQ-AUTH-2/7/8 remain unresolved |

## Cross-cutting conclusions

- No demo identity is permitted in the target in any environment. Retaining clearly
  labeled local datasets does not authorize fake sessions or bypasses.
- JWT cookies can roll their framework expiry. Only the separately enforced login
  deadline provides the absolute bound; `updateAge` is not a JWT renewal control.
- Installed NextAuth sign-out awaits the event before returning cookie cleanup.
  Revocation must be bounded by the API timeout and must not prevent local deletion
  on remote error. Undelivered cleanup and absent/invalid token material cannot
  establish remote logout success.
- Backend outage intentionally trades availability for denial. No stale grants or
  synthetic session may keep panels authenticated during an outage.
- Frontend gates and tests do not certify business-resource security. Panels remain
  local demo data; backend ownership/mutations, throttling and revocation require
  their own implementation and adversarial tests.
- [audit/OPEN_QUESTIONS.md](audit/OPEN_QUESTIONS.md) contains **11 decisions**:
  OQ-AUTH-1 through OQ-AUTH-9 plus OQ-SHOP-1 and OQ-IDEMP-1. Final security acceptance
  remains blocked; see [audit/SECURITY_AUDIT.md](audit/SECURITY_AUDIT.md).