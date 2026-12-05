# Endpoint Module — Engagement (Comments, Q&A, Reports)

Comment display/creation, question/answer display/creation, and public report submission. Canonical
shapes: [entities.md §8](../schemas/entities.md) (`CommentsType`, `QAItem`, `Answers`) and
[entities.md §7](../schemas/entities.md) (`DemoReport`), [requests.md §7,§10](../schemas/requests.md),
[enums.md §7](../schemas/enums.md). The moderation queue that consumes reports:
[moderation.md](moderation.md).

> **No backend exists.** Comment/QA **read** shapes are Confirmed (`src/data/Comments.ts`,
> `src/data/qa-mock.ts`); **all comment/QA write forms are inert** (disabled submit, `role="status"`
> unavailable notice) — creation is **Unconfirmed**. **Report submission is the only Confirmed write**
> (`lib/report/api.ts submitReport`, TODO `POST /reports`). The UI comment/QA shapes are richer than
> the wire DTOs (**OQ-COMMENT-1 / OQ-QA-1**).

---

## 1. `listComments` — public comment display

| | |
| --- | --- |
| Method / Path | `GET /content/{type}/{id}/comments` (proposed) |
| UI feature | comment sections on product/pet/blog detail (`components/common/comment`) |
| Source | `CommentsType[]` from `src/data/Comments.ts` (mock; views import directly — layering violation) |
| Auth / Role | public read |
| Confidence | **Confirmed** (shape); path **Inferred** |

**Request — path:** `type` (`product|pet|blog-post|…`), `id`. **Response:** `200` array of
**`CommentsType`** ([entities.md §8.1](../schemas/entities.md)): `{ id, profileName, profileImage,
text, date, likes, disLikes, rate, isBuyer }`. **Divergence (OQ-COMMENT-1):** wire `commentSchema` =
`{ text, rating } + lifecycle, authorName` — lacks avatar/likes/disLikes/isBuyer and renames
`rate→rating`, `profileName→authorName`. The backend must return the richer shape (or the UI changes).

**Errors:** `404` unknown entity (or `200 []` — **Inferred**). **Frontend integration:** rendered
server-side from the aggregate's `commentitems?` field; no client refetch. **Do not fabricate**
likes/ratings/isBuyer.

---

## 2. `createComment` — Unconfirmed (inert form)

| | |
| --- | --- |
| Method / Path | `POST /content/{type}/{id}/comments` (proposed) |
| UI feature | `CommentForm` — **inert** (`preventDefault()`, disabled submit, `role="status"` unavailable) |
| Auth / Role | authenticated (proposed) |
| Confidence | **Unconfirmed — Backend decision required** |

**Request body (proposed):** wire `commentInputSchema = { text: 1–5000, rating: 1–5 }`. The UI form
does not submit, so the exact payload/UX is **not evidenced**. **Response (proposed):** `201` with the
created `CommentsType`. **Errors:** `401`, `422` (text/rating bounds), `404`. **OQ-COMMENT-1:** whether
comments require auth, support replies/votes, and how `isBuyer` is determined are backend decisions.
**Do not implement a fake success** — the form is intentionally unavailable today.

---

## 3. `listQuestions` — public Q&A display

| | |
| --- | --- |
| Method / Path | `GET /content/{type}/{id}/questions` (proposed) |
| UI feature | Q&A sections (`components/common/QA`) |
| Fetcher | `getQAItems()` (`lib/qa/index.ts:18`) → `delay(mockQAItems, 300)` — **exported but no UI caller**; Q&A views import `mockQAItems` directly (layering debt). Returns ALL items, no per-entity filter |
| Auth / Role | public read |
| Confidence | **Confirmed** (shape); per-entity filtering **Unconfirmed** |

**Request — path:** `type`, `id`. **Response:** `200` array of **`QAItem`**
([entities.md §8.2](../schemas/entities.md)): `{ id, question, answers: Answers[] }` where
`Answers = { profileName, profileImage, text, date, likes, disLikes }`. **Divergence (OQ-QA-1):** wire
`questionSchema` models a **single** nullable `answer: string|null`; the UI renders **multiple**
answers with author/vote metadata. **Fetcher gap:** `getQAItems()` ignores the entity and has **no UI
caller** — the Q&A sections (`blog-post-details/index.tsx:33`, `ShelterReviewsSection.tsx:21`,
`Pets/[id]/page.tsx:83`) import `mockQAItems` directly (the same layering violation as comments §1).
The proposed per-entity path is **not** honored today (the full mock set is rendered). The backend
must filter by `{type}/{id}`.

**Errors:** `404`/`200 []`. **Frontend integration:** 300 ms simulated delay; rendered with
`QAForm`/`QAAnswerForm` (inert). **Do not fabricate** votes.

---

## 4. `createQuestion` / `createAnswer` — Unconfirmed (inert forms)

| | |
| --- | --- |
| Method / Path | `POST /content/{type}/{id}/questions`; `POST /content/{type}/{id}/questions/{qid}/answers` (proposed) |
| UI feature | `QAForm`, `QAAnswerForm` — **inert** (`preventDefault()`, disabled, `role="status"`) |
| Auth / Role | authenticated (proposed) |
| Confidence | **Unconfirmed — Backend decision required** |

**Request (proposed):** wire `questionInputSchema = { text: 1–2000 }`; answer body shape **not
evidenced** (the wire has no answer-input DTO — only the single `answer` field on `questionSchema`).
**Response (proposed):** `201` with the created `QAItem`/`Answers`. **Errors:** `401`, `422`, `404`.
**OQ-QA-1:** multi-answer model, answer authorship (seller/operator vs any user), and vote endpoints
are backend decisions. No working write path exists today.

---

## 5. `submitReport` — public report submission (Confirmed write)

| | |
| --- | --- |
| Method / Path | `POST /reports` (proposed; fetcher TODO) |
| UI feature | `ReportButton` modal on product/pet/shelter/blog/comment/qa/profile (`components/common/report`) |
| Fetcher | `submitReport(payload: ReportPayload)` → `lib/report/demo-store.ts` → demo repository (150 ms delay) |
| Auth / Role | public (anonymous demo reporter `"Guest visitor"`) |
| Confidence | **Confirmed** |

**Request body:** **`ReportPayload`** ([requests.md §7](../schemas/requests.md)):
`{ target: ReportTarget{id, type, title?}, reason, details? }`.
- `type` ∈ `REPORTABLE_CONTENT_TYPES` = `comment|qa|product|pet|shelter|blog-post|profile|other`.
- `reason` ∈ `REPORT_REASON_VALUES` = `spam|inappropriate|fraud|misinformation|other`.
- **`reason === "other"` ⇒ `details` required, trim ≥ 5, ≤ 500** (`superRefine`, Confirmed).
- For `comment|qa|profile` targets the demo store captures a **`contentSnapshot`** (Confirmed).

**Wire divergence (OQ-REPORT-1):** wire `reportInputSchema` is **flat**
`{ targetType, targetId, reason, details? }` (discriminatedUnion on `reason`); the UI payload is
**nested** (`target{id,type,title?}`). **OQ-REPORT-TYPE:** UI `blog-post` vs favorite `blog` naming;
`profile`/`other` targets. The backend must accept the nested target or the client must flatten.

**Response:** `201` with the created **`DemoReport`** ([entities.md §7.1](../schemas/entities.md)):
`{ id, targetType, targetId, targetTitle, contentSnapshot?, parentEntityId?, reporterName, reason,
details?, createdAt, status: "new", assignedModerator?, decision?, decisionNote?, decidedAt? }`.
Demo truncations (Confirmed): `targetId≤120`, `title≤200`, `snapshot≤2000`, `reporter≤80`,
`details≤500`. The report enters the **shared moderation queue** ([moderation.md](moderation.md)) —
never a second store.

**Errors:** `422` (reason `other` without details ≥ 5; unknown type/reason), `400` malformed target.
Rate limiting is **proposed** (`429`) — not implemented (**OQ-IDEMP-1**). **Frontend integration:**
`ReportButton` uses `useWatch` (React Compiler), `isSubmitting` + spinner, `onChange` validation;
on success the modal closes and shows a `role="status"` confirmation. The new report appears in
`/admin/moderation` and `/admin/reports`. **Cache:** invalidate the moderation queue.

---

## 6. Open questions for this module

- **OQ-COMMENT-1:** rich `CommentsType` vs minimal wire; inert creation; auth/replies/votes/isBuyer.
- **OQ-QA-1:** multi-answer `QAItem` vs single-answer wire; `getQAItems` returns-all (no entity filter);
  inert creation; answer authorship/votes.
- **OQ-REPORT-1:** nested `ReportPayload.target` vs flat wire `reportInputSchema`.
- **OQ-REPORT-TYPE:** `blog-post` vs `blog`; `profile`/`other` target semantics.
- **OQ-IDEMP-1:** report rate-limiting / duplicate suppression (proposed, not implemented).

All collected in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).