# Endpoint Module — Activity & Audit

Admin activity feed + audit trail (`/admin/activity`), and the activity feeds embedded on the admin
and provider homes. Canonical shapes: [entities.md §7.3](../schemas/entities.md) (`DemoAuditEntry`),
[enums.md §10](../schemas/enums.md), [responses.md §4](../schemas/responses.md). Widget context:
[analytics.md](analytics.md).

> **No backend exists.** Both the activity feed and the audit trail are **derived client-side**
> (`domain/selectors.ts activityFeed`; `data/demo-repository.ts` audit log). The audit log is capped
> at **200 entries** (`withAudit`, Confirmed). **OQ-AUDIT-ACTOR:** the demo `actor` is a **name string**
> (`admin|provider|visitor`); the wire `auditSchema.actorId` is an **id**.

---

## 1. `activityFeed` — unified activity timeline (Confirmed)

| | |
| --- | --- |
| Method / Path | `GET /admin/activity` (admin); `GET /me/activity` (provider) — proposed |
| UI feature | `/admin/activity` (range/kind/text filters + timeline); admin-home & provider-home activity feeds |
| Source | `activityFeed(data, {scope?, sellerId?, providerKind?, providerId?, range?})` (`selectors.ts:491`) |
| Auth / Role | admin (all) / provider (scoped) |
| Confidence | **Confirmed** (shape); paths **Inferred** |

**Request — query:** `range?` (`DateRange`), `kind?` (`ActivityKind`), query text, `scope`
(`admin|provider`), pagination (**Inferred** — client-side filters today). Provider scope is inferred
from the session (`providerKind`/`providerId`), not a client param.

**Response:** `200` array of **`ActivityItem`** (`selectors.ts:477`, Confirmed), sorted `at` desc:
`{ id, at: ISO, kind: ActivityKind, entityType: "order"|"payout"|"pet"|"shelter"|"article"|"report"|
"audit", entityId, entityLabel, href?, status?, amountToman?, actor?, note? }`.

**`ActivityKind`** (Confirmed): `order_created | order_completed | order_cancelled | order_refunded |
payout_requested | payout_decided | pet_listed | shelter_joined | article_published | article_updated |
report_created | report_resolved | audit`.

**Derivation (Confirmed):** the feed merges events from orders (created/completed/cancelled/refunded),
payouts (requested/decided), pet listings (`listedAt`), shelters (`metadata.createdAt`), articles
(published/updated), reports (created/resolved), and **audit entries** (admin scope only; report
audit entries excluded to avoid duplication). `href` is a panel route (e.g. `/admin/orders/{id}`,
`/admin/moderation?report={id}`); the report hrefs are **dead deep links today** — the moderation
center reads no query param (**BQ-01**, see [moderation.md §2](moderation.md) and
[BACKEND_OPEN_QUESTIONS.md](../BACKEND_OPEN_QUESTIONS.md)). `amountToman` is the order
subtotal/netSales/refund or payout amount.
Provider feeds are scoped (seller → orders/payouts; lister → own pets; operator → own shelters/pets).

**Errors:** `401`, `403`, `422` invalid range/kind. **Frontend integration:** `/admin/activity`
timeline with range/kind/text filters; homes show a recent slice. **Cache:** invalidate on any
audited mutation.

---

## 2. `auditTrail` — full audit log (Confirmed)

| | |
| --- | --- |
| Method / Path | `GET /admin/audit` (proposed) |
| UI feature | `/admin/activity` audit table; order/report detail audit history |
| Source | `data.auditLog: DemoAuditEntry[]` (capped 200) |
| Auth / Role | admin |
| Confidence | **Confirmed** (shape); path **Inferred** |

**Request — query:** `entityType?`, `entityId?`, `actor?`, range, pagination (**Inferred**).
**Response:** `200` array of **`DemoAuditEntry`** ([entities.md §7.3](../schemas/entities.md)):
`{ id, at: ISO, actor: "admin"|"provider"|"visitor", action: string, entityType: "order"|"payout"|
"report"|"article"|"product"|"pet"|"shelter", entityId, summary, reason? }`.

**`action` values (Confirmed, from mutations):** `order.{status}`, `payout.{status}`,
`payout.requested`, `report.assigned`, `report.{decision}`, `content.{state}`, `content.restored`,
`article.created|published|unpublished|updated|deleted`. `summary` is a human-readable label;
`reason` carries the operator note.

**Wire divergence (OQ-AUDIT-ACTOR):** wire `auditSchema = { id, at, actorId, action, entityType,
entityId, summary, reason? }` — **`actorId` (id)** vs demo **`actor` (name string)**. The backend must
return an actor id (and the client resolves a display name) or keep the name — owner decision.

**Errors:** `401`, `403`. **Frontend integration:** order detail filters audit by `entityId`;
moderation shows report/content audit. **Retention:** the demo caps at 200; the backend must define a
retention policy (**OQ-ANALYTICS** / backend decision). **Cache:** append-only; invalidate on mutation.

---

## 3. Open questions for this module

- **OQ-AUDIT-ACTOR:** `actor` name string vs wire `actorId`; actor display-name resolution.
- **OQ-ANALYTICS:** activity/audit pagination, filtering, retention (demo cap 200).
- **OQ-DATE-1:** ISO timestamps; demo anchor vs real clock; Jalali display.

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).