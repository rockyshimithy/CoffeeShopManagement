# Analyze Report: M7 Split Frontend Auth: Bearer Tokens and CORS

**Feature**: `specs/007-staff-token-auth`
**Phase**: Analyze, phase 7 in `docs/WORKFLOW.md`, rerun after the first report's fix pass
**Date**: 2026-12-15
**Reviewer model**: `hy4`, fresh session
**Artifacts read**: `spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`,
`research.md`, `data-model.md`, `contracts/api.md`, `quickstart.md`,
`checklists/requirements.md`, `docs/WORKFLOW.md`, `docs/MACRO.md`, `docs/GLOSSARY.md`,
`reviews/analyze-2026-12-15.md`

## Specification Analysis Report

12 findings, 1 HIGH, 0 CRITICAL. The HIGH finding blocks `/speckit.implement` under the
constitution review gate. IDs use detection pass letters A to F.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| A1 | Duplication | LOW | tasks.md:T017, T019 | Both tasks require a parametrized sweep over every protected staff route and over all five public shop routes, in two test files. | Keep the route sweeps in T019 (US5 boundary story) and let T017 assert only the CORS listed origin 401 case, or state the shared sweep once and cross reference it. |
| A2 | Duplication | LOW | spec.md:L150, L152 | FR-007A and FR-007C repeat the same "revoke every family and invalidate old access tokens" rule for two triggers. The checklist records other deliberate overlaps, not this pair. | Optionally merge into one credential change rule with two triggers, keeping FR-007B's pair behavior and FR-007C's reactivation clause. |
| B1 | Ambiguity | MEDIUM | spec.md:L151, L161; data-model.md:L18; tasks.md:T007, T010 | FR-013 sets the absolute lifetime "at sign in", yet FR-007B starts a new family on a self service password change, and data-model.md gives that family a deadline 30 days after `created_at`. No requirement or acceptance scenario says whether that family resets the 30 day clock. | State in FR-013 that the deadline is set when a family is created, and say whether a password change family gets a fresh 30 days. T007's `issue_token_pair` currently implies yes. |
| B2 | Ambiguity | MEDIUM | tasks.md:T020, T021, T022, L19 | T020 says "assert the boundary" but names no test file, and it refers to `REST_FRAMEWORK` settings that live in `src/core/settings.py`, which the task does not name. T021 and T022 promise fixes across `src/` and `tests/` without exact files, against the claim that every task names exact files. | Name the exact files in T020 and say whether "assert" means a test in `tests/test_auth.py` or a read only inspection. Scope T021 and T022 fixes to named files. |
| C1 | Underspecification | MEDIUM | spec.md:L168; tasks.md:T017, T018 | FR-017 forbids a wildcard origin and T017 requires a wildcard value in `CORS_ALLOWED_ORIGINS` to be ignored, but T018 only defines ignoring entries with a nonempty path, query, or fragment. Wildcard rejection rests on the implicit fact that `urlsplit("*")` returns a path. | State an explicit rule in T018: ignore `*` and any entry that is not an exact `scheme://host[:port]` origin. |
| C2 | Underspecification | LOW | spec.md:L149; tasks.md:T007 | FR-007 requires current role, store assignments, and active state on every request, while T007 describes `account_for_access_token` checking only active state and `token_version`. Role and store resolution is implicit in the returned live user. | Say in T007 that the live `User` supplies role and `store_ids` to the permission helpers. T005 already asserts the outcome. |
| D1 | Constitution | MEDIUM | constitution.md Principle 3; docs/WORKFLOW.md "Where the evidence lands"; reviews/analyze-2026-12-15.md | The saved review report describes the earlier artifact snapshot (20 findings, 4 HIGH), and no report existed for this rerun. WORKFLOW fixes the filename as `analyze-YYYY-MM-DD.md`, already used today. | Save this report as the feature record with a suffix or a second dated file, and record which fixes were applied. Analyze itself writes nothing. |
| E1 | Coverage Gap | MEDIUM | spec.md:L203; tasks.md:T005, T012, T014, T017, T022 | SC-006 says "Across the test suite", but token leakage assertions exist only in the auth test files. T017 CORS cases and T022's full suite run have no log assertion. | Add a session scoped `caplog` assertion in `tests/conftest.py`, or narrow SC-006 to the auth test files. |
| F1 | Inconsistency | HIGH | spec.md:L38, L154, L203; tasks.md:T012, T014, T016; contracts/api.md "Routes" | FR-009 and US1 scenario 7 say tokens appear only in three response bodies and the `Authorization` request header, yet T014 and T016 require `refresh_token` in POST request bodies for renewal and sign out, and T012 deliberately excludes request bodies from its leakage assertions. SC-006 confines the same rule to response bodies. | Refine FR-009 and US1 scenario 7 to permit the `refresh_token` field in renewal and sign out request bodies. Keep the bans on URL, query string, logs, and error bodies. This wording conflict blocks implement under the Principle 3 review gate. |
| F2 | Inconsistency | MEDIUM | tasks.md:L190, T021, T022 | The parallel claim calls T021 and T022 "read-only checks" and marks them parallel, but both tasks include fixes to files under `src/` and `tests/`. Two parallel tasks could edit the same `tests/` files. | Reword as verification passes, state that fixes run sequentially, or drop [P] where edits overlap. |
| F3 | Inconsistency | MEDIUM | plan.md:L71; plan.md "Storage"; constitution.md Data Layer | plan.md says "two new columns worth of token state" for a MongoDB feature, while its own Storage section, data-model.md, and the constitution use collections and documents. | Say "two new collections of token state". Wording only, no execution impact. |
| F4 | Inconsistency | LOW | spec.md:L3; plan.md:L3; tasks.md:T001 | plan.md labels `007-staff-token-auth` as a feature directory convention, spec.md still calls it "Feature Branch", and T001 records `git branch --show-current` (repository is on `master`). | Add the same parenthetical to spec.md or relabel the field as the feature directory. |

**Coverage Summary Table:**

SC-001 is excluded as a user outcome metric that needs no buildable work. All other keys have at
least one explicit task.

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T005, T007, T009 | Sign in returns profile plus pair |
| FR-002 | Yes | T005, T009 | Identical refusal message |
| FR-003 | Yes | T005, T010, T012, T013 | Deactivated account refusal |
| FR-004 | Yes | T005, T007, T008 | Bearer `Authorization` header |
| FR-005 | Yes | T005, T008, T017, T019 | Missing, malformed, expired token refusal |
| FR-006 | Yes | T008, T009, T019, T020 | No session cookie on JSON API, admin keeps sessions |
| FR-007 | Yes | T005, T007 | Live user state on every request, see C2 |
| FR-007A | Yes | T005, T010, T011 | Password change cut off |
| FR-007B | Yes | T005, T010, T011 | Self change pair, admin change no pair |
| FR-007C | Yes | T005, T010 | Deactivation revocation and reactivation |
| FR-008 | Yes | T005, T017, T019, T022 | Existing role and store rules unchanged |
| FR-009 | Yes | T005, T012, T014 | Leakage assertions present, wording conflict in F1 |
| FR-010 | Yes | T003, T005, T007, T015 | 15 minute access lifetime, monkeypatch seam |
| FR-011 | Yes | T007, T012, T013, T014 | Single use rotation |
| FR-012 | Yes | T012, T013 | Reuse revokes family |
| FR-013 | Yes | T003, T007, T012, T013 | Fixed 30 day family deadline, see B1 |
| FR-014 | Yes | T012, T013 | Simultaneous renewal race |
| FR-015 | Yes | T015, T016 | Sign out revokes family |
| FR-016 | Yes | T012, T013, T014 | Generic renewal refusal body |
| FR-017 | Yes | T017, T018 | Explicit allowlist, no wildcard, see C1 |
| FR-018 | Yes | T017, T018 | Allow origin and preflight methods |
| FR-019 | Yes | T017, T018 | Unlisted origin gets no permission |
| FR-020 | Yes | T017, T018 | No cross origin credentials |
| FR-021 | Yes | T017 | CORS is not authorization |
| FR-022 | Yes | T017, T018 | Configuration only for second origin |
| FR-023 | Yes | T017, T018 | Exact origin matching |
| FR-024 | Yes | T019, T020 | Admin session sign in kept |
| FR-025 | Yes | T017, T019, T020 | Public shop anonymous |
| FR-026 | Yes | T003, T004, T006, T009 | Sign in throttle 10/min |
| FR-027 | Yes | T003, T004, T012, T014 | Renewal throttle 30/min |
| SC-001 | N/A (excluded) | T023 (manual observation) | User outcome metric; plan.md declares design intent only |
| SC-002 | Yes | T005, T017, T019, T022 | Zero authorization regressions via full suite |
| SC-003 | Yes | T012, T013 | Spent token family revocation |
| SC-004 | Yes | T012, T013 | Absolute deadline never moves |
| SC-005 | Yes | T017, T018 | Allowlist and no credentials header |
| SC-006 | Yes (partial) | T005, T012, T014 | Suite wide scope unmatched, see E1 |
| SC-007 | Yes | T017, T019, T020 | Admin and public shop boundary |
| SC-008 | Yes | T003, T006, T012, T023 | Throttled IP and configurable rates |

**Constitution Alignment Issues:**

- Principle 3 review gate: `tasks.md` is complete (23 tasks), the working tree is clean, and no
  feature code exists yet (`src/core/cors.py` and `src/apps/identity/throttles.py` are absent).
  Phase order holds.
- Principle 3 reviewer separation: this session runs on `hy4` (`PI_MODEL=hy4`) with a fresh
  session file, but no artifact records the builder model. Separation cannot be verified from
  the repository.
- Principle 3: "An unresolved CRITICAL or HIGH finding blocks the next phase." F1 is an
  unresolved HIGH finding, so `/speckit.implement` is blocked until it is fixed and analyze
  runs again.
- Principle 3 report record: see D1. The existing report covers the earlier artifact snapshot.
- Principle 4: T007, T013, and T021 now state the type hint requirement. No gap.
- Principle 2 (Zero YAGNI): FR-007C now covers deactivation revocation, and Complexity Tracking
  justifies the two collections and the exact origin middleware subclass. No unrequired
  abstraction found.
- No conflict found with Principle 1, the domain boundary rule, invariants I1 to I4, or the
  data layer rules.

**Unmapped Tasks:**

T001, T021, T022, and T023 have no FR or SC key. They are quality gate and evidence tasks mapped
to Principle 4 and `docs/WORKFLOW.md`, so they are not orphaned.

**Metrics:**

- Total Requirements: 38 (30 FR, 8 SC)
- Requirements assessed for coverage: 37 (SC-001 excluded as a user outcome metric)
- Total Tasks: 23
- Coverage %: 100 (37 of 37 assessed keys have at least one task)
- Ambiguity Count: 2
- Duplication Count: 2
- Critical Issues Count: 0
- High Issues Count: 1 (F1)
- Total Findings: 12

## Next Actions

Resolve F1 before `/speckit.implement`. No CRITICAL issues exist, but the constitution review
gate blocks the next phase while any HIGH finding stays open.

- F1, B1, A2, F4: `Run /speckit.specify with refinement` to fix the FR-009 transport wording,
  the FR-013 deadline wording, and the branch header.
- F3: `Run /speckit.plan` to replace "columns" with "collections".
- A1, B2, C1, C2, E1, F2: `Run /speckit.tasks` to consolidate the sweeps, name exact files,
  state the wildcard rule, and add suite wide leakage coverage.
- D1: Save this report under `specs/007-staff-token-auth/reviews/` and commit it, Kyaor.
  Analyze stays read only.
- After the fixes, rerun `/speckit.analyze` on a reviewer model in a fresh session, as
  `docs/WORKFLOW.md` requires.

Remediation offer: suggest concrete remediation edits for the top N issues, on request. No
edits are applied automatically by the analyze command.
