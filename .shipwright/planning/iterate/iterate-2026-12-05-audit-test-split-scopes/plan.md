Goal: Split the 309-line StreetLookup test file into two files under the 300-line limit without changing any test, and declare the project's own commit scopes (address, pdf, invoice, ui, settings, hosting, triage) for the compliance audit.
Reason: The post-merge compliance audit of PR #228 flagged H1 (oversize test file from PR #227) and G2 (commit scopes address and pdf unknown).
Reference: PR #228 merge audit findings H1 and G2
Affected ACs: FR-01.02.AC02
AC item: {"ac": "FR-01.02.AC02", "confirmed": false, "decided_by": "code", "files": ["audit_config.json", "src/components/StreetLookup/__tests__/StreetLookup.failure.test.tsx", "src/components/StreetLookup/__tests__/StreetLookup.test.tsx", "src/components/StreetLookup/__tests__/streetLookupTestUtils.tsx"], "kind": "unchanged"}
AC decisions: [{"ac": "FR-01.02.AC02", "mode": "auto", "answer": "auto", "kind": "unchanged", "answered_via": "none", "decided_by": "code", "confirmed": false}]
