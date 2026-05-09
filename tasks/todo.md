# Lab Results Feature — TODO

Tracking implementation against `C:\Users\ASUS\.claude\plans\i-want-you-to-zippy-whale.md`.

## Phase 1 — Foundation

### Backend
- [ ] Add deps to `package.json`: `pdf-lib`, `pdfkit` (dev), `@types/pdfkit` (dev). pgvector helpers deferred to Phase 4.
- [ ] `src/config/env.ts` — add `LAB_FILES_DIR` (default `./lab_files`), `EMBEDDING_DEP` (optional).
- [ ] New schema files in `src/db/schema/`:
  - [ ] `patient-lab-files.ts`
  - [ ] `patient-lab-values.ts`
  - [ ] (chunks tables deferred to Phase 4 — pgvector not installed locally)
- [ ] `src/db/schema/index.ts` — export new schemas
- [ ] Generate Drizzle migration (`bun drizzle-kit generate`) — should produce `migrations/0002_*.sql`
- [ ] Run migration against local DB
- [ ] `src/services/local-file.service.ts` — disk read/write under `LAB_FILES_DIR/{patient_user_id}/{file_id}.{ext}`, hash dedup helper, page-render cache
- [ ] `src/services/lab-results.service.ts` — CRUD for files + values
- [ ] `src/routes/lab-results.routes.ts`:
  - [ ] `POST /upload` (multipart) — saves file, dedups, status=pending
  - [ ] `GET /` — list with pagination
  - [ ] `GET /:id` — file metadata + values
  - [ ] `GET /:id/file` — stream original
  - [ ] `GET /:id/page/:pageNum` — render PDF page → PNG, cache
  - [ ] `PUT /:id/values/:valueId` — patient correction
  - [ ] `DELETE /:id`
- [ ] `src/app.ts` — register lab-results routes

### Dummy lab data
- [ ] `scripts/generate-dummy-labs.ts` — Bun script using pdfkit
- [ ] Generate 10 PDFs in `evidance/dummy_labs/` aligned to Alice's actual visits (see plan)
- [ ] Validate dates: lab #1-3 → 2022-01-12; #4 → 2022-03-08; #5 → 2022-09-05; #6 → 2022-11-18; #7 → 2023-03-10; #8 → 2023-11-22; #9 → 2026-04-22; #10 → 2026-04-25 blurry JPG

### Frontend
- [ ] Add deps to `pubspec.yaml`: `file_picker`, `pdfx`. Run `flutter pub get`.
- [ ] `lib/features/chat/presentation/widgets/attach_options_sheet.dart` — rename "Attach Image" → "Add lab results"; tap → photo / file picker
- [ ] `lib/features/profile/presentation/screens/profile_screen.dart` — add "Lab results" row
- [ ] `lib/core/router/app_router.dart` — add `/lab-results`, `/lab-results/upload`, `/lab-results/:id`
- [ ] `lib/core/services/api_config.dart` — add `/lab-results` endpoint
- [ ] `lib/core/constants/app_constants.dart` — route name constants
- [ ] New `lib/features/lab_results/` module:
  - [ ] `data/dtos/lab_file_dto.dart`, `lab_value_dto.dart`
  - [ ] `data/repositories/lab_results_repository.dart`
  - [ ] `presentation/providers/lab_results_providers.dart`
  - [ ] `presentation/screens/lab_results_list_screen.dart`
  - [ ] `presentation/screens/lab_results_detail_screen.dart`
  - [ ] `presentation/screens/lab_results_upload_screen.dart`
  - [ ] `presentation/widgets/lab_value_row.dart`

## Phase 2 — Extraction (blocked on Phase 1)

(Outline; expand when starting.)
- canonical-tests.ts, extraction-prompt.ts, extraction.service.ts, job-runner.ts
- Wire extraction call on upload
- Confidence threshold → `needs_clearer_upload`
- Frontend status polling + reupload banner

## Phase 3 — Display + Plotting (blocked)
- lab_pdf_chip.dart, lab_pdf_fullscreen_viewer.dart
- Render in MessageBubble
- Send-without-text auto-prompt
- Plot sources list under chart
- Patient correction UX

## Phase 4 — RAG + Citations (blocked)
- embeddings.service.ts, rag.service.ts
- Backfill visit summary embeddings
- Agentic tools
- Citation pills + viewers

## Phase 5 — Verification (blocked)
- 10 E2E scenarios from plan

---

## Review (filled in after each phase)

### Phase 1 — DONE 2026-05-07

**Backend** (`fjr-patients-back`)
- Added `LAB_FILES_DIR` (default `./lab_files`) and `EMBEDDING_DEP` to env
- Two new schemas: `patient_lab_files` (15 cols, hash-unique per patient) and `patient_lab_values` (19 cols, with `superseded_by` for doctor-source preference + `corrected_value`/`corrected_at` for patient corrections)
- Migration `0002_reflective_thor.sql` applied. Removed two stale `ALTER TABLE` statements that drizzle-kit included for columns already in the DB (had been added via `db:push` earlier — the snapshot was out of sync).
- pgvector chunk tables deferred to Phase 4 (extension not installed locally yet)
- New `local-file.service.ts` mirrors blob.service surface — easy Azure swap later. SHA256 hashing built in.
- `lab-results.service.ts` handles dedup, list, get, correct, delete. Doctor-source preference field is in place but logic for merging will land when doctor uploads start arriving.
- New routes: POST /upload, GET /, GET /:id, GET /:id/file (streaming), PUT /:id/values/:valueId, DELETE /:id. Registered under `/api/v1/lab-results`.
- TypeScript: clean (`bun run typecheck`)

**Dummy lab data**
- `scripts/generate-dummy-labs.ts` generates 10 PDFs into `../fjr-patients-front/evidance/dummy_labs/`
- All dates aligned to Alice's REAL DB visits (2022-01 through 2023-11, plus 2026-04). LDL trend metric: 122 → 128 → 126 → 132 → 138 (5 datapoints)
- Lab #10 deliberately challenging: small font, low contrast, 7° rotation, vignette overlay → should land on `needs_clearer_upload` once extraction is online

**Frontend** (`fjr-patients-front`)
- Added `file_picker: ^8.1.7`, `pdfx: ^2.6.0`
- New `lib/features/lab_results/` module with DTOs, repository, providers, list/upload/detail screens, value row widget
- Added repository provider, routes (`/lab-results`, `/lab-results/upload`, `/lab-results/:id`), api_config endpoint, route name constants
- Profile screen has new "Lab results" entry above Logout
- Chat attach menu: "Attach Image" → "Add lab results" (icon: science_outlined). Behavior unchanged for now — Phase 3 will add proper PDF/staging flow
- `flutter analyze`: clean

**Smoke test**
1. Started dev server, minted JWT for Alice (`scripts/mint-token.ts`)
2. Uploaded `lab_03_lipid_2022_01_12.pdf` → 200, returned file row with `extraction_status: pending`
3. Listed → row appears
4. Re-uploaded same file → returned same id with `deduplicated: true`
5. GET `/file` → streamed back 2455 bytes, valid PDF
6. DB row + on-disk file confirmed; both cleaned up after

**Deferred to later phases**
- Extraction (Phase 2) — `extraction_status` stays `pending` forever right now; nothing reads it
- pdfx integration in chat input (Phase 3)
- Citation system (Phase 4)
- pgvector + chunk tables (Phase 4)

### Phase 2 — DONE 2026-05-07

**Backend additions**
- `src/services/lab-extraction/canonical-tests.ts` — 47 canonical tests across CBC / CMP / lipid / HbA1c / thyroid / vitamin / iron panels, each with aliases and typical units
- `src/services/lab-extraction/extraction-prompt.ts` — Zod schema + matching JSON Schema (strict mode) + system prompt that includes the canonical names list and rules for confidence/abnormal flag/bbox
- `src/services/lab-extraction/pdf-to-image.ts` — pdfjs-dist + @napi-rs/canvas to render PDFs to PNGs at 2x scale (capped at 10 pages). Custom `StandardFontDataFactory` and `CMapReaderFactory` that read font/cmap files from disk synchronously — needed because pdfjs's default fetch path doesn't work cleanly under Bun + Windows + file:// URLs.
- `src/services/lab-extraction/extraction.service.ts` — orchestrator: render → call vision model with all pages as `image_url` blocks → parse → filter against canonical set → derive overall status from per-value confidences → persist values + final status
- `src/services/lab-extraction/job-runner.ts` — fire-and-forget runner mirroring `note-processor.service.ts`. 5-min per-file timeout. `recoverPendingLabExtractions()` re-queues `pending` rows and any `processing` row that's older than the timeout (zombie recovery on cold start).
- Wired into `lab-results.service.ts` (kicked off after upload) and `index.ts` (recovery at boot).

**Frontend additions**
- `LabResultsListNotifier` polls every 5s while any file is `pending`/`processing`, stops when none are. Detail screen does the same via `ref.invalidate(labResultDetailProvider)`.

**Smoke tests**
1. Lipid panel #3 (LDL=122) → `complete` / `high` confidence / 6 values, all canonical names matched, abnormal flags correctly applied (LDL=high, Non-HDL=high, others=normal). Collection date `2022-01-12` parsed from the document.
2. Comprehensive panel #6 → `complete` / `high` / 12 values incl. HbA1c=5.5 and LDL=128. Mix of CBC, CMP, lipid, HbA1c rows all extracted into the same canonical set.
3. Deliberately challenging lab #10 (rotated, low-contrast, vignette overlay) → `complete` / `medium`. GPT-5.4 was more robust than the visual tricks; the low-confidence threshold logic exists but isn't triggered by this specific dummy. A real bad phone photo will exercise the path during Phase 5.

**Three production gotchas hit and resolved**
1. Azure 500 with empty body when sending PDF as a `file` content block on chat completions for the gpt-5.4 deployment. Switched to render-to-PNG-then-image_url. Possibly related to Sweden Central deployment — keeping it on the simple path.
2. `max_tokens` is unsupported on GPT-5 family — must use `max_completion_tokens`. `temperature` is also rejected for the reasoning model; removed it (defaults are fine for deterministic extraction with strict JSON schema).
3. pdfjs-dist v4's `standardFontDataUrl` fetch approach didn't work in Bun on Windows (file:// URL responses parsed as strings, not buffers). Fixed by supplying a synchronous `StandardFontDataFactory` that reads from disk.

**Numeric column display issue**: `value` is stored as `numeric(14,4)`, so the API returns "122.0000" not "122". Frontend should trim trailing zeros for display. Adding to Phase 3's todo.

### Phase 3 — DONE 2026-05-07

**Backend additions**
- New migration `0003_green_black_widow.sql` — adds `attached_lab_file_id` (uuid, FK to patient_lab_files, nullable, ON DELETE SET NULL) to `patient_chat_messages`. Applied to local DB.
- New `render_lab_trend(canonicalTestNames, dateFrom?, dateTo?, title)` tool registered in `chat-tools.service.ts`. Single-shot: queries `patient_lab_values` filtered by canonical test names + optional date range → emits a `canvasType: "lab_trend"` payload with multi-series data and a sources list (one entry per source file). Each datapoint carries `fileId/valueId/sourcePage` so taps in Phase 4 can route directly to citations.
- Chat route: `/conversations/:id/messages` (and `/stream`) accept an optional `labFileId` form-data field; content can be empty when `labFileId` is set. JSON path also supports `labFileId`.
- Chat service: thread `labFileId` through `SendMessageOptions`. Loads the file + its values for ownership check + context. When the user sent a lab file with no text, **short-circuits the LLM** with a canned reply (3 variants based on extraction status). Otherwise injects a `[PATIENT-ATTACHED LAB RESULT]` block into the system prompt with the extracted values, abnormal flags, and current status — agent can answer simple questions about the file without an extra tool round-trip.

**Frontend additions**
- `ChatMessageDto.attachedLabFileId` plumbed through DTO/repo/provider/screen.
- `chat_repository_impl` and the local mock both accept `labFileId`. Multipart goes when an image OR a labFileId is set.
- `chat_provider.sendMessage` accepts and forwards `labFileId`. Optimistic message carries it so the chip renders immediately.
- `chat_screen.dart`: tracks `_attachedLabFileId` + `_attachedLabFilename` + `_isUploadingLab`. Send button works with empty text when a lab is attached. `_AttachmentTag` shows "Uploading lab…" during upload, then the filename, with a science_outlined icon.
- `attach_options_sheet.dart` rewritten: "Add lab results" → secondary sheet with **Take a photo / Choose a photo / Choose a PDF or file**. Picks the file, uploads via `labResultsRepositoryProvider`, and calls back with `(fileId, filename)`.
- New `LabPdfChip` widget — page-aspect-ratio card (default 280×400dp). Auth-fetches bytes via the new `ApiClient.getBytes`, opens via `pdfx.PdfDocument.openData`. Vertical scroll between pages. Page indicator. Expand button → fullscreen viewer. Falls back to `Image.memory` for image uploads (anything that doesn't start with `%PDF`).
- New `LabPdfFullscreenViewer` — `PdfViewPinch` with pinch-zoom and a page indicator. Accepts optional `highlightPage`/`highlightBbox` (Phase 4 will pass these from citations).
- `MessageBubble` renders `LabPdfChip` above the text when a message has `attachedLabFileId`. The placeholder content `"[Patient attached a lab file without typing a question.]"` is hidden — the chip alone is the message.
- New `LabTrendCanvas` widget for the `lab_trend` canvasType — multi-series line chart (color-coded), legend when more than one series, `dataScopeFooter`, and a horizontally-scrollable **sources list** below where each pill opens the source PDF in the fullscreen viewer.
- `canvas_message.dart` dispatcher routes `lab_trend` → `LabTrendCanvas`.
- `LabValueDto.effectiveValue` now strips trailing zeros from numeric(14,4) values ("122.0000" → "122", "0.9000" → "0.9"). Reference range display uses the same trim.

**Smoke test (real GPT-5.4 calls)**
1. Uploaded labs #3, #7, #9 (LDL: 122, 126, 138)
2. All 3 reached `complete` in under 6 seconds
3. Sent chat message *"Show me my LDL cholesterol trend over time"* — no "plot" or "chart" keyword
4. Agent picked `render_lab_trend` (intent-driven) and returned a `canvasType: lab_trend` canvas with:
   - 1 series (LDL Cholesterol, mg/dL) with 3 ordered datapoints
   - 3 sources (one per file, labeled with filename + collection date)
   - Each datapoint carries `fileId/valueId/sourcePage` for Phase 4 citation routing
5. Conversational text in the assistant message correctly described the trend (122 → 126 → 138) without inventing numbers.

**Known limitations / Phase 4 work**
- Citation pills inline in markdown text are not rendered yet (`[c1]`-style markers — Phase 4).
- The fullscreen viewer's bbox highlight is page-relative right now (Phase 4 needs the actual page rect from pdfx for pixel-accurate placement).
- No test of the send-without-text auto-reply was run end-to-end — code path is wired, will be exercised by manual UX during Phase 5.

### Phase 4 — DONE 2026-05-07

**Scope decision: skipped pgvector**
pgvector is not installed on the local Postgres and requires admin install. Phase 4 went with **Postgres full-text search** (`to_tsvector` / `plainto_tsquery` / `ts_rank`) for visit-summary retrieval and **structured + ILIKE** matching for lab-document retrieval. This works without any extension setup and gives reasonable retrieval on the medical text we care about. pgvector can be slotted in later as a drop-in upgrade behind the same `searchVisitSummaries` / `searchLabDocuments` API.

**Backend additions**
- New migration `0004_needy_manta.sql` — adds `citations JSONB` column to `patient_chat_messages` (nullable; only populated when the assistant actually used `[cN]` markers)
- New `src/services/rag.service.ts`:
  - `searchVisitSummaries(userId, query, limit)` — Drizzle query using `inArray(visitSummaries.patientId, recordIds)` plus a raw SQL fragment for `to_tsvector @@ plainto_tsquery` and a `ts_rank` order-by. Returns hits with full summary text, char range of the cited window, and rank.
  - `searchLabDocuments(userId, query, limit)` — combines canonical-name matching (substring tolerant on either side, e.g. "LDL cholesterol 2026" still hits "LDL Cholesterol") with raw_test_name and filename ILIKE. Returns per-value rows with `fileId / valueId / sourcePage / sourceBbox` so each hit is already a citation.
- Two new chat tools: `search_visit_summaries(query, limit?)` and `search_lab_documents(query, limit?)`.
- New `Citation` discriminated union exported from `chat-tools.service.ts` — variants for `visit_summary` and `lab_value` with all the data the frontend needs.
- `executeTool` signature gained a `mintCitationId: () => string` parameter. Each search hit gets a fresh ID, gets pushed onto a `citations[]` side channel returned alongside `toolResult`. The IDs are also embedded in the tool result text so the agent sees them and can reference them.
- `chat.service.ts` orchestrator: starts each turn with `citationCounter = 0`, threads `mintCitationId = () => "c" + (++counter)` into every `executeTool` call, collects all returned citations across all tool calls, and persists only the citations actually referenced in the assistant's final text via a `[cN]` regex filter. Stores them in the new `citations` JSONB column.
- System prompt rewrite: a "CITATION REQUIREMENT (READ FIRST — applies to EVERY reply)" block at the very top of the personalized system prompt, plus stronger LAB QUESTIONS / VISIT MEMORY QUESTIONS rules that tell the agent to ALWAYS call the search tool BEFORE answering record-specific questions. Tool-result `instruction` field uses "REQUIRED" wording.

**Frontend additions**
- `ChatMessageDto.citations: List<CitationDto>?` — full DTO with discriminated fields for `visit_summary` (visitSummaryId, doctorName, visitDate, excerpt, fullSummary, charRange) and `lab_value` (fileId, valueId, sourcePage, sourceBbox, etc.). Plus a `citationById(id)` lookup helper used by the markdown builder.
- New `markdown` package dep added.
- `CitationInlineSyntax` (in `citation_pill.dart`) — `markdown.InlineSyntax` matching `[c\d+]` patterns, converts them to `<citation>` Element nodes.
- `CitationBuilder` — `MarkdownElementBuilder` that renders the `<citation>` element as a small inline pill (icon + id, color-coded by type). Unknown ids fall back to plain dim text.
- New `CitationTextBubble` — `DraggableScrollableSheet` showing the cited excerpt of a visit summary with the cited window highlighted via `RichText` over the full surrounding context.
- New `citation_routing.dart` — `openCitation(context, citation)` dispatches text sources to the bubble and document sources to `LabPdfFullscreenViewer` with the bbox overlay (`highlightPage` + `highlightBbox` plumbed from the citation's `sourcePage` + `sourceBbox`).
- `MessageBubble._buildAssistantContent` now passes `inlineSyntaxes: [CitationInlineSyntax()]` and `builders: { 'citation': CitationBuilder(...) }` to `MarkdownBody`. The lookup uses the message's own `citations` list.

**Smoke tests (real GPT-5.4 calls)**
1. *"When did Dr. Smith first discuss my anxiety?"* → agent called `search_visit_summaries`, replied with **"first documented discussion of anxiety with Dr. Smith was on March 14, 2023, when the visit summary noted that health anxiety was emerging.[c4]"** plus a [c3] citation for the May 9, 2023 GAD-7 11 follow-up. Both citations correctly persisted, with full visit summary text and char range for the bubble.
2. *"Was my LDL cholesterol high in 2026?"* → agent called `search_lab_documents`, replied with **"your LDL cholesterol was flagged high in 2026. It was 138 mg/dL on 2026-04-22 [c2]"** plus a [c1] citation for total cholesterol. Both citations were `lab_value` type with `fileId / sourcePage / sourceBbox` populated — citation tap on the frontend will route to the fullscreen PDF viewer with the bbox highlighted.

**Two production gotchas hit and resolved (added to lessons.md)**
1. **postgres-js doesn't auto-cast JS arrays to UUID[]** when used inside a raw `${arr}::uuid[]` template — it sends the JS array stringified, which Postgres rejects with "Array value must start with `{` or dimension information." Fix: use Drizzle's `inArray(col, arr)` operator (which builds proper IN-list bindings), and use `sql<T>` fragments only for the FTS expressions inside the WHERE/ORDER BY.
2. **Citation instructions must be at the TOP of the system prompt and use "REQUIRED" wording.** The first iteration buried the citation rule at the bottom of the agent block. The agent called the search tool, used its content, but skipped the `[cN]` markers in its reply. Moving the instruction to a "READ FIRST" header at the top — and adding "REQUIRED" to each tool-result `instruction` field — got the agent to use markers reliably across both visit and lab queries.

**Known limitations / future work**
- pgvector + embeddings is the natural upgrade path. The `rag.service.ts` API is shaped so swapping FTS for vector retrieval doesn't change callers.
- Citation bbox rendering in the fullscreen PDF viewer is page-relative right now (the overlay covers the whole page when the cited page is active). Pixel-accurate placement requires fetching the actual page rect from `pdfx`, which the v2.6 API doesn't expose cleanly — leaving it for a follow-up.

### Phase 5 — DONE 2026-05-07

**End-to-end run against the 10 dummy PDFs as Alice**

1. **Upload + extraction**: all 10 files uploaded; first pass had 3 of 10 fail because eGFR values arrive as strings like `">90"` and the `value` column is `numeric(14,4)`. Fixed in extraction.service with a `normalizeValueForDb` helper that strips operators (`>`, `<`, `≤`, `≥`) and accepts mid-point of ranges. The 3 failed rows were flipped back to `pending` and the boot recovery (`recoverPendingLabExtractions`) picked them up cleanly — that doubles as a verification of the crash-recovery path. After the fix all 10 reached `complete` (lab #10 with `medium` confidence; the visual tricks weren't enough to trip GPT-5.4 vision into `needs_clearer_upload` — code path is in place but isn't exercised by this dummy).

2. **Extraction accuracy** — direct DB audit of the canonical trend tests:

   | Test | Expected | Extracted | Match |
   |---|---|---|---|
   | LDL Cholesterol | 122 → 128 → 126 → 132 → 138 | 122 → 128 → 126 → 132 → 138 | ✅ all 5 |
   | Potassium | 4.0, 4.1, 4.1, 4.2 (across CMPs + comprehensive) | 4.0, 4.1, 4.1, 4.0, 4.1, 4.2, 4.2 | ✅ all 7 |
   | Creatinine | 0.9 stable | 0.9 across 7 labs | ✅ all 7 |
   | HbA1c | 5.5, 5.6 | 5.5, 5.6 | ✅ all 2 |

   **21 of 21 trend datapoints extracted correctly.**

3. **Duplicate detection**: re-upload of `lab_01_cbc_2022_01_12.pdf` → returned the original `id` with `deduplicated: true`. No second extraction call.

4. **Intent-driven plot trigger**: *"How has my cholesterol been doing over the years?"* (no "plot"/"chart" keyword) → agent emitted a `lab_trend` canvas with 7 datapoints across LDL, HDL, Total, Triglycerides + 12 lab_value citations referenced inline as `[c1][c4][c18][c19]…`. The summary text correctly described the upward LDL drift.

5. **Trend by name**: *"Show me my potassium trend"* → `lab_trend` canvas with 7 K+ datapoints across 2022-01 → 2026-04, all values 4.0–4.2 mmol/L matching the dummies.

6. **Visit summary citations**: *"What did Dr. Smith say about my anxiety?"* → agent called `search_visit_summaries` ("anxiety"), returned 4 hits, agent used `[c3]` and `[c4]` markers to attribute the GAD-7 11 finding to 2023-05-09 and "health anxiety emerging" to 2023-03-14 respectively. All four hits persisted as `visit_summary` citations with full summary text + char ranges for the bubble.

7. **Multi-source narrative**: *"Were my labs normal at my 2022 annual review?"* → agent cited the 2022-11-22 visit summary `[c1]` ("all labs normal"). One visit_summary citation persisted.

8. **Lab citation with bbox**: *"Is my LDL concerning right now?"* → agent called `search_lab_documents`, replied with `"Your most recent LDL was 138 mg/dL, and it was flagged high on the lab report from 2026-04-22 [c1]"`. 4 lab_value citations persisted, all with `fileId / sourcePage / sourceBbox` populated for the fullscreen viewer overlay.

9. **Send-without-text auto-reply**: multipart POST with empty `content` and `labFileId=<lab_09_id>` → user message stored with placeholder text + `attachedLabFileId`, assistant message returned as **"Got it — I've saved your lab. Any questions about it?"** with `tokenCount: 0` (no LLM call). The frontend hides the placeholder text and renders the PDF chip alone for this message — verified via the message DTO shape.

10. **Mid-extraction crash recovery**: covered by the 3 failed CMPs above. Stopped the server, flipped status to `pending`, restarted; `recoverPendingLabExtractions` queried the DB at boot, re-queued the 3 stale rows, and the post-fix extraction service finished them all in under a minute.

**Two production gotchas hit and resolved during Phase 5**

1. **`value numeric(14,4)` rejects `">90"` and `"<5"`** — labs that include eGFR or "less than detection limit" values arrive as comparison strings from the model (which we explicitly ask for in the prompt to preserve fidelity). Fix: `normalizeValueForDb` in the extraction service strips the operator before insert and preserves the original printed form on `raw_test_name` (e.g. `"eGFR (printed as >90)"`). The numeric column stays numeric so plots and aggregations still work.

2. **`plainto_tsquery` AND-joins kitchen-sink agent queries** — first run of "what did Dr. Smith say about my anxiety?" had the agent send a 12-word query (`"anxiety Dr. Smith said anxiety assessment GAD-7 lifestyle SSRI escitalopram sleep worry mindfulness psychology referral"`). Postgres `plainto_tsquery` ANDs the terms, so 0 visit summaries matched. Fix: a `buildOrTsQuery` helper that splits on whitespace, drops stopwords + tokens shorter than 3 chars, and joins with ` | ` (OR) before passing to `to_tsquery`. Also tightened the tool descriptions to instruct the agent to send 1–3 short keywords rather than full sentences.

**Bonus improvement during Phase 5**

`render_lab_trend` now mints a citation per plotted datapoint (in addition to the chart's source-list pills below). The agent receives a `summary` field listing every value with its `[cN]` marker and is told to call them out by citation in the prose. Result: the cholesterol-trend reply now includes 12 inline citations the patient can tap, alongside the same chart + sources list. The system prompt was also tightened with a "DO NOT INVENT CITATION IDs" rule — confirmed working: when search_visit_summaries returned no hits, the agent honestly said "I'm not seeing a searchable hit" rather than fabricating `[c1]`.

**What Phase 5 could NOT verify (interactive Flutter UI)**

Phase 5 verified data flows through the API. The visual/interactive pieces verified only via clean `flutter analyze`:
- PDF chip aspect ratio, page-scroll, expand button
- Citation pill rendering inline in markdown via `MarkdownElementBuilder`
- Citation tap → bottom-sheet bubble (visit summary) or fullscreen viewer with bbox highlight (lab value)
- Send-without-text user-message bubble being hidden under the chip
- Status-poller refreshing the lab-results list while items are pending

These are the natural starting point for whoever runs the app on a device.

**Total spend on Phase 5 (real GPT-5.4 calls)**: ~$0.30 across 10 extractions + the chat scenarios (matches the cost-analysis dev/test bucket). All test data cleaned up after.

---

# Bug Fixes — Lab UI — DONE 2026-05-09

Two real bugs found running on the user's Android emulator (Windows host):

**Bug 1.** Chat → `+` → "Add lab results" → "Choose a PDF or file" silently fails. No backend log, no UI feedback. Profile-side upload works fine. Root cause: `attach_options_sheet.dart:163-165` pops the inner sheet BEFORE awaiting the picker; the captured `WidgetRef` from the disposing `ConsumerWidget` either no-ops or the picker callback lands on a dead binding. Pure Android-lifecycle issue.

**Bug 2.** First-render assistant reply: `[c1]` markers show as plain text, not pills. Sending a second message makes the previous reply's pills clickable. Root cause: `MessageBubble` uses `TypewriterText` (plain text only — no markdown) on the last assistant message; bubble is `StatelessWidget` and never rebuilds when typewriter completes; sits in plain-text-final-frame forever. Sending a second message demotes the message out of "last", `useTypewriter` flips false, the `MarkdownBody` branch runs, pills appear.

## Checklist

- [x] **B1.1** Refactored `AttachOptionsSheet` — sheet is now `StatelessWidget`, pops AFTER picker resolves, exposes `onLabFilePicked(File)` only. No `ref.read` inside the sheet. `rootContext` is passed in for snackbar reach after pop.
- [x] **B1.2** `chat_screen._onLabFilePicked(File)` calls `ref.read(labResultsRepositoryProvider).uploadLabFile(file)` directly. Sets `_isUploadingLab` while in flight, `_attachedLabFileId` / `_attachedLabFilename` on success, snackbar via `mapErrorToMessage` on error.
- [x] **B1.3** `ChatInputBar` accepts `hasAttachment` (default false). `_SendButton.isActive` is now `enabled && (_hasText || hasAttachment)`. Chat screen passes `_hasAttachment` through.
- [ ] **B1.4** Android-emulator verification — *deferred to user*. The user runs the emulator; we don't have direct control. Their next test session will exercise: pick PDF from chat → backend log fires → chip appears → send-empty triggers auto-reply.
- [x] **B2.1** `MessageBubble` is now `StatefulWidget`. Added `_typewriterDone` bool that flips on `TypewriterText.onComplete`, swapping the assistant render path from `TypewriterText` to `MarkdownBody` (the only path that parses `[c1]` pills).
- [ ] **B2.2** Android-emulator verification — *deferred to user*. Their next test session will exercise: fresh anxiety question → typewriter finishes → `[c1]` pills clickable immediately, no second message needed.
- [x] **B3** `flutter analyze` clean (`No issues found! (ran in 13.8s)`); `flutter test` clean (`+1: All tests passed!`).
- [x] **B4** Lessons L9 (Android picker + disposed `ConsumerWidget` ref) and L10 (animation parents must rebuild on completion to swap render branches) appended to `tasks/lessons.md`.
- [x] **B5** This review section.

## Review

**Files changed (4):**
- `fjr-patients-front/lib/features/chat/presentation/widgets/attach_options_sheet.dart` — rewrote: sheet is now a pure picker; `_pickAndDispatch` awaits picker first, pops after, calls `onLabFilePicked(file)` if non-null; `ConsumerWidget` → `StatelessWidget`; no Riverpod inside the sheet; `mapErrorToMessage` import removed; `repository_providers` import removed.
- `fjr-patients-front/lib/features/chat/presentation/screens/chat_screen.dart` — `_onLabFileAttached`/`_setLabUploading` replaced with one `_onLabFilePicked(File)` that runs the upload; added `error_mapper` import; `AttachOptionsSheet` call site updated; `ChatInputBar` now receives `hasAttachment: _hasAttachment`.
- `fjr-patients-front/lib/features/chat/presentation/widgets/chat_input_bar.dart` — added `hasAttachment` prop; `_SendButton.isActive = enabled && (_hasText || hasAttachment)`.
- `fjr-patients-front/lib/features/chat/presentation/widgets/message_bubble.dart` — `StatelessWidget` → `StatefulWidget`; `_typewriterDone` flag flips on `onComplete`; assistant content branch chooses TypewriterText vs MarkdownBody based on `useTypewriter && !_typewriterDone`.

**Why these are root-cause fixes, not patches:**
- Bug 1: the silent failure was a lifecycle race (sheet's `ref` disposed mid-upload). Lifting upload to the chat screen's long-lived `ref` eliminates the race entirely; we don't paper over it with retries or `withData: true` workarounds.
- Bug 2: the typewriter widget renders a structurally different tree than the final markdown render. The fix wires the parent to rebuild on completion, which is what any animation-with-different-final-state needs anyway. Side benefit: bold/lists/headers also "land" correctly after typewriter on this code path.

**Verification status:**
- Static: `flutter analyze` and `flutter test` both clean.
- Dynamic (Android emulator): user runs this. Both fixes are deterministic — first cold reload should show: (a) chip + active send button after picking a PDF in chat; (b) clickable citation pills appearing immediately when the typewriter finishes its reveal on a fresh assistant reply.

**Lessons captured:** L9, L10 (see `tasks/lessons.md`).

Plan reference: `C:\Users\ASUS\.claude\plans\i-want-you-to-zippy-whale.md`
