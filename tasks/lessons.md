# Lessons Log

Patterns extracted from corrections during this session. Reviewed at session start.

---

## L1 — When verifying state, query the source-of-truth, not a derived view

**Trigger**: User said "are you sure those are alice's visits? I remember they were in 2023 and 2022" — and was right. A subagent had reported visits at 2024-2025 (from a stale seed file), and a follow-up message even contradicted itself by mentioning both 2022-2023 and 2024-2025.

**Rule**: For questions about runtime state (DB rows, deployed config, current branch behavior), query the runtime — not a seed file, fixture, sample, or earlier agent's summary. Seed files document intent; the DB documents reality. They drift.

**How to apply**:
- For DB-state questions: run `psql` against the configured `POSTGRES_*` env, don't read seed scripts and infer.
- For "is this deployed/configured" questions: query the system, don't read the config file alone.
- For agent reports with a contradiction (two different dates, two different counts): treat the entire report as suspect and re-verify the load-bearing claim directly.
- Self-check: before passing a fact from a subagent into a plan, ask "is this fact about *intended* state or *actual* state?" If actual, verify directly.

**Past consequence**: wrote a plan section anchoring 10 dummy lab dates to fictional 2024-2025 visits. Had to redo the whole anchor table.

---

## L2 — Plan-mode constraints supersede workflow rules

**Trigger**: User passed a workflow document instructing me to write `tasks/todo.md` etc. while plan mode was active. Plan mode only permits editing the plan file.

**Rule**: When two instructions conflict, identify which has the harder constraint. Plan mode's "only edit the plan file" is enforced by the harness; workflow preferences are not. Follow the hard constraint, then satisfy the soft one immediately after the hard constraint lifts.

**How to apply**:
- During plan mode: keep todo/lessons content within the plan file or in conversation, not as side-files.
- The moment plan mode exits: create the side-files as the next action, before any feature work.

---

## L3 — GPT-5 family parameter changes from GPT-4

**Trigger**: First call to `chat.completions.create` against `gpt-5.4` deployment came back with a 400 saying `max_tokens` isn't supported — use `max_completion_tokens`. A second call with `temperature: 0` was rejected too.

**Rule**: When calling GPT-5/GPT-5.X chat completions, use `max_completion_tokens` not `max_tokens`, and don't pass `temperature` (the reasoning model rejects it; defaults are deterministic enough when paired with strict JSON schema response_format).

**Why**: OpenAI deprecated `max_tokens` for the GPT-5 family because the field includes hidden reasoning tokens that don't fit the old "max output text tokens" semantics.

**How to apply**:
- Greenfield code targeting GPT-5: use `max_completion_tokens` from the start, omit `temperature`.
- Migrating GPT-4 code: update both fields together; don't ship a half-migration.
- For deterministic structured output, lean on `response_format: { type: "json_schema", strict: true }` instead of low temperature.

---

## L4 — Don't trust "documented" features for a specific deployment without testing

**Trigger**: The OpenAI docs say chat-completions accepts PDFs as a `file` content block (`{ type: "file", file: { filename, file_data: "data:application/pdf;base64,..." } }`). I wrote the extraction code that way and got a 500 with empty body from Azure OpenAI's gpt-5.4 deployment in Sweden Central. Switched to rendering PDFs to PNGs locally and sending each page as `image_url` — that worked first try.

**Rule**: For any vendor-specific deployment (Azure OpenAI, Bedrock, etc.), prove the request shape works against THAT deployment with the smallest possible test, before building the full pipeline around it. A 500 with no error body usually means the gateway accepted the request but the model server choked on the format — a strong signal to try a known-supported alternative rather than to keep tuning the same shape.

**Why**: Azure OpenAI lags upstream OpenAI features by months and varies by region. Documented features may not work everywhere.

**How to apply**:
- Before committing to a request shape that includes a recently-added content type, send one minimal test through `bun -e` or a script. If it 500s, fall back to the older shape.
- Render-to-image for PDFs is the safe path on chat completions across all deployments.

---

## L5 — postgres-js + Drizzle: don't put JS arrays in raw SQL templates

**Trigger**: `searchVisitSummaries` did `WHERE patient_id = ANY(${recordIds}::uuid[])` inside a `db.execute(sql\`...\`)`. Postgres-js stringified the JS array and the server rejected it with "Array value must start with `{` or dimension information." (SQLSTATE 22P02). The agent's tool call returned an error and the citations array stayed empty.

**Rule**: Inside Drizzle raw `sql` templates, JS arrays don't auto-cast to PG arrays. For `IN (...)` use Drizzle's `inArray(col, arr)`; for everything else, build the array literal yourself (e.g. `sql.raw('{${ids.join(",")}}')` only when ids are trusted). Never paste a JS array next to `::uuid[]` and expect it to work.

**How to apply**:
- For inclusion filters: prefer the query builder + `inArray` and only use `sql\`...\`` fragments for the parts the builder can't express (FTS expressions, `ts_rank` in ORDER BY).
- When you must inline an array literal in raw SQL, format it explicitly as `'{val1,val2}'::uuid[]` and parameterize the literal as a string, not as a JS array.
- Smoke-test new search SQL against real data via `psql` first, then again through the route. The error path is silent — the only signal was an empty citations array on the assistant message.

---

## L6 — LLM citation rules need to be at the TOP of the system prompt and explicit

**Trigger**: First version of citation prompting buried the rule at the end of an agentic-capabilities block. The agent called `search_visit_summaries`, used its hits to write a great answer, and... skipped every `[cN]` marker. Moving the rule to a "CITATION REQUIREMENT (READ FIRST — applies to EVERY reply)" block at the very top of the personalized system prompt, and adding "REQUIRED" to each tool-result instruction, made the model reliably emit markers across both visit and lab queries.

**Rule**: For agent behaviors that must apply to every reply (citation, safety, format), put them at the very top of the system prompt with imperative language. Bury them in the "agentic capabilities" middle section and they get treated as optional.

**How to apply**:
- Format-of-answer rules go above identity/persona text.
- Use "MUST" / "REQUIRED" / "DO NOT" rather than "you may" / "consider".
- Provide one concrete example of the desired output ("Anxiety was first formally assessed on May 9, 2023 [c1]." not "use citations like [c1].").
- Mirror the same wording in any tool-result side-channel instructions — the agent reads both.

---

## L7 — Postgres `plainto_tsquery` AND-joins agent queries; use OR semantics for free-text RAG

**Trigger**: Phase 5 `search_visit_summaries` returned 0 hits when the agent sent a kitchen-sink query: `"anxiety Dr. Smith said anxiety assessment GAD-7 lifestyle SSRI escitalopram sleep worry mindfulness psychology referral"`. Postgres `plainto_tsquery` ANDs all terms; no single visit summary contained all 12.

**Rule**: For free-text RAG over short documents (visit summaries, chunks), don't pass long queries straight into `plainto_tsquery`. Either pre-process to OR-join (`to_tsquery('foo | bar | baz')`) or use `websearch_to_tsquery` and tell the agent OR keywords are supported. Strip stopwords and short tokens before building the query.

**How to apply**:
- Wrap free-text queries in a `buildOrTsQuery()` helper that splits + filters + joins with ` | `.
- Also tighten the tool description so the agent learns to send 1–3 short keywords rather than full sentences. Tool descriptions are read every turn; system-prompt advice is read once per turn — both reinforce the same behavior.

---

## L8 — Numeric DB columns + free-text lab values: normalize at the boundary

**Trigger**: Phase 5 first pass had 3 of 10 lab uploads fail at insert time because `numeric(14,4)` rejects strings like `">90"` (eGFR commonly reports this for normal kidney function). The model correctly preserves the printed form per our prompt; the schema can't accept it as-is.

**Rule**: When an external system (LLM, OCR, data import) feeds free-text values into a numeric DB column, normalize at the service boundary, not in the schema or in queries. Strip operator prefixes (`>`, `<`, `≤`, `≥`), parse range strings to a midpoint or low bound, and preserve the original literal in a sibling text field (we use `raw_test_name`) so the patient still sees what was actually printed.

**How to apply**:
- Any pipeline ingesting medical/scientific values needs a `normalizeValueForDb` step. Don't skip rows — strip operators, attach a "(printed as >90)" suffix to the human-readable label, and keep going.
- Reference ranges have the same issue ("60-120", "<200"). Apply the same normalization.
- If the original printed value matters for downstream display (lab results screen), include it in the raw label so it's never lost.

---

## L9 — Don't capture a `WidgetRef` from a widget that's about to dispose

**Trigger**: Chat-side lab upload silently failed on an Android emulator while the same upload from a long-lived screen (Profile → Lab results) worked fine. Backend never saw the request — no log line. Profile path uses a `ConsumerStatefulWidget` route. Chat path used a transient `ConsumerWidget` bottom sheet; the inner picker tile called `Navigator.of(sheetCtx).pop()` BEFORE awaiting `FilePicker.platform.pickFiles(...)`, then captured `ref` from the now-disposing sheet. On Android, the picker callback raced widget disposal and lost; either `result?.files.single.path` resolved null (silent return) or `ref.read(...)` no-opped on a dead scope.

**Rule**: Never `await` a long-running platform call (file picker, image picker, native dialog) using a `WidgetRef` captured from a widget that's already being unmounted. Pop the modal AFTER the await, or hand the picked value up to a parent that owns its own provider scope.

**Why**: Flutter's `ConsumerWidget` element scope is torn down when the widget is removed from the tree. Riverpod's `ref` becomes a dead handle — operations against it silently no-op rather than throwing. Combined with Android's intent round-trip (which can land on a different binding state than where it left), the entire upload path can fail with zero diagnostic signal.

**How to apply**:
- Modal-bottom-sheet pickers should pop AFTER `pick()` returns, not before. Even if you intend to fire-and-forget, sequence the pop after the await.
- Better: have the sheet RETURN the picked value (`File`, `String`, etc.) via a callback to its parent, and let the parent — which is long-lived — own the upload/state mutation. The sheet's only job is to pick.
- Treat any `await` immediately following `Navigator.pop(sheetCtx)` as a smell. If you see it, either reorder or refactor ownership.
- This bug was lifecycle, not file_picker — `withData: true` would have masked the symptom but not the root cause. Don't paper over with workarounds.

**Past consequence**: User picked a PDF from chat, returned to chat with nothing on screen, "no backend log, no UI feedback" — looked like a network issue or auth bug. Was actually a 4-line ordering mistake.

---

## L10 — Animation widgets that render a different tree from the final state must trigger their parent to rebuild on completion

**Trigger**: Assistant chat replies containing `[c1]`-style citation markers rendered as plain text on first paint. After the user sent a SECOND message, the previous reply's markers became clickable pills retroactively. Cause: `MessageBubble` was a `StatelessWidget`. On the last assistant message it routed through `TypewriterText` (plain `Text` reveal — no markdown, no `CitationInlineSyntax`). When typewriter completed, `onComplete` fired but no rebuild triggered, so the bubble sat in plain-text-final-frame forever. Sending another message demoted the bubble out of "last assistant" and the outer list rebuild flipped `useTypewriter=false`, switching to the `MarkdownBody` path that finally parsed citations.

**Rule**: If an animation widget renders a structurally different tree than its final state (e.g., plain `Text` during reveal vs. `MarkdownBody` with inline syntaxes after), its parent must be a `StatefulWidget` that flips internal state on `onComplete` to swap render branches. Outer list rebuilds are coincidental, not contractual.

**How to apply**:
- The bubble (or whatever wraps the animation) holds a `bool _animationDone`. The animation's `onComplete` calls `setState(() => _animationDone = true)`.
- `_buildContent` checks `useAnimation && !_animationDone` to decide which branch.
- Make the snap acceptable by ensuring the final render's first-paint visual matches the animation's last frame as closely as possible (e.g., font metrics line up). If not, cross-fade.
- Symptom to recognize this class of bug: "X works after a second action" or "X works after I scroll/refocus." That's a passive rebuild masking an absent active one.
