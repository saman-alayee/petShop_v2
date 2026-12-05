# Workflow — Registration (selected target)

Implementation pending. [Registration endpoint](../endpoints/registration.md) and
[ARCHITECTURE.md](../ARCHITECTURE.md) are controlling contracts.

1. Localized SignUpForm validates name (1–100), email and password (12–128).
2. Submit to a Next.js server action, not a client import of the auth service. The
   action revalidates input, uses same-origin/action safeguards and calls server-only
   createApiClient({baseUrl: API_BASE_URL}) with relative `auth/register`.
   NextAuth protocol CSRF does not cover this separate action.
3. Backend must validate, hash the password, enforce throttling and assign customer;
   client input cannot assign role, provider, permissions or verification state.
4. Validate the 201 AuthSession response. Its wire status is active/suspended only;
   pending_verification is NOT a supported value. Verification policy and any contract
   extension remain OQ-AUTH-2. The payload creates no NextAuth session or cookie.
5. On confirmed creation navigate to localized sign-in. **Never call signIn
   automatically**, reuse the submitted password for login, or persist credentials.
   A later explicit sign-in follows [login-flow.md](login-flow.md).
6. On 409 show localized duplicate-email guidance/sign-in link; 422 gives a generic
   validation message unless a future validated field-error parser is adopted;
   429/network/server/unconfigured failures receive honest localized notices.
   No validated success means no account-created claim.

No verification-email delivery is claimed from this response. Password policy upgrade
and hashing/throttle operations remain OQ-AUTH-8/9. The documented 12-character minimum
is the existing wire constraint, not a NIST compliance claim. No frontend source or
server action was implemented in this documentation pass.
