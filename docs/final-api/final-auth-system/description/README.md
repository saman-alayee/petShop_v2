# Authentication implementation guide

This directory explains the implemented frontend integration, not a deployed identity service. NextAuth is the sole session framework; the backend contract remains proposed.

1. [AUTH_SYSTEM_EXPLANATION.md](AUTH_SYSTEM_EXPLANATION.md) — responsibility split and session lifecycle.
2. [ROLE_ROUTE_PERMISSION_MATRIX.md](ROLE_ROUTE_PERMISSION_MATRIX.md) — roles, routes and effective grants.
3. [ACCESS_CONTROL_EXAMPLES.md](ACCESS_CONTROL_EXAMPLES.md) — enforced decisions and limits.
4. [../FINAL_REPORT.md](../FINAL_REPORT.md) — executed verification and release blockers.

The full contract starts at [../README.md](../README.md). Unresolved decisions are tracked in [../audit/OPEN_QUESTIONS.md](../audit/OPEN_QUESTIONS.md).
