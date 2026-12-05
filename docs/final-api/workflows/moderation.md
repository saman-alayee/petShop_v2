# Workflow — Moderation (Report → Assign → Decide → Content Action → Restore)

The full content-moderation pipeline shared by the public report modal and `/admin/moderation`.
Operations: [engagement.md §5](../endpoints/engagement.md) (submit),
[moderation.md §1–§6](../endpoints/moderation.md) (queue/assign/decide/restore/state). Entities:
[schemas/entities.md](../schemas/entities.md) (DemoReport, ContentState). Authority:
[AUTHORIZATION.md](../AUTHORIZATION.md).

> **One queue (Confirmed).** `lib/report/demo-store.ts` is a **facade over the same demo repository**
> the admin panel reads — public reports and `/admin/moderation` share one record set. Never create a
> second queue. All mutations are demo-local and write audit entries.

---

## 1. Submit a report (public, Confirmed)

1. **UI:** `ReportButton` modal on product/pet/shelter/blog/comment/qa/profile surfaces.
2. **Request:** `POST /reports`. The UI builds the nested **`ReportPayload`**
   (`src/lib/report/types.ts:35-50`): `{ target: { id, type, title? }, reason, details? }` with
   `type ∈ product|pet|shelter|blog-post|comment|qa|profile|other`. The **flat wire
   `reportInputSchema`** (`{targetType, targetId, reason, details?}`) is the proposed request body;
   the boundary maps `target.id → targetId`, `target.type → targetType` and drops `target.title`
   (a display label only). **`reporterName` is not a request field** — `lib/report/api.ts:25`
   hardcodes `reporterName: "Guest visitor"`, and `contentSnapshot`/`parentEntityId` are demo-store
   enrichment options, not client-supplied request fields
   ([requests.md §7](../schemas/requests.md)).
3. **Validation (Confirmed):** `reason === "other"` ⇒ `details` trimmed **≥ 5** (`superRefine`).
   `addDemoReport` (`demo-repository.ts:462`) **truncates**: targetId 120, title 200, snapshot 2000,
   reporter 80, details 500. New report `status: "new"`.
4. **Response:** `201` `DemoReport`. **Post-success:** modal shows a demo/local disclosure; the report
   appears in the admin queue. **Cache:** reports, moderation queue/KPIs.
   **Divergences:** wire `reportSchema` is flat (`targetType/targetId/reason/details?`) and lacks
   `targetTitle/contentSnapshot/parentEntityId/reporterName` (**OQ-REPORT-1**); `blog-post` ↔ content
   key `article:` ↔ favorite type `blog` (**OQ-REPORT-TYPE**).

---

## 2. Review the queue (admin, Confirmed)

**UI:** `/admin/moderation` — KPIs (`reportStatusCounts {new, reviewing, resolved, dismissed, open}`),
kind/query/date filters, report table. **API:** `GET /admin/reports` → `DemoReport[]`
([moderation.md §1](../endpoints/moderation.md)). Read-only; no mutation.

---

## 3. Assign (admin, Confirmed)

1. **Request:** `PUT /admin/reports/{id}/assignment`, wire body `{ moderatorId: id }`.
2. **Mutation:** `assignDemoReport(reportId, moderator = "admin")` (`demo-repository.ts:482`).
   `notFound` if unknown; `invalidTransition` if status `resolved`/`dismissed`; else
   `status: "reviewing"`, `assignedModerator: moderator`. Audit `report.assigned`.
3. **Divergence (OQ-AUDIT-ACTOR):** the demo takes a **moderator name string**, the wire expects
   `moderatorId`. **Response:** `200`; `404`/`409`. **Cache:** reports, queue.

---

## 4. Decide (admin, Confirmed)

1. **UI:** decision form — note **≥ 5**; **two-step confirm** for `removed`.
2. **Request:** `PUT /admin/reports/{id}/decision`, body `ReportDecision = { decision, note }`,
   `decision ∈ dismissed|no_action|hidden|restricted|removed|restored` (6).
3. **Validation (Confirmed):** `note.trim()` **5–500** (wire allows 1–500 — **OQ-REPORT-1**; UI enforces
   ≥ 5). `notFound` if unknown; `invalidTransition` if already `resolved`/`dismissed`. **Content
   decisions** (`CONTENT_DECISIONS = hidden|restricted|removed|restored`) require the target entity to
   exist (`reportContentExists`) else `unsupported`.
4. **Content side-effects (Confirmed):** target key map `product→product:`, `pet→pet:`,
   `shelter→shelter:`, `blog-post→article:`.

   | Decision | Report status | Content effect |
   | --- | --- | --- |
   | `dismissed` | `dismissed` | none |
   | `no_action` | `resolved` | none |
   | `hidden` | `resolved` | `contentStates[key].state = "hidden"` |
   | `restricted` | `resolved` | `state = "review"` |
   | `removed` | `resolved` | **deletes the entity** + removes its `contentStates` entry |
   | `restored` | `resolved` | `state = "active"` |

   All set `decision`, `decisionNote`, `decidedAt`, `assignedModerator`. Audit `report.{decision}`,
   `reason: note`.
5. **Response:** `200`; `notFound→404`, `invalidTransition→409`, `invalidInput→422` (note bounds),
   `unsupported→422` (target missing — [responses.md §3.3](../schemas/responses.md); **OQ-IDEMP-1**).
   **Cache:** reports, queue, the affected
   entity detail/list, analytics.

---

## 5. Restore (admin, Confirmed)

1. **UI:** restore button — enabled only for a `resolved` report whose decision is `hidden`/`restricted`
   **and** that owns the current restriction.
2. **Request:** `POST /admin/reports/{id}/restore` (no body).
3. **Mutation:** `restoreReportedContent(reportId)` (`demo-repository.ts:561`). `notFound` if unknown;
   `invalidTransition` unless `status === "resolved"` and `decision ∈ {hidden, restricted}`;
   `unsupported` if the target no longer exists. **Ownership guard (Confirmed):** the current
   `contentStates[key]` must exist, have `reportId === reportId`, and be `hidden`/`review` — a newer
   decision or already-restored state must **not** be overwritten (else `invalidTransition`). Sets
   `state: "active"`, note `"Content restored after moderation review."`. Audit `content.restored`.
4. **Response:** `200`; `notFound→404`, `invalidTransition→409`, `unsupported→422`
   ([responses.md §3.3](../schemas/responses.md)). **Cache:** reports, queue, entity detail/list.

> **Note:** `removed` deletes the entity, so it **cannot** be restored via this path (the target no
> longer exists → `unsupported`). Restore applies only to `hidden`/`restricted`.

---

## 6. Direct content state (admin, Confirmed)

`PUT /admin/content/{type}/{id}/state` (`setContentState`, `demo-repository.ts:402`), body
`ContentState = { state: "active"|"review"|"hidden", note: 1–500 }`, `type ∈ product|pet|shelter|article`.
`invalidInput` if the key is malformed; `notFound` if the entity is absent. **No UI caller today
(Confirmed):** `setContentState` is exported but no component invokes it; moderation visibility changes
flow through `resolveReport`/`restoreContent` (§4–§5). This is the **proposed** direct-visibility
endpoint and the wire `productSchema.visibility` / `petSchema.status` analogue
(**OQ-PRODUCT-1 / OQ-PET-STATUS**). Audit `content.{state}`.

---

## 7. Failure behavior & cross-cutting

- **Note bounds:** UI ≥ 5 vs wire ≥ 1 (**OQ-REPORT-1**) — backend must pick one; recommend matching the
  UI (≥ 5) or documenting the relaxation.
- **Actor identity:** demo audit `actor` / `assignedModerator` are **name strings**
  (`admin|provider|visitor`) vs wire `actorId`/`assignedModeratorId` (**OQ-AUDIT-ACTOR**).
- **Referential integrity:** `removed` deletes the target but does **not** cascade to other reports /
  favorites / orders referencing it (demo). The backend must define cascade/orphan behavior
  (**OQ-ID-1**).
- **Scoping is UX, not security** — moderation is admin-only; server must enforce per operation.

## 8. Open questions
OQ-REPORT-1, OQ-REPORT-TYPE, OQ-AUDIT-ACTOR, OQ-IDEMP-1, OQ-ID-1, OQ-PRODUCT-1, OQ-PET-STATUS.
See [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).