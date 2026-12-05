Goal: Update react-router to 7, hono and @hono/node-server (override to 2.x), minimatch and other transitive packages so npm audit and Dependabot report no open advisories, with no change to how the app behaves.
Reason: GitHub reported 12 open Dependabot alerts (1 high) on main; npm audit showed 15. Low real risk, but open alerts hide new ones.
Reference: Dependabot alerts; supersedes PRs #190 and #214
Affected ACs: FR-01.08.AC01
AC item: {"ac": "FR-01.08.AC01", "confirmed": false, "decided_by": "code", "files": ["package-lock.json", "package.json"], "kind": "unchanged"}
AC decisions: [{"ac": "FR-01.08.AC01", "mode": "auto", "answer": "auto", "kind": "unchanged", "answered_via": "none", "decided_by": "code", "confirmed": false}]
