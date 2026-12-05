# Workflow — Password Reset (deferred proposal)

Not a selected UI integration. Existing account routes remain informational; target
sign-in hides the unsupported forgot-password link. No email delivery or success is
claimed. [Password endpoint proposals](../endpoints/password-management.md) remain
for backend review, not evidence of working forms.

If separately approved and implemented:
1. A validated server-side boundary submits RecoveryInput to POST /auth/recovery.
   Backend returns uniform 202 acknowledgement for known/unknown well-formed accounts;
   malformed input 422, throttling 429. No automatic POST retry.
2. Backend generates random single-use tokens, stores hashes, limits attempts/resends
   and delivers out-of-band. Expiry ≤15 minutes is a recommendation, not verified policy.
3. A reset form would submit token (16–2048) and password (12–128) through a validating
   server boundary to POST /auth/reset. Never log tokens, leak them through analytics
   or expose them in responses. Link transport/referrer handling needs separate review.
4. Backend invalidates the token on success; session/family revocation must be settled
   with OQ-AUTH-1/9. Invalid/expired/used tokens receive generic 401; validation 422 and
   throttling 429 map to sanitized notices, not unparsed field-level backend errors.
5. Only a validated successful response supports success UI, followed by explicit
   sign-in, never auto-login.

Current wire password policy is not a NIST compliance claim (OQ-AUTH-8). Verification,
MFA and authenticated password change remain separate decisions, not additions made by
this workflow. No source changes or reset-flow tests were executed in this docs pass.
