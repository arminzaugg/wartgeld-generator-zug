# Mini-Plan: manual-address-fallback

- **Run ID:** iterate-2026-12-05-manual-address-fallback
- **Spec:** `2026-12-05-manual-address-fallback.md`

## 1. Files to create / modify (revised after internal + external review)
| File | Change |
|---|---|
| `src/features/form/manualAddress.ts` | **new** — `composeManualAddress(street, plz, ort)`, `streetOfAddress(address, plz, ort)` (pre-fill) |
| `src/features/form/components/ManualAddressFields.tsx` | **new** — controlled fieldset (legend `Adresse`): `address-input` (street, max 80), `address-plz` (4, numeric), `address-ort` (max 40), per-field errors, town hint via `isOfferedLocality` (`lib/municipality`) |
| `src/features/form/components/AddressFields.tsx` | edit — renders lookup or manual by `mode` prop; toggle button `type="button"`; focus on switch |
| `src/features/form/components/FormContainer.tsx` | edit — owns `addressMode` + `manualStreet`; switch handlers (pre-fill / clear); reset clears `manualStreet`; passes mode to validation and ErrorSummary; `ort` in re-check effect |
| `src/components/StreetLookup.tsx` | edit — `onManualEntry` prop; click-outside checks whole container; toast description |
| `src/components/StreetLookup/SuggestionsList.tsx` | edit — error + no-result states: button `Adresse manuell eingeben` outside the `role=status` element |
| `src/services/api/addressService.ts` | edit — `AddressLookupError` with `status`; 6 s time-out |
| `src/hooks/useStreetAutocomplete.ts` | edit — retry predicate (once, network/time-out/5xx only), 300 ms delay |
| `src/services/form/formValidationService.ts` | edit — `validateForm(values, { manualAddress })`; per-mode message constants; field-by-field in manual mode |
| `src/features/form/components/ErrorSummary.tsx` | edit — `ort` entry; `plz`/`ort` target `address-plz`/`address-ort` when manual |
| `src/pages/Index.tsx` | none expected (reset already empties the form values) |
| tests: unit/component per file + `e2e/manual-address.spec.ts` (new) | |
| `.shipwright/planning/01-adopted/spec.md` | FR-01.01 / FR-01.02 MODIFY |

## 2. Work breakdown
1. `manualAddress.ts` — unit: compose with/without postcode/town/street; street of a picked address; free text.
2. `addressService` + hook — unit: 500 → retried once then error; 429 → no retry; time-out → error.
3. Validation — unit: every manual message, several at once; lookup messages unchanged except postcode-missing text.
4. `SuggestionsList`/`StreetLookup` — component through `StreetLookup` with userEvent: error and no-result states show the button and clicking it calls `onManualEntry`; toast text.
5. `ManualAddressFields` — component: typing calls the change with strings; town hint for 6319/Zug, none for 6319/Allenwinden; errors described per field.
6. `FormContainer` — component: toggle (no submit, focus), pre-fill from a picked address, switch back clears, round trip, street-only edit keeps hand-chosen municipality, empty street keeps PLZ/Ort and submit shows `Adresse ist erforderlich`, reset clears manual fields and keeps the mode, summary entry focuses the manual field.
7. E2E `manual-address.spec.ts` (lookup stubbed 500): full invoice by hand (AC2); error offers manual entry (AC3, keyboard too); non-Zug postcode refused; no `/api/address` request while typing manually nor after switching back.
8. `spec.md` FR-01.01 / FR-01.02 update.

## 3. Component hierarchy
```
FormContainer
└─ AddressFields (mode, from FormContainer)
   ├─ [lookup] StreetLookup ─ StreetInput, SuggestionsList(onManualEntry)
   ├─ [manual] ManualAddressFields (street / plz / ort inputs + FieldErrors)
   └─ toggle button (Adresse manuell eingeben | Adresse suchen) / help text / FieldError
```
**Revised after internal review:** the mode lives in `FormContainer` (so `ErrorSummary` and validation can see it);
it survives `Formular zurücksetzen` (during an outage she should not have to switch again for every invoice).
Manual street is controlled state in `FormContainer` (postcode/town are the form values), so a reset is never inferred
from an empty street: `handleClear` clears it explicitly. Switching to the lookup clears the address (empty search). The manual street input carries id `address-input`; PLZ/Ort are `address-plz` /
`address-ort`. Manual mode always passes strings (never `undefined`) to `applyAddressChange`.
StreetLookup: click-outside checks the whole container. Lookup errors carry the HTTP status; retry once only for network/5xx, 300 ms delay.

## 4. Data model
None. `FormValues` is unchanged; manual entry writes the same `address` / `plz` / `ort` through the existing
`applyAddressChange`, so the municipality proposal and "keep hand-chosen municipality within the same locality" rule
apply unchanged.

## 5. Test strategy
Vitest unit/component tests per step (tagged `@FR-01.01` / `@FR-01.02`), Playwright E2E with `/api/address`
stubbed to HTTP 500. Full unit suite + the three E2E files at F0/F0.5.

## 6. Alternative approach
**One free-text line parsed into street / postcode / town** (`parseAddressInput` already extracts `6300 Zug`): accept a
typed address when it parses to a 4-digit postcode and town, no new fields. Rejected: the interview chose three
fields; parsing is format-sensitive (missing comma, town with digits) and failures would surface as the confusing
"PLZ fehlt" message the change is meant to remove.
