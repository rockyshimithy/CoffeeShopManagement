# Analyze Report: M5 3D Cafe (pass13)

**Feature**: `specs/006-3d-cafe` | **Phase**: 7 Analyze (reviewer) | **Date**: 2026-12-09
**Status**: Read only cross artifact review. 0 CRITICAL, 0 HIGH, 5 MEDIUM, 3 LOW. The Constitution Principle 3 gate is clear, so `/speckit.implement` is allowed.
**Repo facts verified**: branch `feature/006-3d-cafe`; `tasks.md` complete with T001 to T039 and 39 unticked boxes; clean `git status` at analyze time; no `cafe/` folder exists; `.specify/extensions.yml` does not exist; all 41 requirement ids appear explicitly in `tasks.md`.
**Record note**: `/speckit.analyze` wrote nothing. This saved file is the only record of the phase, as `docs/WORKFLOW.md` requires.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | `tasks.md:L79` (T019), `tasks.md:L148` (T036); `quickstart.md:L163-167` (step 10); `contracts/interaction.md:L53` | T019 and T036 require observing that neither proxy is reachable by Tab on invalid configuration, and T019 cites `quickstart.md` steps 4, 5, and 10. Step 10 checks only the fallback, the hidden canvas, and the missing link. Contract section 2 defines the proxy behavior, but no cited guide step records it. | Add a Tab and Enter check to `quickstart.md` step 10 and to the T035 numbered steps, or narrow T019/T036 to FR-024's three outcomes. |
| U1 | Underspecification | MEDIUM | `spec.md:L128` (FR-014); `contracts/interaction.md:L118`; `plan.md:L202`; `tasks.md:L78` (T018), `L94` (T020), `L130` (T028); `quickstart.md:L80` (step 6) | The machine's hover highlight has no owning task. T028 gives the board a rest and highlighted material, T013 gives the plaque `setHighlight(on)`, but T020 only builds the machine's parts and registers its label. T018 says hover highlight for the secondary objects through `ui.js` without naming the registry interface `pick.js` calls. `quickstart.md` step 6 and T036 both check that the machine highlights. | Add a highlighted state or `setHighlight(on)` to T020, and state in T018 the one highlight interface `pick.js` calls for both secondary objects. |
| G1 | Coverage Gap | MEDIUM | `spec.md:L149` (FR-029), `L175` (SC-008); `contracts/interaction.md:L202`; `tasks.md:L147` (T035), `L149` (T037); `quickstart.md:L114-135` (step 8) | FR-029 and contract section 8 require no console error during the walkthrough, and SC-008 requires the walkthrough to pass on a touch device. Console checks exist only on desktop (T019, T023, T036, quickstart step 9). T035's step list, T037, and quickstart step 8 carry no console check for the touch half. | Add a console check to the touch steps in T035, T037, and `quickstart.md` step 8, or state in FR-029 and contract section 8 that the console requirement covers the desktop run only. |
| U2 | Underspecification | MEDIUM | `spec.md:L168` (SC-001); `tasks.md:L147` (T035), `L148` (T036), `L149` (T037), `L150` (T038); `quickstart.md:L201` | SC-001 defines the test machine as 4 or more CPU cores, 8 GB or more RAM, and integrated graphics. The Environment table in T035 records only CPU model and RAM among hardware fields, and T036/T037/T038 record the same six fields. Core count and graphics type cannot be verified from the record. | Add core count and graphics type columns to the Environment table and record them in T036/T037, or state in SC-001 how CPU model and hardware acceleration state satisfy the machine class definition. |
| I2 | Inconsistency | MEDIUM | `contracts/interaction.md:L200`, `data-model.md:L102`; against `spec.md:L148` (FR-028), `tasks.md:L77` (T017), `L96` (T022), `quickstart.md:L139-142` | Contract section 8 says reduced motion is read live and the data model calls `reducedMotion` live. No task or plan line names `matchMedia` or a change subscription. T017 reads the preference at load, T022 wires a reduced path, and quickstart step 9 reloads to change the setting, so a preference change while the page is open has no defined behavior or owner. | State in T009 and T017/T022 whether `reducedMotion` updates on a `matchMedia` change, then align contract section 8 and `data-model.md` with that choice. |
| I3 | Inconsistency | LOW | `data-model.md:L101`; against `contracts/interaction.md:L91`, `spec.md:L129` (FR-015), `tasks.md:L114` (T025), `L115` (T026) | The data model says `inputMode` is changed by "Pointer lock, first touch, Tab focus". The contract, FR-015, T025, and T026 say POINTER is entered by the first canvas click or a later mouse pointer down. "Pointer lock" names a different event and omits mouse re-entry. | Change that data-model cell to "first canvas click or a later mouse pointer down, first touch `pointerdown`, Tab focus". |
| I4 | Inconsistency | LOW | `spec.md:L155` (FR-032), `quickstart.md:L201-207`, `tasks.md:L147` (T035) | FR-032 and quickstart step 13 call the record a results block, while T035 and T036/T037 call the same artifact a results table. | Use one term in FR-032 or note that both names refer to the same table with columns `Step`, `Device`, `Observed result`, `Pass`. |
| D1 | Duplication | LOW | `tasks.md:L150` (T038), `L151` (T039) | T038 records the combined gzipped `app.js` plus `config.js` size from `npm run build -- --enforce-budget` in `tasks.md`, and T039 runs the same build and records the build size again. The requirement level overlaps (FR-005/FR-030/SC-003, FR-021/FR-022, FR-004/FR-010) are already recorded as deliberate in `checklists/requirements.md`. | Have T039 cite T038's number, or record only the suite count and gate result there. |

No overflow: 8 findings, well under the 50 row cap. IDs use the category initial.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T004, T005 | |
| FR-002 | Yes | T005 | |
| FR-003 | Yes | T011, T012, T020 | |
| FR-004 | Yes | T005, T009, T037 | |
| FR-005 | Yes | T006, T008, T038 | Assert 2 in T008 |
| FR-006 | Yes | T039 | SC-006 grep |
| FR-007 | Yes | T015, T016 | |
| FR-008 | Yes | T024, T025 | |
| FR-009 | Yes | T015 | |
| FR-010 | Yes | T005, T009, T010, T016, T017, T024, T026, T037 | |
| FR-011 | Yes | T005, T018, T026 | See I1 |
| FR-012 | Yes | T020, T021, T023 | |
| FR-013 | Yes | T021, T023 | |
| FR-014 | Yes | T010, T018, T025, T028, T036 | See U1 |
| FR-015 | Yes | T018, T024, T025, T026 | See I3 |
| FR-016 | Yes | T029, T033 | |
| FR-017 | Yes | T007, T031 | Assert 3 in T008 |
| FR-018 | Yes | T010, T029, T030, T032 | |
| FR-019 | Yes | T029, T030, T032 | |
| FR-020 | Yes | T005, T006, T010, T018, T026, T031, T032, T033 | |
| FR-021 | Yes | T009, T013, T014, T018, T025, T039 | |
| FR-022 | Yes | T005, T014, T039 | Recorded as deliberate duplicate of FR-021 |
| FR-023 | Yes | T004, T007, T014 | |
| FR-024 | Yes | T009, T014 | See I1 |
| FR-025 | Yes | T009 | Cap set in contract section 8 |
| FR-026 | Yes | T009 | Reset hook in T022 |
| FR-027 | Yes | T006, T009, T027, T036, T037 | |
| FR-028 | Yes | T017, T022 | See I2 |
| FR-029 | Yes | T019, T023, T036 | See G1 |
| FR-030 | Yes | T004 | |
| FR-031 | Yes | T008, T034 | |
| FR-032 | Yes | T035, T036, T037 | See I4 |
| FR-033 | Yes | T017 | |
| SC-001 | Yes | T035, T038 | See U2 |
| SC-002 | Yes | T004, T035, T038 | See D1 |
| SC-003 | Yes | T035, T036, T038 | |
| SC-004 | Yes | T035, T036 | |
| SC-005 | Yes | T019, T035, T036 | |
| SC-006 | Yes | T035, T039 | |
| SC-007 | Yes | T035, T038 | |
| SC-008 | Yes | T027, T035, T036, T037 | Two device rows; see G1 |

**Constitution Alignment Issues:**

None reach CRITICAL. No requirement or plan element conflicts with a constitution MUST principle.

- Principle 3's analyze gate holds: `tasks.md` has T001 to T039 with 39 unticked boxes, `git status` is clean, the branch is `feature/006-3d-cafe`, and no `cafe/` folder exists. The plan's Constitution Check and `checklists/requirements.md` are present.
- Principle 3 says an unresolved CRITICAL or HIGH finding blocks the next phase. This report has none, so `/speckit.implement` is allowed by the gate.
- Principle 4's type hint MUST has a named path: the `awk` JSDoc check in T003 and T039, the `@param`/`@returns`/`@type` diff review in T039, and Python type hints in T008. The two npm dependencies outside `uv` are justified in the plan's Complexity Tracking and MACRO decision 39.
- Principle 1 and the domain boundary rule are marked N/A with reasons in `plan.md:L86-92`, since the feature adds no Django code and no cross context import.
- Reviewer separation cannot be proved from the repository. No artifact names the builder model, so that part of the gate stays unverified here.

**Unmapped Tasks:**

No unresolved unmapped tasks. T001, T002, and T003 carry no explicit FR or SC id: they map to the baseline gate, MACRO decision 39 and R1, and Principle 4 and R15. T034 maps to FR-031 and R14.

**Metrics:**

- Total Requirements: 41 (33 FR, 8 SC). All 8 SCs need buildable verification work in T035, T038, or T039, so none is excluded as a post launch outcome metric.
- Total Tasks: 39 (T001 to T039)
- Coverage %: 100% (41 of 41 have at least one explicitly citing task)
- Ambiguity Count: 0. No placeholders, and no vague adjective lacks a measurable criterion.
- Duplication Count: 1 (D1, task level). Requirement overlaps recorded as deliberate in `checklists/requirements.md` are excluded.
- Critical Issues Count: 0
- Severity split: 0 CRITICAL, 0 HIGH, 5 MEDIUM, 3 LOW

## Next Actions

No CRITICAL or HIGH issues, so the constitution gate allows `/speckit.implement`. I suggest clearing the five MEDIUM findings first, since I1 and U1 leave builder steps without a named check or owner.

1. Save this report as `specs/006-3d-cafe/reviews/analyze-2026-12-09-pass13.md`. The command writes nothing, so the saved file is the only record, and the Kyaor commits it.
2. Run `/speckit.plan` to adjust `quickstart.md` step 10 (I1), contract section 8 and `data-model.md` (I2, I3), and `plan.md` Traceability for FR-014 (U1).
3. Run `/speckit.tasks` to add the machine highlight state to T020 (U1), the touch console check to T035 and T037 (G1), core count and graphics columns to the Environment table (U2), the Tab check wording in T036 (I1), and to make T039 cite T038's size (D1).
4. Rerun `/speckit.analyze` in a fresh session on a reviewer model after those edits, then run `/speckit.implement`.

## Remediation

Would you like me to suggest concrete remediation edits for the top 5 issues (I1, U1, G1, U2, I2)? No edits are applied automatically.
