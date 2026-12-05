# Endpoint Module — Moderation

Admin report queue, assignment, decisions, content-state management, and restore. Canonical shapes:
[entities.md §7](../schemas/entities.md) (`DemoReport`, `ContentModerationState`, `DemoAuditEntry`),
[requests.md §8](../schemas/requests.md) (`ReportAssignment`, `ReportDecision`, `ContentState`),
[responses.md §3.3](../schemas/responses.md), [enums.md §7](../schemas/enums.md). Full flow:
[workflows/moderation.md](../workflows/moderation.md). Report submission: [engagement.md §5](engagement.md).

> **No backend exists.** All moderation writes are demo-repository mutations
> (`src/features/dashboard/data/demo-repository.ts`). Reports from the public `ReportButton` and the
> admin queue share **one record set** (`lib/report/demo-store.ts` is a facade) — never a second queue.
> Routes: `/admin/reports` (report-center + CSV export), `/admin/moderation` (moderation-center).
> **All admin role.** Note-minimum and actor divergences: **OQ-REPORT-1 / OQ-AUDIT-ACTOR**.

---

## 1. `adminListReports` / `moderationQueue` — report lists (Confirmed)

| | |
| --- | --- |
| Method / Path | `GET /admin/reports`; `GET /admin/moderation` (proposed) |
| UI feature | `/admin/reports` (kind/query/date filters + CSV export); `/admin/moderation` (KPIs + filters + queue) |
| Source | `data.reports`; `reportStatusCounts`, `reportContentState`, `supportsContentActions` |
| Auth / Role | admin |
| Confidence | **Confirmed** (data); paths **Inferred** |

**Request — query:** `targetType?` (kind), `status?`, `reason?`, query text, date range, pagination
(**Inferred** — client-side filters today). **Response:** `200` page envelope of **`DemoReport`**
([entities.md §7.1](../schemas/entities.md)): `{ id, targetType, targetId, targetTitle,
contentSnapshot?, parentEntityId?, reporterName, reason, details?, createdAt, status,
assignedModerator?, decision?, decisionNote?, decidedAt? }`. The moderation queue also returns
**KPI counts** `reportStatusCounts = { new, reviewing, resolved, dismissed, open }` (`open = new +
reviewing`). Each row may include the target's **`ContentModerationState`** (`reportContentState`)
and whether content actions are supported (`supportsContentActions`: `product|pet|shelter|blog-post`).

**Errors:** `401`, `403`, `422` invalid filter. **Frontend integration:** `/admin/reports` exports
**client-side CSV** (`data/reports.ts`, formula-injection escaping + BOM — [analytics.md §3](analytics.md));
`/admin/moderation` renders KPIs, filters, assign/decide/restore actions, and an audit table.
**Cache:** invalidate on any report mutation.

---

## 2. `adminGetReport` — report detail (Inferred — deep-link consumer undecided, BQ-01)

`GET /admin/reports/{id}` → `200` `DemoReport` + target content state + audit history. `404` unknown.
**Errors:** `401/403/404`.

**Deep-link caveat (BQ-01):** the activity feed generates `/admin/moderation?report={id}` hrefs for
report events (`domain/selectors.ts:549-550`), but the moderation center has **no query-parameter
consumer** — filters and report selection are local `useState` (`moderation-center.tsx:185-187`), so
the link lands on the unfiltered queue. Whether `/admin/moderation` should accept `?report={id}` (and
whether this detail read backs it) is an **owner decision** — see
[BACKEND_OPEN_QUESTIONS.md BQ-01](../BACKEND_OPEN_QUESTIONS.md).

---

## 3. `assignReport` — assignment (Confirmed)

| | |
| --- | --- |
| Method / Path | `PUT /admin/reports/{id}/assignment` (proposed) |
| Mutation | `assignDemoReport(reportId, moderator = "admin")` (`demo-repository.ts:482`) |
| Auth / Role | admin |
| Confidence | **Confirmed** |

**Request body:** wire `ReportAssignment = { moderatorId: id }`. **Divergence (OQ-AUDIT-ACTOR):** the
demo mutation takes a **moderator name string** (default `"admin"`), not an id; the wire expects
`moderatorId`. **Behavior (Confirmed):** `notFound` if unknown; `invalidTransition` if status is
`resolved`/`dismissed`; otherwise sets `status: "reviewing"`, `assignedModerator: moderator`. Audit:
`actor: admin`, `action: "report.assigned"`. **Response:** `MutationResult` → `200`; `notFound→404`,
`invalidTransition→409`. **Errors:** `401/403/404/409`.

---

## 4. `resolveReport` — decision (Confirmed)

| | |
| --- | --- |
| Method / Path | `PUT /admin/reports/{id}/decision` (proposed) |
| UI feature | moderation-center decision form (note ≥ 5; two-step removal confirm) |
| Mutation | `resolveDemoReport(reportId, decision, note, {moderator?})` (`demo-repository.ts:500`) |
| Auth / Role | admin |
| Confidence | **Confirmed** |

**Request body:** wire `ReportDecision = { decision, note }` where `decision` ∈
`dismissed|no_action|hidden|restricted|removed|restored` (6). **Validation divergences:**
- **Note length:** demo requires `note.trim()` **5–500** (Confirmed); wire `ReportDecision.note` is
  **1–500** (**OQ-REPORT-1**). The UI enforces ≥ 5.
- `notFound` if unknown; `invalidTransition` if already `resolved`/`dismissed`.
- **Content decisions** (`CONTENT_DECISIONS = hidden|restricted|removed|restored`) require the target
  entity to exist (`reportContentExists`) else `unsupported`.

**Content side-effects (Confirmed):** target key map `product→product:`, `pet→pet:`,
`shelter→shelter:`, `blog-post→article:`.
- `removed` → **deletes the entity** and removes its `contentStates` entry.
- `hidden` → `contentStates[key].state = "hidden"`.
- `restricted` → `state = "review"`.
- `restored` → `state = "active"`.
- `dismissed` → report `status: "dismissed"`; `no_action` → `status: "resolved"` (no content change).
- All set `decision`, `decisionNote`, `decidedAt`, and `assignedModerator` (fallback `moderator`/`"admin"`).

Audit: `actor: admin`, `action: "report.{decision}"`, `reason: note`. **Response:** `MutationResult` →
`200`; `notFound→404`, `invalidTransition→409`, `invalidInput→422` (note bounds), `unsupported→422`
(target missing — canonical map [responses.md §3.3](../schemas/responses.md); **OQ-IDEMP-1**).
**Errors:** `401/403/404/409/422`. **Frontend integration:**
two-step confirm for `removed`; on success the queue/KPIs/content state re-render. **Cache:**
invalidate reports, moderation queue, the affected entity detail/list, analytics.

---

## 5. `restoreContent` — restore (Confirmed)

| | |
| --- | --- |
| Method / Path | `POST /admin/reports/{id}/restore` (proposed) |
| Mutation | `restoreReportedContent(reportId)` (`demo-repository.ts:561`) |
| Auth / Role | admin |
| Confidence | **Confirmed** |

**Request:** path `id` (no body). **Behavior (Confirmed):** `notFound` if unknown; `invalidTransition`
unless `status === "resolved"` **and** `decision ∈ {hidden, restricted}`; `unsupported` if the target
entity no longer exists; **ownership guard** — the current `contentStates[key]` must exist, have
`reportId === reportId`, and be `hidden`/`review` (a newer decision or already-restored state must not
be overwritten) else `invalidTransition`. Sets `state: "active"`, note `"Content restored after
moderation review."`. Audit: `actor: admin`, `action: "content.restored"`. **Response:**
`MutationResult` → `200`; `notFound→404`, `invalidTransition→409`, `unsupported→422`
([responses.md §3.3](../schemas/responses.md); **OQ-IDEMP-1**).
**Errors:** `401/403/404/409/422`. **Frontend integration:** restore button enabled only for resolved
hidden/restricted reports owning the current restriction.

---

## 6. `setContentState` — direct content state (Confirmed)

| | |
| --- | --- |
| Method / Path | `PUT /admin/content/{type}/{id}/state` (proposed) |
| Mutation | `setContentState(key, state, {note?, reportId?, actor?})` (`demo-repository.ts:402`) |
| Auth / Role | admin (or provider for own content — `actor` option) |
| Confidence | **Confirmed** |

**Request body:** wire `ContentState = { state: "active"|"review"|"hidden", note: 1–500 }`. Path
`type` ∈ `product|pet|shelter|article`, `id`; the demo `key = "${type}:${id}"`. **Behavior:**
`invalidInput` if the key is malformed; `notFound` if the entity does not exist; sets
`contentStates[key] = { state, updatedAt, note?, reportId? }`. Audit: `actor` (default admin),
`action: "content.{state}"`. **Response:** `MutationResult` → `200`; `invalidInput→422`, `notFound→404`.
**Errors:** `401/403/404/422`. **No UI caller today (Confirmed):** `setContentState` is exported
(`demo-repository.ts:402`) but **no component invokes it** — moderation visibility changes flow through
`resolveReport`/`restoreContent` (§4–§5), which write `contentStates` directly. This is the **proposed**
direct-visibility endpoint and the wire `productSchema.visibility` / `petSchema.status` analogue
(**OQ-PRODUCT-1 / OQ-PET-STATUS**).

---

## 7. Wire `reportSchema` vs `DemoReport` (OQ-REPORT-1 / OQ-REPORT-TYPE / OQ-AUDIT-ACTOR)

- Wire `reportSchema` = `reportInputSchema` (flat `targetType/targetId/reason/details?`,
  discriminatedUnion on `reason`) + `{...lifecycle, status, decision: nullable, assignedModeratorId:
  nullable}`. `DemoReport` uses `targetTitle/contentSnapshot?/parentEntityId?/reporterName/
  assignedModerator` (name, not id) and `decidedAt`.
- **OQ-REPORT-TYPE:** UI `blog-post` maps to content key `article:`; favorite type is `blog`.
- **OQ-AUDIT-ACTOR:** `assignedModerator`/audit `actor` are **name strings** (`admin|provider|visitor`)
  in the demo vs wire `assignedModeratorId`/`auditSchema.actorId` (ids).
- **Note minimum:** demo/UI ≥ 5 vs wire ≥ 1.

---

## 8. Open questions for this module

- **OQ-REPORT-1:** nested vs flat report; note minimum 5 vs 1; `DemoReport` extra fields.
- **OQ-REPORT-TYPE:** `blog-post`↔`article`↔`blog` naming.
- **OQ-AUDIT-ACTOR:** moderator/actor name strings vs ids.
- **OQ-IDEMP-1:** `unsupported`/`invalidTransition` HTTP status; decision concurrency.

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).