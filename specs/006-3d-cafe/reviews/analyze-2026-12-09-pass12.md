# Analyze Report: M5 3D Cafe (pass12)

**Feature**: `specs/006-3d-cafe` | **Phase**: 7 Analyze (reviewer) | **Date**: 2026-12-09
**Status**: Read only cross artifact review. 0 CRITICAL, 0 HIGH, 2 MEDIUM, 2 LOW. The Constitution Principle 3 gate is clear, so `/speckit.implement` is allowed.
**Repo facts verified**: branch `feature/006-3d-cafe`; `tasks.md` complete with T001 to T039 and 39 unticked boxes; clean `git status` at analyze time; no `cafe/` code exists; `.specify/extensions.yml` does not exist; all 41 requirement ids appear explicitly in `tasks.md`.
**Record note**: `/speckit.analyze` wrote nothing. This saved file is the only record of the phase, as `docs/WORKFLOW.md` requires.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | `research.md:L117-120` (R7), `L231-236` (R13); against `spec.md:L129` (FR-015), `L135` (FR-021), `L26` (US1 scenario 4), `tasks.md:L78` (T018), `L114` (T025), `contracts/interaction.md:L92`, `L106`, `L115`, `checklists/requirements.md:L81-84` | The pass 11 fix settled "highlight" as the hover highlight only, and carries the plaque's gaze highlight and address label into TOUCH mode. `research.md` still holds the old wording: R7 says "no hover label, highlight, or hover raycast runs", and R13 says `#label` clears "on touch mode" and "Only secondary objects carry labels". T018 and T025 cite R7 and R13, so a builder following those decisions could suppress the P1 gaze feedback on a phone. | Update R7 to say "no hover label, hover highlight, or hover raycast runs" and state that the plaque's gaze highlight and address label still run in TOUCH. Update R13 to say the single label clears on entering touch mode for hover purposes, then serves gaze feedback again. Keep FR-015, FR-021, T018, T025, and contract sections 4 and 5 as they are. |
| I2 | Inconsistency | MEDIUM | `contracts/interaction.md:L53`, `research.md:L223-224` (R12); against `tasks.md:L55` (T009), `L115` (T026), `L148` (T036), `quickstart.md:L149-151` | Contract section 2 says `#targets` is visible only while it holds focus "and the scene is running", and R12 says the container "is hidden with the rest of the scene when the fallback shows". T009 disables both proxies only in the failed start handler (invalid or missing address). Its WebGL2 false path and the "any other error before the first successful frame" path stop with the fallback visible and leave both proxies enabled, while T026 calls that handler "the single owner of `#targets` on the fallback path" and forbids re-hiding. Tab on those fallback paths would reveal the focus ring beside the fallback text, and Enter or Space has no defined target. T036 checks proxy reachability only for invalid configuration. | Pick one rule and align the files. Either have T009 disable both proxies on every fallback path that leaves `#fallback` visible, or narrow contract section 2 and R12 to say the container simply stays focusable on a WebGL off fallback with no scene action. Add a Tab and Enter check to `quickstart.md` step 9 and T036 so FR-029 (no console error) is observed on that path. |
| U1 | Underspecification | LOW | `tasks.md:L78` (T018), `L115` (T026); `data-model.md:L105`, `L119`; `contracts/interaction.md:L115` | T018 runs the per frame gaze raycast "in every input mode", but FR-021, contract section 5, and T018 itself limit gaze highlight and address label to pointer and touch, and T026 says the focus ring is the only highlight in KEYBOARD. The data model's `gazeTarget` field has no mode gate. What the raycast does in KEYBOARD mode is undefined, so a builder could set `gazeTarget` and apply the gaze feedback there. | State one rule in T018: in KEYBOARD the gaze raycast may run but sets no highlight and no label, with the same reading added to the `shop-plaque` row in `data-model.md` or contract section 5. |
| I3 | Inconsistency | LOW | `contracts/interaction.md:L91`; against `contracts/interaction.md:L106`, `spec.md:L129` (FR-015), `tasks.md:L114` (T025), `L115` (T026) | The Pointer row's "Entered by" cell names only "The first canvas click". FR-015, T025, T026, and the contract's own additional rules say a later mouse pointer down also returns `inputMode` to `POINTER`. The table is incomplete on its own, though the additional rule resolves it. | Add "or a later mouse pointer down" to that cell so the table and the additional rule agree. |

No overflow: 4 findings, well under the 50 row cap. IDs use the category initial and follow artifact order.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T004, T005 | |
| FR-002 | Yes | T005 | |
| FR-003 | Yes | T011, T012, T020 | |
| FR-004 | Yes | T005, T009, T037 | Hint hidden in T005, unhidden in T009. See I2 for the WebGL off fallback |
| FR-005 | Yes | T006, T008, T038 | Assert 2 in T008 |
| FR-006 | Yes | T039 | SC-006 grep |
| FR-007 | Yes | T015, T016 | |
| FR-008 | Yes | T024, T025 | |
| FR-009 | Yes | T015 | |
| FR-010 | Yes | T005, T009, T010, T016, T017, T024, T026 | Hint overlap with FR-004 recorded as deliberate |
| FR-011 | Yes | T005, T018, T026, T033 | See I2 for fallback paths |
| FR-012 | Yes | T020, T021, T023 | |
| FR-013 | Yes | T021, T023 | |
| FR-014 | Yes | T010, T018, T028, T036 | See I1 |
| FR-015 | Yes | T018, T024, T025, T026 | See I1 and I3 |
| FR-016 | Yes | T029, T033 | |
| FR-017 | Yes | T007, T031 | Assert 3 in T008 |
| FR-018 | Yes | T010, T029, T030, T032 | |
| FR-019 | Yes | T029, T030, T032 | |
| FR-020 | Yes | T005, T006, T010, T026, T031, T032, T033 | |
| FR-021 | Yes | T009, T013, T014, T018, T039 | See I1 and U1 |
| FR-022 | Yes | T005, T014, T039 | Overlap with FR-021 recorded as deliberate |
| FR-023 | Yes | T004, T007, T014 | |
| FR-024 | Yes | T009, T014 | |
| FR-025 | Yes | T009 | Cap set in contract section 8 |
| FR-026 | Yes | T009 | Reset hook in T022 |
| FR-027 | Yes | T006, T009, T027, T036, T037 | |
| FR-028 | Yes | T017, T022 | |
| FR-029 | Yes | T019, T023, T036 | See I2 for the untested fallback path |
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

- Principle 3's analyze gate holds: `tasks.md` has T001 to T039 with 39 unticked boxes, `git status` is clean, the branch is `feature/006-3d-cafe`, and no `cafe/` code exists. The plan's Constitution Check and `checklists/requirements.md` are present.
- Principle 3 says an unresolved CRITICAL or HIGH finding blocks the next phase. This report has none, so `/speckit.implement` is allowed by the gate.
- Principle 4's type hint MUST has a named path: the `awk` JSDoc check in T003 and T039, plus the diff review of `@param`, `@returns`, and `@type` in T039. The two npm dependencies outside `uv` are justified in the plan's Complexity Tracking and MACRO decision 39.
- Reviewer separation cannot be proved from the repository. This session's model is `hy4`, but no artifact names the builder model, so that part of the gate stays unverified here.

**Unmapped Tasks:**

None. T001 maps to the baseline and handoff gate, T002 to MACRO decision 39 and R1, T003 to Principle 4 and R15, and T034 to FR-031 and R14.

**Metrics:**

- Total Requirements: 41 (33 FR, 8 SC). All 8 SCs need buildable verification work in T035, T038, or T039, so none is excluded as a post launch outcome metric.
- Total Tasks: 39 (T001 to T039)
- Coverage %: 100% (41 of 41 have at least one task; every FR and SC id is cited explicitly in `tasks.md`)
- Ambiguity Count: 0. No placeholders, and no vague adjective lacks a measurable criterion: "readable" is one recorded manual judgement in T013, "slow device" is the 6x throttle in T036, and the pixel ratio cap is FR-025.
- Duplication Count: 0. FR-004/FR-010, FR-021/FR-022, and FR-005/FR-030/SC-003 overlaps are recorded as deliberate in `checklists/requirements.md`.
- Critical Issues Count: 0
- Severity split: 0 CRITICAL, 0 HIGH, 2 MEDIUM, 2 LOW

## Next Actions

No CRITICAL or HIGH issues, so Kyaor may proceed to `/speckit.implement`. I suggest clearing the two MEDIUM findings first, since I1 is stale wording in decisions that T018 and T025 cite and I2 leaves a fallback path with no defined keyboard behaviour.

1. Save this report as `specs/006-3d-cafe/reviews/analyze-2026-12-09-pass12.md`, following the `reviews/` naming convention. The command writes nothing, so the saved file is the only record, and the Kyaor commits it.
2. Run `/speckit.plan` for I1 and I3: update `research.md` R7 and R13 to FR-015's wording, and add the mouse pointer down re-entry to contract section 4's Pointer row. No spec change is needed.
3. Run `/speckit.tasks` for I2 and U1: settle the `#targets` rule on non-config fallback paths in T009 and T026, add the Tab and Enter check to T036 and `quickstart.md` step 9, and state the KEYBOARD gaze outcome in T018. Update `data-model.md` and `contracts/interaction.md` section 2 with the same choice so the four files move together.
4. Rerun `/speckit.analyze` on a reviewer model in a fresh session after those edits, then run `/speckit.implement`.

## Remediation

Would you like me to suggest concrete remediation edits for the top 3 issues (I1, I2, U1)? No edits are applied automatically.
