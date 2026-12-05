# Access-control examples and limits

## Decisions enforced by the frontend policy

| Input | Decision |
| --- | --- |
| No session opens a panel | Proxy redirects to localized sign-in; server layouts/pages recheck |
| Auth configuration missing | Deny panel access; do not fabricate a session |
| Customer opens `/admin` | Deny even if a forged browser object claims `admin.read` |
| Seller with `dashboard.read` and `products.read` opens products list | Allow route; this does not prove ownership of an individual record |
| Seller lacks `products.create` and opens `/dashboard/products/new` | Deny |
| Backend removes `products.read` | Next session read uses the new explicit grant set; no role-default fallback |
| Backend changes role, provider or user identity | Invalidate the bound session; require fresh login |
| Client calls session update with `role: admin` | Ignore the browser update payload |
| Unknown grant or `demo.reset` arrives from backend | Reject the permission response |
| Own-scoped permission is checked without an owner | Deny |
| Own-scoped permission is checked with a foreign owner | Deny |
| Login continuation is external or an account loop | Use the safe same-origin fallback |

## Real resource operations still required from the backend

A production mutation must authenticate the bearer, load the requested record from trusted storage, validate current effective permission and ownership, validate the requested transition and input, then mutate and audit atomically. Client-supplied owner IDs, hidden buttons and localStorage records cannot replace these checks.

There are no production business mutation handlers in this repository. Existing demo CRUD/status/moderation buttons remain local demonstrations; the catalog is not proof those actions are individually authorized against backend data. Do not copy demo repository operations into a public API.

## What tests establish

Unit tests cover policy decisions, malformed claims, token omission from the public session, ignored client updates, backend failures, safe redirects and registration response shaping. Browser tests using a local HTTP fixture exercise the real NextAuth protocol and application integration only. They cannot establish backend password hashing, global logout, distributed refresh safety, rate limiting, MFA, database ownership enforcement or production TLS behavior.

The measured results and remaining blockers belong to [../FINAL_REPORT.md](../FINAL_REPORT.md).
