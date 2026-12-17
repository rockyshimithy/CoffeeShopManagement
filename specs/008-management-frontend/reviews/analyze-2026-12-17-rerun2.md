# Specification Analysis Report: M7 Management Platform Frontend (rerun 6)

**Saved**: 2026-12-17 | **Feature**: `008-management-frontend` | **Reviewer model**: Hy4

This is the read only `/speckit.analyze` rerun on the artifact snapshot at `314dac1`
(`docs(008): close analyze findings I10, A5, A6, I9, I11, A7`). Context loaded:
`spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`, plus
`contracts/frontend.md`, `research.md`, `quickstart.md`, `data-model.md`,
`checklists/requirements.md`, `docs/WORKFLOW.md`, `docs/GLOSSARY.md`, and `docs/MACRO.md` for
cross checks. The analyze command changed no files. The working tree is clean on
`feature/008-management-frontend`, and `management/`, `design-tokens/`, and
`tests/test_management_frontend.py` do not exist yet, so the constitution gate "analyze before
code" holds. The six earlier reports in `reviews/` were read for comparison and left untouched.
The Kyaor asked for this report to be saved as the feature record.

## Specification Analysis Report

Kyaor, this run is clean on the blocking gates. Every requirement has a task, there are no CRITICAL or HIGH findings, and no constitution conflict. I found 2 MEDIUM gaps in browser test coverage and 4 LOW wording issues.

No files were changed. Context loaded: `spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`, plus `contracts/frontend.md`, `data-model.md`, `quickstart.md`, `research.md`, `checklists/requirements.md`, `docs/WORKFLOW.md`, `docs/GLOSSARY.md`, and `docs/MACRO.md` for cross checks.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Coverage Gap | MEDIUM | spec.md:L38, L215, L315; tasks.md:L101 (T020), L258 (T041); contracts/frontend.md:L368 | FR-009, SC-011, and US1 scenario 8 name a throttled sign-in **or renewal** response. T021 implements the 429 renewal case, but T020 only intercepts a 429 on sign-in. Contract section 7 requires sign-in throttling only. The throttled renewal branch has no browser test. | Add to T020 a route-intercepted 429 on `/api/auth/refresh/` case that asserts the API `detail`, no automatic retry, and no token or account data. Name the case in contract section 7. |
| C2 | Coverage Gap | MEDIUM | spec.md:L33, L210; tasks.md:L101 (T020); contracts/frontend.md:L371 | FR-004 and US1 scenario 3 require session restore on a reload **or a new tab**. T021 implements the new-tab restore path, but contract section 7 and T020 test reload only. US1's Independent Test also omits the new-tab case. | Add a new-tab restore case to T020 and to contract section 7. Add "or reopened in a new tab" to the US1 Independent Test. |
| U1 | Underspecification | LOW | tasks.md:L75 (T012), L79 (T016), L122 (T024), L126 (T025), L236 (T039); data-model.md:L68; contracts/frontend.md:L162 | T012 creates `orders.read` and data-model.md grants it to ADMIN and REGIONAL_MANAGER only. T016 and T025 enumerate capability mapping for `waste.read` and `activity.read` but never name `orders.read` for `#/orders` or the `Orders` link. T024 checks link labels and that a barista never sees Accounts, but no test checks that roles without `orders.read` never see Orders. | Name `orders.read` for `#/orders` in T016 and for the `Orders` link in T025. Add a nav link absence case to T024 or T039. |
| I12 | Inconsistency | LOW | tasks.md:L19, L355, L54, L55, L71 to L76, L82 | The `[P]` definition says a phase's tests first task completes first. Phase 1 and Phase 2 contain `[P]` tasks but have no tests first task. Parallel Opportunities correctly says T002 and T003 can run together and T008 to T013 can run together. | Add "when that phase has one" to the `[P]` definition and the Notes line. |
| I13 | Inconsistency | LOW | tasks.md:L307, L258 (T041), L262 (T042) | Parallel Opportunities says T041 and T042 can run together, but neither carries `[P]`, which is the marker the Format section defines for parallel work in a phase. | Add `[P]` to T041 and T042, or reword the note to say they are independent but not marked parallel. |
| I14 | Inconsistency | LOW | spec.md:L281; tasks.md:L27 to L31 | FR-045 says "login, renewal, and logout send no bearer token". The rest of the spec prose uses "sign in" and "sign out", and tasks.md reserves the code spellings for route identifiers such as `/api/auth/login/`. | Use "sign-in, renewal, and sign-out requests" in FR-045, or name the three routes in backticks. |

No unresolved placeholders (TODO, TKTK, `???`, `<placeholder>`) appear in the three artifacts. No near duplicate requirements remain. Findings stayed within the 50 row limit.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T018, T020 | |
| FR-002 | Yes | T018, T020 | |
| FR-003 | Yes | T014, T020, T021 | |
| FR-004 | Yes | T014, T020, T021 | C2 |
| FR-005 | Yes | T015, T020, T021, T022 | |
| FR-006 | Yes | T014, T020, T021 | |
| FR-007 | Yes | T014, T020, T021, T022 | |
| FR-008 | Yes | T020, T021, T023, T029 | |
| FR-009 | Yes | T018, T020, T021, T022 | C1 |
| FR-010 | Yes | T016, T024, T026 | |
| FR-011 | Yes | T012, T016, T024, T025 | U1 |
| FR-012 | Yes | T012, T024, T025 | |
| FR-013 | Yes | T015, T024, T026 | |
| FR-014 | Yes | T013, T028, T030, T031 | |
| FR-015 | Yes | T006, T010, T041 | |
| FR-016 | Yes | T013, T015 | |
| FR-017 | Yes | T023, T027, T028, T029, T030, T031, T032, T034 | |
| FR-018 | Yes | T011, T037 | |
| FR-019 | Yes | T020, T023 | |
| FR-020 | Yes | T029, T030 | |
| FR-021 | Yes | T029, T030 | |
| FR-022 | Yes | T029, T030 | |
| FR-023 | Yes | T029, T031 | |
| FR-024 | Yes | T029, T031 | |
| FR-025 | Yes | T029, T032 | |
| FR-026 | Yes | T029, T032 | |
| FR-027 | Yes | T027, T028 | |
| FR-028 | Yes | T027, T028 | |
| FR-029 | Yes | T033, T034 | |
| FR-030 | Yes | T033, T034 | |
| FR-031 | Yes | T033, T034 | |
| FR-032 | Yes | T033, T034 | |
| FR-033 | Yes | T033, T034 | |
| FR-034 | Yes | T033, T035 | |
| FR-035 | Yes | T036, T037 | |
| FR-036 | Yes | T036, T037 | |
| FR-037 | Yes | T036, T038 | |
| FR-038 | Yes | T036, T037, T038 | |
| FR-039 | Yes | T039, T040 | |
| FR-040 | Yes | T039, T040 | |
| FR-041 | Yes | T002, T004, T006, T009, T041, T043 | |
| FR-042 | Yes | T006, T043 | |
| FR-043 | Yes | T004, T005, T008, T017, T041, T042 | |
| FR-044 | Yes | T004, T005, T006, T008, T041, T042 | |
| FR-045 | Yes | T015, T041 | I14 |
| FR-046 | Yes | T003, T007, T019, T044 | |
| SC-001 | Yes | T020, T027, T045 | Outcome criterion |
| SC-002 | Yes | T027, T029, T033, T036, T039, T045 | Buildable work: no mocked screen data |
| SC-003 | Yes | T024, T039 | |
| SC-004 | Yes | T027, T033, T036 | |
| SC-005 | Yes | T041 | Buildable work: CSP header and meta fallback |
| SC-006 | Yes | T041 | Buildable work: origin allowlist |
| SC-007 | Yes | T020, T041 | |
| SC-008 | Yes | T020 | |
| SC-009 | Yes | T041, T043 | Buildable work: canonical token file |
| SC-010 | Yes | T045 | Buildable work: deploy artifact and config |
| SC-011 | Yes | T020 | C1 |
| SC-012 | Yes | T024, T029, T033 | U1 |
| SC-013 | Yes | T044 | Buildable work: CI browser suite |

None of the SC items are post launch business KPIs, so all 13 stay in the inventory. Six of them (SC-002, SC-005, SC-006, SC-009, SC-010, SC-013) add buildable verification work. Every task file path in `tasks.md` matches a file in the `plan.md` project structure.

**Constitution Alignment Issues:**

- No CRITICAL conflict with a MUST principle. Principle 3 holds: `tasks.md` has 45 tasks, the working tree is clean on `feature/008-management-frontend`, and `management/`, `design-tokens/`, and `tests/test_management_frontend.py` do not exist yet. Analyze ran before any production code.
- Reviewer separation holds. `plan.md:L3` names `deepseek-v4.1-flash` as the builder. This run is Hy4 in a fresh session with the repository as the only shared context.
- Principle 4 holds. T006 asserts the JSDoc `@param` and `@returns` rule and Python helper type hints. `plan.md:L126` justifies `@playwright/test` under the complexity rule.
- "An unresolved CRITICAL or HIGH finding blocks the next phase" is not triggered. The 2 MEDIUM findings do not formally block `/speckit.implement`.
- The review report is part of the feature record, but this command writes nothing. The Kyaor saves and commits it.

**Unmapped Tasks:**

| Task | Reason |
|------|--------|
| T001 | No FR, SC, or story tag. Setup baseline check justified by the `docs/WORKFLOW.md` handoff checklist. |

The other 44 tasks carry explicit requirement references. Phase 1 and Phase 2 tasks omit `[Story]` by the documented convention.

**Metrics:**

- Total Requirements: 59 (46 FR, 13 SC)
- Total Tasks: 45
- Coverage %: 100 (59 of 59; FR 46 of 46, SC 13 of 13)
- Ambiguity Count: 0
- Duplication Count: 0
- Critical Issues Count: 0
- HIGH: 0, MEDIUM: 2, LOW: 4, findings total: 6

## Next Actions

No CRITICAL or HIGH finding remains, so `/speckit.implement` may proceed. The two MEDIUM findings are missing browser test branches, not missing functionality, but fixing them after code starts means editing `tasks.md` mid implementation.

1. Before `/speckit.implement`, edit `specs/008-management-frontend/tasks.md` T020 to fix C1 and C2. Add the throttled renewal case and the new-tab restore case. Run `/speckit.tasks` with refinement if you want the task file regenerated.
2. Add the same two cases to `specs/008-management-frontend/contracts/frontend.md` section 7, and add "or reopened in a new tab" to the US1 Independent Test in `spec.md` with `/speckit.specify` refinement.
3. Optionally fix U1 by naming `orders.read` in T016 and T025 and adding a nav link absence case. Fix I12, I13, and I14 with small wording edits in `tasks.md` and `spec.md`.
4. Save this report as `specs/008-management-frontend/reviews/analyze-2026-12-17-rerun2.md` and commit it. The agent does not commit or push.

## Remediation

Would you like me to suggest concrete remediation edits for the top 3 issues? No edits are applied automatically.
