# Analyze Report: M5 3D Cafe (pass7)

**Feature**: `specs/006-3d-cafe` | **Phase**: 7 Analyze (reviewer) | **Date**: 2026-12-09
**Status**: Supersedes `reviews/analyze-2026-12-09-pass6.md`. Read-only cross-artifact review. 0 CRITICAL, 1 HIGH, 9 MEDIUM, 6 LOW. The HIGH finding blocks `/speckit.implement` under constitution Principle 3.
**Artifacts**: `spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`, `contracts/interaction.md`, `quickstart.md`, `checklists/requirements.md`, `.specify/memory/constitution.md`, `docs/WORKFLOW.md`, `docs/MACRO.md`, `docs/GLOSSARY.md`
**Repo facts verified**: branch `feature/006-3d-cafe`; clean `git status`; `tasks.md` complete with T001 to T039; no `cafe/` code exists; CI has `lint` and `tests` jobs; Node v26.13.1 and npm 11.20.0 on this machine; 384 tests in the recorded baseline; MACRO decisions 39 and 40 present; no `.specify/extensions.yml`, so no pre-analyze or after-analyze hooks were checked.

## Specification Analysis Report

Kyaor, this is a read-only review of `specs/006-3d-cafe/spec.md`, `plan.md`, and `tasks.md`. No files were modified by the analysis. All 41 requirements have at least one task. One HIGH finding blocks the next phase.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | HIGH | `spec.md:L57,L63,L122`; `plan.md:L182`; `tasks.md:L113,L115,L117,L169`; `quickstart.md` step 8 | US3's independent test, scenario 3, and FR-011's board clause require tapping the Services board and reading the panel, but the board mesh, activation, and panel rows land in Phase 6 (T028, T029, T031), after Phase 5 (T024 to T027). T027 runs quickstart step 8 at Phase 5, so its board tap, 320 px panel, and both-proxy checks cannot pass. The Dependencies section names only T016 and T018 for US3, and the Phase 5 checkpoint claims the phone visitor can reach the board. | Re-scope US3's independent test to drag look, tap on the machine and plaque, and the Shop proxy; move board tap and Services proxy checks to US4 verification (T033, T036, T037). Or move T028, T029, T031 before Phase 5 and update the plan phase table and Dependencies. Fix `spec.md`, `plan.md`, `tasks.md`, and `quickstart.md` together. |
| I2 | Inconsistency | MEDIUM | `tasks.md:L56` (T009); `contracts/interaction.md` §8; `spec.md:L145` | T009 sets `setPixelRatio(Math.min(devicePixelRatio, 2))` once and handles resize with camera aspect only. Contract §8 requires the pixel ratio to be re-applied on resize. FR-025 has no other implementation task. | Add "re-apply `setPixelRatio` on `resize` and `orientationchange`" to T009. |
| I3 | Inconsistency | MEDIUM | `spec.md:L129`; `tasks.md:L112,L113`; `contracts/interaction.md` §4 | FR-015 says "On touch devices" no hover raycast, highlight, or label. T024 enters TOUCH on a `pointerType: "touch"` event, but T025 gates hover only on `matchMedia("(pointer: coarse)")`. On a hybrid device with a fine pointer plus touch, a touch input enters TOUCH while the coarse gate is false, so hover still runs. | Define detection once. Gate hover off whenever `inputMode` is TOUCH or a touch pointerdown occurs, or scope FR-015 to coarse pointer devices and record hybrid devices as out of scope. |
| I4 | Inconsistency | MEDIUM | `plan.md:L200,L204`; `tasks.md:L131` (T030); `contracts/interaction.md` §6 | The FR-016, FR-018 to FR-020 traceability row names only `board.js`, `ui.js`, and `styles.css`. T030 implements the FR-019 gate in `controls.js`, `pick.js`, and the runtime state in `main.js`. The plan's homes do not match the task's files. | Add `cafe/src/controls.js`, `cafe/src/pick.js`, and `cafe/src/main.js` (runtime state) to the FR-018 to FR-020 home row. |
| U1 | Underspecification | MEDIUM | `tasks.md:L52,L114`; `contracts/interaction.md` §2; `spec.md:L122` | `#targets` is "visually hidden until it holds focus" and "visible only while it holds focus", but no CSS technique is given. `display: none` or `visibility: hidden` would remove the two buttons from the tab order, breaking FR-011 and US3 scenario 4. | Name a technique that keeps the buttons focusable, such as off-screen positioning or clipping, in T006 and T026. |
| U2 | Underspecification | MEDIUM | `tasks.md:L130,L131,L133`; `contracts/interaction.md` §6 | T029 says that on close it "owns the camera ease back to the remembered pose and sets `CLOSED`", without saying when `CLOSED` is set. Contract §6 says CLOSED is entered by any close with movement allowed, and T032 requires a held movement key honoured on the next frame. Setting CLOSED at the end of the return ease would fail T032 and delay FR-018's free camera. | State in T029 that `panelState` becomes `CLOSED` at the close event, before the return ease, and say whether input cancels that ease. |
| C1 | Constitution Alignment | MEDIUM | `.specify/memory/constitution.md` Principle 4; `plan.md:L91,L99-L101`; `tasks.md:L10,L39,L150` | Principle 4 requires basic type hints on all code. The plan marks this PASS with JSDoc on JS exports and Python hints in T008, and correctly states that the `awk` check proves only that a JSDoc block sits above each `export`. No task names the review step that checks annotation accuracy, so the MUST has no named verification path. | In T039, name the diff review that checks `@param`, `@returns`, and `@type` tags, or strengthen the `awk` check to require a type tag. No constitution change is needed. |
| C2 | Constitution Alignment | MEDIUM | `.specify/memory/constitution.md` Principle 4; `plan.md:L44-L45,L57-L60`; `tasks.md:L37,L39` | Principle 4 says local execution and environment consistency are enforced via Docker Compose. The JS build path has no local runtime pin: T001 accepts "22 or newer", the machine runs 26.13.1, and CI uses `node-version: 22`. No `engines`, `.nvmrc`, or compose build service is named. The Complexity Tracking table does justify the two npm dependencies outside `uv`, so this is an environment pin gap, not a dependency conflict. | Pin the Node version in `cafe/package.json` `engines` or a `.nvmrc`, or state in the plan that the CI `setup-node` version is the enforced build runtime. |
| G1 | Coverage Gap | MEDIUM | `spec.md:L169`; `tasks.md:L50,L149,L150`; `quickstart.md` step 2 | SC-002 caps "transferred JavaScript for a cold load" at 250 KiB compressed. T004 enforces and T038 records only gzipped `app.js`. `config.js` is also transferred JavaScript on a cold load, and no task measures it. | State in SC-002 that the budget applies to `app.js`, or add `config.js` to T004's budget calculation and T038's recorded number. |
| G2 | Coverage Gap | MEDIUM | `contracts/interaction.md` §4, §6; `tasks.md:L131` (T030); `spec.md:L133` | Contract §4 says "movement keys, look input, and object activation are ignored" while the panel is open. T030's `isInputBlocked()` gate names only movement keys, activation, and hover highlight. No task assigns skipping pointer-look or touch-drag look, so the FR-019 suspension is partial against the contract. | Add look input to T030's `controls.js` gate, or narrow contract §4 to translation only and record that narrowing as deliberate. |
| I5 | Inconsistency | LOW | `spec.md:L128,L135`; `tasks.md:L77` (T018); `contracts/interaction.md` §5 | FR-014 says "The Plaque is not a secondary object: it reacts to gaze (FR-021)", but FR-021 has no gaze clause. The gaze highlight and label rule lives in US1 scenario 4, contract §5, the data-model registry, and T018. | Add the gaze rule to FR-021 or point FR-014 at US1 scenario 4 and contract §5. |
| I6 | Inconsistency | LOW | `checklists/requirements.md:L38-L40`; `spec.md:L129`; `tasks.md:L113` | The checklist note says "FR-015 does not require hover labels on touch", which is weaker than the current FR-015 prohibition and US3 scenario 2. The note was not updated in the recorded refinement, so the quality gate record disagrees with the spec it validates. | Change the note to say FR-015 forbids hover labels, highlights, and hover raycasts on touch. |
| A1 | Ambiguity | LOW | `spec.md:L153,L170`; `contracts/interaction.md` §1; `tasks.md:L149` | FR-030 and contract §1 say no file other than the four is requested at runtime. SC-003 measures the network tab across the whole walkthrough including the final Plaque navigation, which loads the shop page. FR-005 defines that origin as first party, so the intent is clear but unqualified. | Qualify the four-file rule as "before the outbound navigation" or "from the scene's own origin". |
| A2 | Ambiguity | LOW | `tasks.md:L75,L147`; `spec.md:L135`; `quickstart.md` step 5 | T013 asks for the address "at a size readable from the closest walkable position at the trailer clamp (`z = -3.55`)", and T036 checks legibility, but no numeric criterion for readable is given. | Add a simple criterion, such as a minimum text height in pixels, or state that legibility is one recorded manual judgement per decision 40. |
| A3 | Ambiguity | LOW | `tasks.md:L39` (T003) | The `node --check cafe/dist/app.js` step uses a repo-root relative path while the surrounding steps use `working-directory: cafe`, and only the last `awk` step explicitly names its working directory. | State that the `node --check` step runs at the repository root. |
| D1 | Duplication | LOW | `spec.md:L135,L136`; `checklists/requirements.md:L38-L40` | FR-021 says the Plaque "MUST be the scene's only outbound link"; FR-022 repeats it as "MUST NOT contain a second outbound link". The checklist notes call FR-022 a deliberate limit but do not record the overlap itself, unlike the recorded FR-005 and FR-030 overlap. | Record the overlap as deliberate in the checklist notes, or fold FR-022 into FR-021. |

No overflow: 16 findings, well under the 50 row cap. IDs are stable per category initial and follow artifact order.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T004, T005 | |
| FR-002 | Yes | T005 | |
| FR-003 | Yes | T011, T012, T020 | |
| FR-004 | Yes | T005, T009, T010 | Hint hidden with fallback is consistent |
| FR-005 | Yes | T004, T006, T008 | Assert 2 in T008 |
| FR-006 | Yes | T008, T039 | SC-006 grep in T039 |
| FR-007 | Yes | T015, T016 | |
| FR-008 | Yes | T024, T025 | See I3 |
| FR-009 | Yes | T015 | |
| FR-010 | Yes | T009, T010, T016, T024, T026 | |
| FR-011 | Yes | T005, T010, T018, T026 | Board clause blocked by I1; see U1 |
| FR-012 | Yes | T020, T021, T023 | |
| FR-013 | Yes | T021, T023 | |
| FR-014 | Yes | T010, T018, T028, T036 | See I5 |
| FR-015 | Yes | T018, T025, T027 | See I3, I6 |
| FR-016 | Yes | T029, T033 | See I4 |
| FR-017 | Yes | T007, T008, T031, T033 | |
| FR-018 | Yes | T010, T029, T032, T033 | See U2 |
| FR-019 | Yes | T029, T030, T032, T033 | See G2, I4 |
| FR-020 | Yes | T005, T006, T010, T026, T031, T032 | See I4 |
| FR-021 | Yes | T009, T013, T014, T018, T019, T036 | See I5, A2 |
| FR-022 | Yes | T005, T014, T039 | See D1 |
| FR-023 | Yes | T004, T007, T014, T036 | |
| FR-024 | Yes | T009, T014, T019 | |
| FR-025 | Yes | T009 | Resize clause missing, see I2 |
| FR-026 | Yes | T009, T022, T023 | |
| FR-027 | Yes | T006, T009, T027, T036, T037 | |
| FR-028 | Yes | T017, T022, T036 | |
| FR-029 | Yes | T019, T023, T036 | |
| FR-030 | Yes | T004, T038, T039 | See A1 |
| FR-031 | Yes | T008, T034 | |
| FR-032 | Yes | T035, T036, T037, T038, T039 | |
| FR-033 | Yes | T017, T036 | |
| SC-001 | Yes | T035, T036, T038 | |
| SC-002 | Yes | T004, T038, T039 | See G1 |
| SC-003 | Yes | T036, T038 | See A1 |
| SC-004 | Yes | T036 | |
| SC-005 | Yes | T019, T036 | |
| SC-006 | Yes | T039 | |
| SC-007 | Yes | T038 | |
| SC-008 | Yes | T027, T035, T036, T037, T038 | See I1 |

**Constitution Alignment Issues:**

- C1: Principle 4's type-hint MUST has scoped coverage in the plan, but no named task checks JSDoc annotation accuracy.
- C2: Principle 4's Docker Compose environment-consistency clause is not applied to the Node build path, which has no local version pin.
- No requirement or plan element conflicts with a constitution MUST principle, so no CRITICAL finding arises from the constitution. Principle 3's reviewer separation (different model, fresh session) cannot be verified from the artifacts, since session metadata is outside the artifact set.
- `tasks.md` is complete (T001 to T039), `git status` is clean, the branch is `feature/006-3d-cafe`, and no `cafe/` code exists, so the analyze gate's entry conditions hold.

**Unmapped Tasks:** None. T001 to T003 map to the baseline gate, constitution Principle 4, and MACRO decision 39 plus R15 rather than to an FR. T034 maps to FR-031 and R14.

**Metrics:**

- Total Requirements: 41 (33 FR, 8 SC, all measurement records owned by tasks)
- Total Tasks: 39
- Coverage %: 100% (41 of 41 have at least one task)
- Ambiguity Count: 3
- Duplication Count: 1
- Critical Issues Count: 0
- Severity split: 1 HIGH, 9 MEDIUM, 6 LOW

## Next Actions (corrected order)

One HIGH finding (I1) is unresolved, so resolve it before `/speckit.implement`. Constitution Principle 3 says an unresolved CRITICAL or HIGH finding blocks the next phase.

1. **Save and commit the report.** This file is `specs/006-3d-cafe/reviews/analyze-2026-12-09-pass7.md`, and `reviews/analyze-2026-12-09-pass6.md` is marked superseded. The Kyaor reviews and commits with:
   ```bash
   git add specs/006-3d-cafe/reviews/analyze-2026-12-09-pass7.md specs/006-3d-cafe/reviews/analyze-2026-12-09-pass6.md && git commit -m "docs(006-3d-cafe): record pass7 analyze report" -m "0 CRITICAL, 1 HIGH (I1: US3 board tap tested in Phase 5 before board exists), 9 MEDIUM, 6 LOW. Supersedes analyze-2026-12-09-pass6.md."
   ```
   If the superseded line was skipped, drop its path from `git add`. This is the analyze exit evidence, per `docs/WORKFLOW.md` "Where the evidence lands" and handoff items 2 and 5.
2. **Handoff.** Start a fresh session on the builder model, with the repository as the only shared context and no summary from this session (handoff items 3 and 4, constitution Principle 3).
3. **Tasks phase, `/speckit.tasks` on the builder.** Fix I1 first: re-scope US3's independent test and scenario 3 to objects that exist at P3, and move board tap and Services proxy checks to US4 verification. Update `quickstart.md` step 8, `plan.md` Phase 5 and 6 exits, and the `tasks.md` Dependencies and Phase 5 checkpoint together. Then fix the remaining items: T009 pixel ratio re-apply on resize (I2), T030 look input gate and `contracts/interaction.md` §4 (G2), T029 CLOSED timing (U2), T006 and T026 focus technique (U1), T039 JSDoc accuracy review (C1), a Node pin in `cafe/package.json` or a plan note (C2), `config.js` in the SC-002 budget (G1), `plan.md` traceability homes (I4), `contracts/interaction.md` §6 and FR-015 wording (I3), plus the LOW items I5, I6, A1, A2, A3, D1.
4. **Rerun `/speckit.analyze`** on a reviewer model in a fresh session until it reports 0 CRITICAL and 0 HIGH. Save and commit that report. Constitution Principle 3 says an unresolved HIGH blocks the next phase, and handoff item 6 requires the same review command to rerun after fixes.
5. **Run `/speckit.implement`** on the builder model only after the clean analyze report, then **`/speckit.converge`** on a reviewer model, repeating until it reports Converged.

Ordering note: the analyze command's generic example suggestions (`/speckit.specify` with refinement, `/speckit.plan`) are not mandatory. `docs/WORKFLOW.md` says the loop after a gapped analyze is 7 then 6 then 8, so `tasks.md` is the first artifact to fix. Constitution Principle 3's "unresolved CRITICAL or HIGH finding blocks the next phase" puts the analyze rerun in step 4 before implement.

## Remediation offer

Would you like me to suggest concrete remediation edits for the top 3 issues (I1, U1, G2)? No edits are applied automatically.
