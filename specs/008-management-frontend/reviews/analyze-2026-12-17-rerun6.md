# Specification Analysis Report: M7 Management Platform Frontend

**Saved**: 2026-12-17 | **Feature**: `008-management-frontend` | **Reviewer model**: Hy4

Read only `/speckit.analyze` run on the artifact snapshot at `9c18046`
(`docs(008): resolve analyze rerun 5 LOW findings`). The working tree is clean on
`feature/008-management-frontend`, and `management/`, `design-tokens/`, and
`tests/test_management_frontend.py` do not exist yet, so the constitution gate "analyze before
code" holds. Context loaded: `spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`,
plus `contracts/frontend.md`, `research.md`, `data-model.md`, `quickstart.md`,
`checklists/requirements.md`, `docs/WORKFLOW.md`, `docs/GLOSSARY.md`, and `docs/MACRO.md` for
cross checks. `.specify/extensions.yml` does not exist, so no extension hooks were checked or
run. The analyze command changed no files. At the Kyaor's request, this report was saved
afterwards as the feature record.

Kyaor, the analyze gate found 0 CRITICAL, 0 HIGH, and 100% coverage (59 of 59 requirements map
to at least one task). Two MEDIUM findings remain, both in verification tasks. Constitution
Principle 3 does not block `/speckit.implement`. This was a read only run on `9c18046`.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Coverage Gap | MEDIUM | spec.md:L211 (FR-005), L215 (FR-009); tasks.md:L100 (T020), L102 (T022); contracts/frontend.md:L154, L376-379 | The last refinement added "no manual `Retry` control" for 429 to FR-005, FR-009, and the contract error table. T022 implements it, but no browser test asserts it: T020's two route-intercepted 429 cases check only the API `detail`, stopped retries, and no token or account data, and contract section 7's required coverage omits the rule. | Add "no manual `Retry` control is shown" to both 429 cases in T020 and to the throttling bullet in contract section 7. |
| U1 | Underspecification | MEDIUM | tasks.md:L262 (T043); spec.md:L278 (FR-042), L313 (SC-009); plan.md:L269 | T043 proves the shop and `3d-cafe` are untouched with `git diff --stat <base>..HEAD -- src/apps/shop 3d-cafe`. That compares two commits. At T043 execution the implementation work is uncommitted, so working-tree edits and new untracked files under those paths would not appear. | Add a working-tree check to T043, for example `git status --porcelain -- src/apps/shop 3d-cafe` and `git diff --stat -- src/apps/shop 3d-cafe`, alongside the committed-range check. |

Two findings, well under the 50 row limit. No unresolved placeholders (TODO, TKTK, `???`, `<placeholder>`) and no vague adjectives lacking measurable criteria appear in the three core artifacts. `<base>` in T043 and `<tmp>` in T006 are documented substitutions with resolution instructions. The T008 ID gap is deliberate and recorded in `checklists/requirements.md`, so it is not a finding.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T018, T020 | |
| FR-002 | Yes | T018, T020 | |
| FR-003 | Yes | T014, T020, T021 | |
| FR-004 | Yes | T014, T020, T021 | |
| FR-005 | Yes | T015, T020, T021, T022 | C1 |
| FR-006 | Yes | T014, T020, T021 | |
| FR-007 | Yes | T014, T020, T021, T022 | |
| FR-008 | Yes | T020, T021, T023, T029 | |
| FR-009 | Yes | T018, T020, T021, T022 | C1 |
| FR-010 | Yes | T016, T024, T026 | |
| FR-011 | Yes | T012, T016, T024, T025 | |
| FR-012 | Yes | T012, T024, T025 | |
| FR-013 | Yes | T015, T024, T026 | |
| FR-014 | Yes | T013, T028, T030, T031 | |
| FR-015 | Yes | T006, T010, T041 | |
| FR-016 | Yes | T013, T015 | |
| FR-017 | Yes | T023, T027, T028, T029, T030, T031, T032, T034 | |
| FR-018 | Yes | T011, T036, T037 | |
| FR-019 | Yes | T020, T023 | |
| FR-020 | Yes | T029, T030 | Range `FR-020 to FR-026` |
| FR-021 | Yes | T029, T030 | Range `FR-020 to FR-026` |
| FR-022 | Yes | T029, T030 | Range `FR-020 to FR-026` |
| FR-023 | Yes | T029, T031 | Range `FR-020 to FR-026` |
| FR-024 | Yes | T029, T031 | Range `FR-020 to FR-026` |
| FR-025 | Yes | T029, T032 | Range `FR-020 to FR-026` |
| FR-026 | Yes | T029, T032 | Range `FR-020 to FR-026` |
| FR-027 | Yes | T027, T028 | |
| FR-028 | Yes | T027, T028 | |
| FR-029 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-030 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-031 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-032 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-033 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-034 | Yes | T033, T035 | Range `FR-029 to FR-034` |
| FR-035 | Yes | T036, T037 | |
| FR-036 | Yes | T036, T037 | |
| FR-037 | Yes | T036, T038 | |
| FR-038 | Yes | T036, T037, T038 | |
| FR-039 | Yes | T039, T040 | |
| FR-040 | Yes | T039, T040 | |
| FR-041 | Yes | T002, T004, T006, T009, T041, T043 | |
| FR-042 | Yes | T006, T043 | U1 |
| FR-043 | Yes | T004, T005, T017, T041, T042 | |
| FR-044 | Yes | T004, T005, T006, T041, T042 | |
| FR-045 | Yes | T015, T041 | |
| FR-046 | Yes | T003, T007, T019, T044 | Test-content coverage also lives in T020, T024, T041 |
| SC-001 | Yes | T020, T027, T045 | Outcome criterion |
| SC-002 | Yes | T027, T029, T033, T036, T039, T045 | Buildable: no mocked screen data |
| SC-003 | Yes | T024, T039 | |
| SC-004 | Yes | T027, T033, T036 | |
| SC-005 | Yes | T041 | Buildable: CSP header and meta fallback |
| SC-006 | Yes | T041 | Buildable: origin allowlist |
| SC-007 | Yes | T020 | |
| SC-008 | Yes | T020 | |
| SC-009 | Yes | T041, T043 | Buildable: canonical token file; U1 |
| SC-010 | Yes | T045 | Buildable: deploy artifact |
| SC-011 | Yes | T020 | |
| SC-012 | Yes | T024, T029, T033 | |
| SC-013 | Yes | T044 | Buildable: CI browser suite; zero dev dependencies in artifact checked by T006 |

No SC item is a post-launch business KPI, so all 13 stay in the inventory. Six require buildable work: SC-002, SC-005, SC-006, SC-009, SC-010, SC-013. All six have tasks.

**Constitution Alignment Issues:**

None. Principle 3 holds: `tasks.md` is complete at 44 tasks with phases, dependencies, checkpoints, and explicit FR/SC references, and no production code exists for this feature. Reviewer separation holds: `plan.md:L3` names `deepseek-v4.1-flash` as the builder; this run is Hy4 in a fresh session with the repository as the only shared context. An unresolved CRITICAL or HIGH finding blocks the next phase, and there are none. The review report is part of the feature record, and `docs/WORKFLOW.md:L62-63` says the command writes nothing itself, so the report needs saving after this run. Principle 4 holds through T006's type hints and JSDoc asserts. Complexity Justification holds through the six rows in `plan.md` Complexity Tracking, including `@playwright/test` as a dependency outside `uv`. Invariants I1 to I4 and the data layer query rules are addressed in the Constitution Check table.

**Unmapped Tasks:**

| Task | Reason |
|------|--------|
| T001 | No FR, SC, or story tag. The baseline check follows the `docs/WORKFLOW.md` handoff checklist. |

The other 43 tasks carry explicit requirement references. Phase 1 and Phase 2 omit `[Story]` by the documented convention.

**Metrics:**

- Total Requirements: 59 (46 FR, 13 SC)
- Total Tasks: 44
- Coverage %: 100 (59 of 59 requirements with at least one task)
- Ambiguity Count: 0
- Duplication Count: 0
- Critical Issues Count: 0
- HIGH: 0, MEDIUM: 2, LOW: 0, findings total: 2

## Next Actions

No CRITICAL or HIGH issue blocks `/speckit.implement`. Both MEDIUM findings are verification gaps, so fixing them before implementation is optional but recommended.

1. For C1, manually edit `specs/008-management-frontend/tasks.md:L100` and `specs/008-management-frontend/contracts/frontend.md:L376-379` so the 429 browser cases assert no manual `Retry` control.
2. For U1, manually edit `specs/008-management-frontend/tasks.md:L262` to add a working-tree check to T043.
3. Save this report as `specs/008-management-frontend/reviews/analyze-2026-12-17-rerun6.md`, then review and commit it. `docs/WORKFLOW.md:L62` requires the dated analyze report as the only record. This command is read-only, so it did not create that file.
4. Run `/speckit.implement` on the resulting snapshot.

## Remediation

Would you like me to suggest concrete remediation edits for the top 2 issues? No edits are applied automatically.
