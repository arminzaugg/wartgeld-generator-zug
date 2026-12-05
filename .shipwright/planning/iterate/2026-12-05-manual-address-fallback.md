# Iterate Spec: manual-address-fallback

- **Run ID:** iterate-2026-12-05-manual-address-fallback
- **Type:** change
- **Complexity:** medium
- **Status:** implemented

## Goal
The midwife can always finish an invoice, even when the Swiss Post address lookup is down: next to the
lookup she can switch to typing the address by hand (street and number, postcode, town). The Zug postcode
check and the municipality proposal keep working, because they use the locality list shipped with the app.

Interview (2026-12-05): manual entry is **always** offered via a link under the address field, and the
lookup's error/no-result message points to it; manual entry uses **three separate fields**.

## Acceptance Criteria
- [x] AC1 — Under the address field a button `Adresse manuell eingeben` is always shown; clicking it replaces
      the lookup with three fields labelled `Strasse und Nr.`, `PLZ` and `Ort`, and a button
      `Adresse suchen` switches back.
- [x] AC2 — With the lookup stubbed to answer HTTP 500, the midwife enters `Dorfstrasse 3` / `6319` /
      `Allenwinden` by hand: `Zuständige Gemeinde` becomes enabled with Baar (BFS 1701) pre-selected, and
      `Rechnung generieren` produces a PDF that contains `Dorfstrasse 3, 6319 Allenwinden` and the Baar
      administration.
- [x] AC3 — When the lookup fails, the suggestion area says the address search is unavailable and offers a
      `Adresse manuell eingeben` button that opens the manual fields; the `Fehler bei der Adresssuche` toast
      tells her she can enter the address by hand. When the lookup finds nothing, the same button is offered.
- [x] AC4 — A lookup gives up after 9 s (in every browser; longer than the lookup service's own 8 s wait for Swiss
      Post). Only a quick failure (lost connection or HTTP 5xx within 2 s) is retried, once, so the error shows within
      one deadline instead of after three retries; a time-out, a slow failure and a 4xx answer (e.g. 429 rate limit)
      are not retried. Offline, the search fails at once and says it is unreachable.
- [x] AC5 — Manual entry is validated field by field (several messages can show at once): missing street →
      `Adresse ist erforderlich`; missing postcode → `PLZ ist erforderlich`; a postcode that is not 4 digits →
      `Die PLZ hat 4 Ziffern`; a non-Zug postcode (e.g. 8001) → `Diese PLZ liegt nicht im Kanton Zug`; missing town →
      `Ort ist erforderlich`; each message sits under its own manual field and the error summary entry focuses that
      field. Clearing only the street keeps postcode and town. In lookup mode the postcode-missing message now also
      mentions manual entry; the other lookup-mode messages are unchanged.
- [x] AC6 — In manual entry, a municipality chosen by hand survives edits of the street; changing postcode or
      town re-proposes it (same rule as for picked addresses).
- [x] AC7 — `Formular zurücksetzen` clears the manual fields as well.
- [x] AC8 — Manually typed address text is never sent to the address lookup service.
- [x] AC9 — Switching from the lookup to manual entry pre-fills street, postcode and town from the current address
      (a picked one, or a full address typed into the search, which is split so postcode and town are not repeated).
      Switching back to the lookup starts an empty search: the hand-typed address (and its postcode, town and
      municipality) is cleared, so nothing typed by hand can ever reach the lookup. Focus moves to the first field of
      the mode switched to. (Revised after external review: keeping the text would leak it on the next keystroke.)
- [x] AC10 — In manual entry, when the town is not a locality of the typed Zug postcode, a non-blocking hint
      `Ort passt nicht zur PLZ – bitte prüfen` is shown under `Ort`.
- [x] AC11 — The mode switch buttons never submit the form; the suggestion-list button works with mouse and
      keyboard.

**Pre-build AC record (Step 2a):** see `iterate-2026-12-05-manual-address-fallback/ac-declaration.json` — one
changed AC (FR-01.02 lookup-failure line, confirmed by the operator) and five new ACs folded into FR-01.01.

## Spec Impact
- **Classification:** modify
- **ADD:** none (FOLD — manual entry completes the existing invoice entry form; no new product function)
- **MODIFY:** FR-01.01 — the address may be picked from the suggestions **or entered by hand** (street, postcode,
  town); validation messages per manual field. FR-01.02 — a failed or empty lookup offers manual entry; a failing
  lookup is retried at most once.
- **REMOVE:** none

## Out of Scope
- No change to the lookup service (edge script), its rate limits, or the Post API.
- No offline street/house-number validation of a hand-typed street (the postcode decides the municipality; the town
  only gets a non-blocking hint).
- No persistence of the chosen mode across page reloads.
- Privacy/info page text is unchanged (manual entry sends less, not more).

## Design Notes
- Reuses existing `Input`, `Label`, `FieldError`, ghost/link-style `Button`; no new tokens.
- Manual fields: `Strasse und Nr.` full width; `PLZ` (narrow, `inputMode="numeric"`, maxLength 4) + `Ort` on one row
  from `md`, stacked on phones.
- Manual fields sit in a `fieldset` with legend `Adresse`; the street input takes the id `address-input` so the
  label and error-summary link stay valid. Street maxLength 80, town 40, PLZ 4.
- Mode toggle is a text button under the field (same 13 px muted help-text row), so the default lookup flow is
  visually unchanged.

## Affected Boundaries
n/a — no serialized format changes. The form keeps storing `address` (one line, `Street Nr, PLZ Ort`), `plz`, `ort`;
the PDF reads `address` as before. Settings storage is untouched.

## Internal Plan Review (opus-plan-reviewer)
- **Ran:** yes
- **Severity:** high
- **Summary:** Approach sound; three verified issues (unclickable in-list button, switch-back leaks manual text to the lookup, reset vs. cleared street) plus mode location, validation wording, unchecked town, retry predicate.
- **Findings:**
  - completeness/high — in-list button unmounted by document mousedown handler → **fix**: click-outside checks the whole lookup container; test through StreetLookup + E2E.
  - completeness/high — switch-back would POST manual text → **fix**: lookup term stays empty until the first keystroke; E2E asserts no request after switch-back.
  - architecture/high — reset indistinguishable from empty street → **fix**: reset counter used as `key` on the manual fields; empty street keeps PLZ/Ort.
  - architecture/medium — mode in AddressFields invisible to ErrorSummary → **fix**: mode lifted to FormContainer; manual street uses id `address-input`.
  - completeness/medium — mode-unaware else-if validation, stale `ort` error → **fix**: `validateForm(values, { manualAddress })`, field-by-field in manual mode, `ort` in the re-check effect.
  - completeness/medium — town not checked → **fix**: non-blocking hint (AC10).
  - architecture/medium — retry 4xx / test delays → **fix**: retry once only for network/5xx, short retry delay.
  - completeness/medium — buttons default to submit → **fix**: `type="button"` + test.
  - architecture/low — a11y of mode switch → **fix**: fieldset/legend, focus move, button outside live region, per-field describedby.
  - completeness/low — undefined zip wipes ort → **fix**: manual mode always passes strings.
- **Known limitations:** none
- **Status:** 10 fixed

## Internal Architecture Review (architecture-internal-reviewer)
- **Ran:** yes
- **Severity:** low
- **Summary:** Worth building; option A (three fields on the existing address-change rule and bundled locality check) over B; clarify switch-back and do not retry 4xx.
- **Findings:**
  - necessity/low — build it → accepted.
  - smallest-option/low — take A, reuse applyAddressChange → accepted (already planned).
  - completeness/low — switch-back behaviour unspecified → **fix** (AC9).
  - completeness/low — do not retry 4xx/429 → **fix** (AC4).
  - security/low — no length limit on free text into PDF → **fix**: maxLength street 80 / town 40.
  - complexity-cost/low — none → accepted.
- **Known limitations:** none
- **Status:** 3 fixed

## External Plan Review
- **Verdicts:** glm=approve · openai=revise
- **Findings:**
  - openai/security/high — editing retained text after switch-back would send the manual address → **fixed**: switch-back clears the address and starts an empty search (AC9 revised).
  - openai/edge-case/medium — manual draft lost/ambiguous across toggles → **fixed**: manual street is controlled state in `FormContainer`, postcode/town come from the form values; no keyed remount needed; reset clears the street explicitly.
  - openai/risk/medium — stalled request never errors → **fixed**: 6 s request time-out; tests for 500, 429 and time-out.
  - openai/approach/medium + glm/low — work breakdown out of date (retry, ids, AC10 step) → **fixed** in mini-plan.
  - glm/risk/medium — message constants per mode → **fixed**: separate constants; old lookup text grep'd and tests updated.
  - glm/edge-case/medium — toggle round trip untested → **fixed**: component test lookup→manual→lookup→manual.
  - glm/dependency/medium — status must come from the fetch layer → **fixed**: `addressService` throws an error carrying the status (file list).
  - glm/low — focus assertions, locality source named (`isOfferedLocality` in `lib/municipality`), FormContainer row, E2E switch-back no-request → **fixed**.

## Architecture Review
- **Brief:** `.shipwright/planning/iterate/iterate-2026-12-05-manual-address-fallback/architecture_brief.md`
- **Verdicts:** glm=approve · openai=approve
- **Smallest thing that would do (per reviewers):** option A as proposed (glm: relax AC9 to "clear on switch" if it drags — adopted).
- **Findings:** glm/simpler-alternative/low — B saves little and degrades the outage path → accepted, A kept.
- **Reconciliation:** the mini-plan had rejected B for parse fragility and the interview's choice; both reviewers independently reached A. No conflict.

## Code Review Cascade
- **Self-review:** 8/8 pass/n-a; found and fixed: `AbortSignal.timeout` missing on older Safari would have broken every lookup.
- **External code review:** glm=revise · openai=revise → fixed: real deadline via `AbortController` (all browsers), time-outs not retried, deadline tests with a hanging fetch, search→manual re-validation test. Declined (verified): empty error slots (`FieldError` renders nothing without a message); stale string assertions (old texts grep'd, full suite green).
- **Stage 1 spec-reviewer:** PASS (all ACs matched; doc mismatch in the AC-record line fixed).
- **Stage 2 code-reviewer:** PASS, 6 low → all fixed except the optional Escape-on-button nicety: body read covered by the deadline and not retried, redundant line removed, test title, manual summary label `Strasse und Nr.`, real Tab path in E2E, `Zuerst Adresse angeben`.
- **Stage 3 doubt-reviewer:** 1 medium, 2 low → all fixed: full address typed into a failed search is split on switch (no duplicated postcode/town in the PDF); deadline 9 s (> the service's 8 s) and only quick failures retried; offline shows "nicht erreichbar" (`networkMode: 'always'`); clearing the search closes the list. Privacy claim (nothing typed by hand reaches the lookup) could not be disproved.

## Confidence Calibration
- **Boundaries touched:** none serialized; network boundary `/api/address` (client deadline, retry, offline) and the in-memory form state shared with the PDF.
- **Empirical probes run:**
  - Hanging fetch + fake timers: still pending at 8 999 ms, rejects `timedOut` at 9 000 ms; a body that stops arriving also times out.
  - Lookup 502 → 2 calls; 429 → 1 call; offline (`onlineManager`) → "Adresssuche nicht erreichbar", not "nothing found".
  - Request recorder in E2E: zero `/api/address` requests while typing by hand and after switching back.
  - Built site (`E2E_PREVIEW=1`): full invoice from a hand-typed address, PDF bytes contain `(Dorfstrasse 3, 6319 Allenwinden)` and `(Einwohnergemeinde Baar)`.
  - Screenshots desktop/phone of the failure and manual states reviewed by eye.
- **Test Completeness Ledger:**

  | # | Testable behavior | Disposition | Evidence |
  |---|---|---|---|
  | 1 | Toggle swaps search ↔ three fields, no submit, focus moves | tested | FormContainer.manualAddress.test.tsx "swaps the search…" + e2e "with the address search down…" |
  | 2 | Hand-typed address → Baar proposed → PDF address + recipient | tested | e2e/manual-address.spec.ts "an invoice is made from an address typed by hand" |
  | 3 | Failure / no-result states offer manual entry (mouse + keyboard), toast text | tested | StreetLookup.test.tsx "offering manual entry" + e2e "a failed search says so…" |
  | 4 | Retry once only for quick network/5xx; not time-out, slow, 4xx, unreadable | tested | useStreetAutocomplete.test.ts (6 cases) + StreetLookup 502/429 call counts |
  | 5 | 9 s deadline in every browser incl. body read | tested | addressService.test.ts "gives up…", "answer that stops arriving" |
  | 6 | Offline → unreachable message | tested | StreetLookup.test.tsx "device is offline" |
  | 7 | Manual validation per field, several at once; search message mentions manual entry | tested | formValidationService.manual.test.ts (8 cases) |
  | 8 | Summary entries focus manual fields with field names | tested | ErrorSummary.test.tsx + FormContainer.manualAddress "each summary entry focuses its field" |
  | 9 | Municipality kept on street edit, re-proposed on locality change | tested | FormContainer.manualAddress "keeps a hand-chosen municipality…" |
  | 10 | Reset clears the fields, keeps manual mode | tested | FormContainer.manualAddress "clears the three fields…" |
  | 11 | Nothing typed by hand reaches the lookup, incl. after switch-back | tested | FormContainer.manualAddress "starts an empty search…" + e2e "switching back…" |
  | 12 | Pre-fill from picked address and from full typed address (split) | tested | manualAddress.test.ts manualFieldsOf + FormContainer.manualAddress "splits a full address…" |
  | 13 | Town hint for a non-matching town, non-blocking | tested | ManualAddressFields.test.tsx hint cases |
  | 14 | Length limits, ids, fieldset/legend, per-field descriptions | tested | ManualAddressFields.test.tsx |
  | 15 | Clearing the search closes the list | tested | StreetLookup.test.tsx "closes the list when the typed text is cleared" |
  | 16 | Older Safari without AbortSignal.timeout still looks up | covered-by design | replaced by AbortController (no browser API dependency); deadline tests cover it |
  | 17 | Visual fit of the new fields on desktop/phone | untestable | requires-manual-visual-judgment (screenshots reviewed) |

- **Confidence-pattern check:** depth — every review round produced findings (internal plan: 3 high; external code: deadline; doubt: duplicated address), each fixed with a test that failed first; the last round's fixes are covered by new probes, so one more probe was run (full suite + full E2E on the built site, green). Breadth — 17 rows, 0 untested-testable.

## Verification (medium+)
- **Surface:** web
- **Runner command:** `E2E_PREVIEW=1 npx playwright test` (full suite against the built site; 31 passed)
- **Evidence path:** `test-results/e2e-results.json`
