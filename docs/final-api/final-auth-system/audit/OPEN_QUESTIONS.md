# Unresolved backend and product decisions

All operations are PROPOSED, not a deployed backend. Implementation targets the documented contract without claiming backend approval.

| ID | Severity | Decision and current safe stance | Owner |
|---|---|---|---|
| OQ-AUTH-1 | critical | Confirm complete token envelope, immutable token-family identity, access lifetime and revocation. Session-only responses cannot authenticate. Login/session reads require authoritative bearer validation. | Backend architect |
| OQ-AUTH-2 | high | Registration activation and verification policy. Current DTO only allows active/suspended; pending verification requires a distinct approved outcome. Registration never establishes a NextAuth session. | Product/backend |
| OQ-AUTH-3 | high | Confirm session/permission endpoints and coherent reads under concurrent role changes. Require explicit effective grants, intersect with role ceiling; changed identity/role requires reauthentication. | Backend |
| OQ-AUTH-4 | medium | Suspended/unverified/MFA differentiation. Client discards problem bodies; generic account-restricted message until a deliberate error-contract change. | Backend/frontend |
| OQ-AUTH-5 | high | Distributed rotation, replay detection, lost-response recovery, grace/idempotency, durable cookie writes. Automatic renewal disabled; expiration requires sign-in. | Backend/security |
| OQ-AUTH-6 | high | Rate-limit identifiers, IP/proxy trust, thresholds/cooldowns; CSRF for future browser API. NextAuth CSRF and Next Server Action origin validation are not rate limiting. | Operations/backend |
| OQ-AUTH-7 | high | Admin assurance/MFA enrollment, challenge/recovery and ownership. No fake MFA; privileged production launch needs a decision. | Product/security |
| OQ-AUTH-8 | high | Existing 12–128 password contract vs NIST single-factor minimum15; breached-password blocklist, Argon2id work factors, reset lifetimes/attempt limits. No compliance claim. | Product/security/backend |
| OQ-AUTH-9 | critical | Resource ownership mapping, authoritative data access and mutation endpoints. Current panels are local demo data, not server-protected business records. | Backend |
| OQ-SHOP-1 | deferred | Anonymous shopping merge and future buyer/checkout access; outside this integration. | Product/backend |
| OQ-IDEMP-1 | high | Registration and business-write idempotency, token replay, revocation using expired access credentials. | Backend |

Resolving an item requires updating Markdown, OpenAPI, runtime schemas and tests together. No frontend assumption resolves it.
