# Analyze Report: M5 3D Cafe (pass11)

**Feature**: `specs/006-3d-cafe` | **Phase**: 7 Analyze (reviewer) | **Date**: 2026-12-09
**Status**: Read only cross artifact review. 0 CRITICAL, 2 HIGH, 1 MEDIUM, 2 LOW. The two HIGH findings block `/speckit.implement` under constitution Principle 3.
**Repo facts verified**: branch `feature/006-3d-cafe`; `tasks.md` complete with T001 to T039; clean `git status` at analyze time; no `cafe/` code exists; `.specify/extensions.yml` does not exist; all 41 requirement ids appear explicitly in `tasks.md`.
**Record note**: `/speckit.analyze` wrote nothing. This saved file is the only record of the phase, as `docs/WORKFLOW.md` requires.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | HIGH | `spec.md:L112` (FR-004), `L121` (FR-010), `L100` (Edge Cases); `tasks.md:L51` (T005), `L52` (T006), `L55` (T009), `L58` (checkpoint), `L149` (T037); `plan.md:L182` (Phase 2 exit); `contracts/interaction.md` section 2 | FR-004 and FR-010 require the control hint hidden whenever the fallback is shown, and the spec names JavaScript disabled as a fallback case. T005 defines `<p id="hint">` with no `hidden` attribute, T006 calls it a dismissible block, T009 hides it only on paths where the script runs, and the Phase 2 checkpoint expects the hint on a successful boot. No task unhides a hint that starts hidden. So a visitor with JavaScript disabled sees a control hint beside the fallback, or the hint never appears on a working scene. | Make `#hint` hidden in T005's markup, add to T009 the step that unhides it after the first successful frame while leaving it hidden on every fallback path, state the hidden default in T006 and contract section 2, and add a hint check to the JavaScript disabled fallback step in T037 and quickstart step 9. |
| I2 | Inconsistency | HIGH | `spec.md:L129` (FR-015), `L135` (FR-021), `L26` (US1 scenario 4), `L128` (FR-014); `tasks.md:L78` (T018), `L114` (T025), `L73` (T013); `contracts/interaction.md` sections 4 and 5 | FR-021 and US1 scenario 4 require the Plaque to highlight and show its address label while the visitor looks at it. FR-015 bans a "hover label, highlight, or hover raycast" in TOUCH mode, T025 says "no highlight is set, and no label is bound", and contract section 4 gives TOUCH a Highlight value of "None". T018 runs the per frame gaze raycast and switches highlight and label with no mode gate, and contract section 5 lists gaze highlight plus address label for `shop-plaque`. Two MUSTs disagree about the P1 gaze feedback on a touch device. | Pick one rule and align all files. Recommended: state in FR-015, the checklist note, contract section 4, and T025 that only the hover label, hover highlight, and hover raycast are suppressed in TOUCH, while T018's gaze raycast and FR-021's gaze highlight and label still run. Otherwise scope FR-021's gaze clause to POINTER mode and update US1 scenario 4, contract section 5, T013, and T018. |
| I3 | Inconsistency | MEDIUM | `plan.md:L202` (Traceability); `tasks.md:L113` (T024), `L55` (T009), `L130` (T028), `L114` (T025) | The FR-014 and FR-015 home row names only `pick.js` and `ui.js`. T024 switches `inputMode` to TOUCH in `controls.js`, T009 holds `inputMode` in `main.js`, and T028 creates the board's rest and highlighted materials in `board.js`. The FR-019 row was already widened to every owning file, so this row is now the outlier. | Extend the row to `cafe/src/controls.js` (mode entry), `cafe/src/main.js` (runtime `inputMode`), `cafe/src/board.js` (board hover material), `cafe/src/pick.js`, and `cafe/src/ui.js`. |
| U1 | Underspecification | LOW | `tasks.md:L164` (Dependencies), `L54` (T008) | The note says "T008 depends on T007 (the two data files must exist to be read)", but T008's asserts 2 and 3 also read `cafe/src/index.html`, which T005 creates. The linear task order happens to work, so this is a dependency note gap rather than a broken order. | Change the note to "T008 depends on T005 and T007". |
| D1 | Duplication | LOW | `spec.md:L112` (FR-004), `L121` (FR-010) | Both requirements state the same MUST twice: the hint must be hidden whenever the fallback is shown. The checklist notes record other deliberate overlaps but not this one. | Keep the clause in FR-004 and replace FR-010's trailing sentence with a reference, or record the overlap as deliberate in `checklists/requirements.md`. |

No overflow: 5 findings, well under the 50 row cap. IDs use the category initial and follow artifact order.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T004, T005 | |
| FR-002 | Yes | T005 | |
| FR-003 | Yes | T011, T012, T020 | |
| FR-004 | Yes | T005, T009 | See I1 for the JavaScript disabled case |
| FR-005 | Yes | T006, T008, T038 | Assert 2 in T008 |
| FR-006 | Yes | T039 | SC-006 grep |
| FR-007 | Yes | T015, T016 | |
| FR-008 | Yes | T024, T025 | See I2 for the gaze rule on touch |
| FR-009 | Yes | T015 | |
| FR-010 | Yes | T005, T009, T010, T016, T017, T024, T026 | See I1 and D1 |
| FR-011 | Yes | T005, T018, T026 | Services proxy verification deferred to T033 |
| FR-012 | Yes | T020, T021, T023 | |
| FR-013 | Yes | T021, T023 | |
| FR-014 | Yes | T010, T018, T028, T036 | See I2 and I3 |
| FR-015 | Yes | T018, T024, T025, T026 | See I2 and I3 |
| FR-016 | Yes | T029, T033 | |
| FR-017 | Yes | T007, T031 | Assert 3 in T008 |
| FR-018 | Yes | T010, T029, T030, T032 | |
| FR-019 | Yes | T029, T030, T032 | |
| FR-020 | Yes | T005, T006, T010, T026, T031, T032, T033 | |
| FR-021 | Yes | T009, T013, T014, T018, T039 | See I2 |
| FR-022 | Yes | T005, T014, T039 | Overlap with FR-021 recorded as deliberate |
| FR-023 | Yes | T004, T007, T014 | |
| FR-024 | Yes | T009, T014 | |
| FR-025 | Yes | T009 | Cap set in contract section 8 |
| FR-026 | Yes | T009 | Reset hook in T022 |
| FR-027 | Yes | T006, T009, T027, T036, T037 | |
| FR-028 | Yes | T017, T022 | |
| FR-029 | Yes | T019, T023, T036 | |
| FR-030 | Yes | T004 | T038 and T039 record the built output |
| FR-031 | Yes | T008, T034 | |
| FR-032 | Yes | T035, T036, T037 | T038 and T039 fill the SC rows |
| FR-033 | Yes | T017 | Intro cancel input honoured on the next frame |
| SC-001 | Yes | T035, T038 | Environment section holds the six recorded fields |
| SC-002 | Yes | T004, T035, T038 | `app.js` plus `config.js` combined |
| SC-003 | Yes | T035, T036, T038 | |
| SC-004 | Yes | T035, T036 | |
| SC-005 | Yes | T019, T035, T036 | |
| SC-006 | Yes | T035, T039 | |
| SC-007 | Yes | T035, T038 | Stopwatch run in the walkthrough |
| SC-008 | Yes | T027, T035, T036, T037 | Two device rows |

**Constitution Alignment Issues:**

None reach CRITICAL. No requirement or plan element conflicts with a constitution MUST principle.

- Principle 3's analyze gate holds: `tasks.md` has T001 to T039, `git status` is clean, the branch is `feature/006-3d-cafe`, and no `cafe/` code exists. The plan's Constitution Check and `checklists/requirements.md` are present.
- Principle 3 also says an unresolved CRITICAL or HIGH finding blocks the next phase. I1 and I2 are unresolved, so `/speckit.implement` is blocked until both are fixed and analyze is rerun clean.
- Principle 4's type hint MUST has a named verification path: the `awk` JSDoc check in T003 and T039, plus the diff review of `@param`, `@returns`, and `@type` in T039. The two npm dependencies outside `uv` are justified in the plan's Complexity Tracking and MACRO decision 39.
- Reviewer separation (Principle 3) cannot be proved from the repository. The builder model is not recorded in any artifact, so that part of the gate stays unverified here.

**Unmapped Tasks:**

None. T001 maps to the baseline and handoff gate, T002 to MACRO decision 39 and R1, T003 to Principle 4 and R15, and T034 to FR-031 and R14.

**Metrics:**

- Total Requirements: 41 (33 FR, 8 SC). All 8 SCs need buildable verification work in T035, T038, or T039, so none is excluded as a post launch outcome metric.
- Total Tasks: 39 (T001 to T039)
- Coverage %: 100% (41 of 41 have at least one task; every FR and SC id is cited explicitly in `tasks.md`)
- Ambiguity Count: 0. The unqualified "highlight" in FR-015 is counted under Inconsistency I2.
- Duplication Count: 1 (D1). The FR-021/FR-022 and FR-005/FR-030/SC-003 overlaps are recorded as deliberate in `checklists/requirements.md`.
- Critical Issues Count: 0
- Severity split: 0 CRITICAL, 2 HIGH, 1 MEDIUM, 2 LOW

## Next Actions

Two HIGH findings are unresolved, so resolve them before `/speckit.implement`. `docs/WORKFLOW.md` sets the loop as 7 then 6 then 8 when analyze finds gaps.

1. Save this report as `specs/006-3d-cafe/reviews/analyze-2026-12-09-pass11.md`, following the convention already in `reviews/`, and commit it yourself. The command writes nothing, so the saved file is the only record of the phase.
2. Run `/speckit.specify` with refinement for I2: settle whether FR-015's "highlight" means hover highlight only, and align FR-021, US1 scenario 4, and `checklists/requirements.md` with that choice.
3. Run `/speckit.tasks` for I1 and U1: add the hidden default for `#hint` in T005, the unhide step in T009, the JavaScript disabled hint check in T037, and the T005 dependency in the note at `tasks.md:L164`. Add the T025 and T018 wording for I2 and the D1 cleanup.
4. Run `/speckit.plan` for I3: widen the FR-014 and FR-015 Traceability row. Update `contracts/interaction.md` sections 2, 4, and 5 and `quickstart.md` step 9 together with the spec and tasks edits, so the four files move as one.
5. Rerun `/speckit.analyze` on a reviewer model in a fresh session after those edits, then run `/speckit.implement` when the report has 0 CRITICAL and 0 HIGH.

## Remediation

Would you like me to suggest concrete remediation edits for the top 3 issues (I1, I2, I3)? No edits are applied automatically.
