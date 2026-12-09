Kyaor, this is a read only review of `specs/006-3d-cafe/spec.md`, `plan.md`, and `tasks.md`. No files were modified by the analysis. I found 0 CRITICAL and 1 HIGH finding, so constitution Principle 3 blocks `/speckit.implement` until that HIGH item is fixed.

**Status**: Superseded by `reviews/analyze-2026-12-09-pass7.md`.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | HIGH | `spec.md:L133`; `plan.md:L200`; `tasks.md:L75,L130,L132,L166` | FR-019 (and US4 scenario 4) require movement and activation to stop while the panel is open. No task assigns that edit. `tasks.md:L166` credits T015 "for the input suspension", but T015 has no `panelState` clause. T029 states the gating in `controls.js` and `pick.js` while its file scope is `board.js`. `plan.md:L200` puts FR-019 in `board.js`, `ui.js`, `styles.css`. T031 and T032 only verify the result. | Add an explicit gating task for `controls.js` and `pick.js` (or extend T025 and T029 with those file edits), then correct the dependency note and the FR-019 traceability row. |
| A1 | Ambiguity | MEDIUM | `tasks.md:L39` (T003), `tasks.md:L149` (T038) | Both cite "(Principle 4, C1)", but `C1` is not defined in spec, plan, or tasks. It is a finding ID from earlier reports in `reviews/`, where it means three different things. | Replace with "constitution Principle 4, tasks.md preamble JSDoc rule", or define `C1` once in the artifacts. |
| C1 | Constitution Alignment | MEDIUM | `.specify/memory/constitution.md` Principle 4; `plan.md:L91,L99-L101`; `tasks.md:L10,L39,L53,L149` | Principle 4 requires basic type hints on all code. The only executable check (`awk` in T003 and T038) proves a JSDoc block sits above each `export`, not that annotations carry types. The plan says accuracy rests on review of the diff, and no task verifies type tags on exported functions. | Add a check for `@param`, `@returns`, or `@type` tags on exported bindings, or name the review step that verifies annotation accuracy. No constitution change is needed. |
| U1 | Underspecification | MEDIUM | `tasks.md:L50-L55,L158-L161` | T004 copies `src/index.html`, `src/styles.css`, `src/config.js` from T005, T006, T007. T009 reads `CAFE_CONFIG` from T007. The Dependencies section lists only T002 before T004, T008 after T007, and T009/T010 after T005/T006. T005 to T007 are marked `[P]`, defined as having "no dependency on an incomplete task". The CI note lists only T004 and T009 as Phase 2 prerequisites. | Add notes that T004's build and the T003 CI job need T005 to T007, and that T009 needs `config.js` from T007. |
| A2 | Ambiguity | LOW | `spec.md:L153,L170` | FR-030 says no file other than the four is requested at runtime. SC-003 measures the whole walkthrough including the final Plaque navigation, which loads the shop page. FR-005 makes that origin first party, so the intent is clear but unqualified. | Qualify the four file rule as "before the outbound navigation" or "from the scene's own origin". |
| U2 | Underspecification | LOW | `spec.md:L169`; `tasks.md:L50,L148` | SC-002 caps "transferred JavaScript" at 250 KiB compressed. T004 and T037 measure only gzipped `app.js`. `config.js` is also transferred JavaScript. | State that the budget applies to `app.js`, or include `config.js` in the measurement. |
| U3 | Underspecification | LOW | `spec.md:L135`; `tasks.md:L73`; `quickstart.md:L72-L76` | T013 asks for the address text "at a readable size", with no measurable criterion. FR-021 asks only that the address shows as text. The walkthrough checks that the address appears, not that it is legible. | Add a simple criterion, such as "readable from the closest walkable position", and one observation step. |
| D1 | Duplication | LOW | `spec.md:L135,L136`; `checklists/requirements.md:L38-L40` | FR-022 restates FR-021's "MUST be the scene's only outbound link". The checklist calls FR-022 a deliberate limit but does not record the overlap, unlike the recorded FR-005/FR-030 overlap. | Fold FR-022 into FR-021, or add one sentence to the checklist notes recording the overlap. |
| I2 | Inconsistency | LOW | `spec.md:L130`; `tasks.md:L129` | T028 cites FR-016 for board mesh creation. FR-016 is activation (camera ease and panel opening), which T029 owns. | Cite FR-014 and the board layout in T028; leave FR-016 to T029. |
| I3 | Inconsistency | LOW | `spec.md:L57`; `tasks.md:L108-L109,L114` | The US3 independent test in spec says Tab reaches the "Shop focus proxy". In tasks it says "Tab to the shop plaque and the Services trigger". The 3D plaque has no `tabindex` per T026, so focus lands on `#target-shop`. | Use "Shop focus proxy" and "Services focus proxy" in the tasks independent test. |
| I4 | Inconsistency | LOW | `spec.md:L129,L62`; `tasks.md:L113` | FR-015 says hover labels are "NOT required" on touch, which permits them. US3 scenario 2 requires "no hover labels appear", and T025 forbids hover raycast, highlight, and label on coarse pointers. | Reword FR-015 as a prohibition, or record the stronger scenario as deliberate. |

No overflow: 11 findings, under the 50 row cap.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T004, T005 | |
| FR-002 | Yes | T005 | |
| FR-003 | Yes | T011, T012, T020 | |
| FR-004 | Yes | T005, T009 | |
| FR-005 | Yes | T006 | Assert 2 in T008 enforces it; no explicit id |
| FR-006 | Yes | T038 | SC-006 grep; no-API clause sits in T008 |
| FR-007 | Yes | T015, T016 | |
| FR-008 | Yes | T024, T025 | |
| FR-009 | Yes | T015 | |
| FR-010 | Yes | T005, T009, T010, T016, T024, T026 | |
| FR-011 | Yes | T005, T018, T026 | |
| FR-012 | Yes | T020, T021, T023 | |
| FR-013 | Yes | T021, T023 | |
| FR-014 | Yes | T010, T018, T028, T035 | |
| FR-015 | Yes | T018, T025 | See I4 |
| FR-016 | Yes | T028, T029, T032 | See I2 |
| FR-017 | Yes | T007, T030 | |
| FR-018 | Yes | T010, T029, T031 | |
| FR-019 | Yes | T029, T031 | Verification plus a declaration only; see I1 |
| FR-020 | Yes | T005, T006, T010, T026, T030, T031, T032 | |
| FR-021 | Yes | T009, T013, T014, T018, T038 | See A2, D1, U3 |
| FR-022 | Yes | T005, T014, T038 | See D1 |
| FR-023 | Yes | T004, T007, T014 | |
| FR-024 | Yes | T009, T014 | |
| FR-025 | Yes | T009 | |
| FR-026 | Yes | T009 | |
| FR-027 | Yes | T006, T009, T027, T035, T036 | |
| FR-028 | Yes | T017, T022 | |
| FR-029 | Yes | T019, T023, T035 | |
| FR-030 | Yes | T004 | See A2 |
| FR-031 | Yes | T008, T033 | |
| FR-032 | Yes | T034, T035, T036 | |
| FR-033 | Yes | T017 | |
| SC-001 | Yes | T034, T037 | |
| SC-002 | Yes | T004, T034, T037 | See U2 |
| SC-003 | Yes | T034, T035, T037 | See A2 |
| SC-004 | Yes | T034, T035 | |
| SC-005 | Yes | T019, T034, T035 | |
| SC-006 | Yes | T034, T038 | |
| SC-007 | Yes | T034, T037 | |
| SC-008 | Yes | T027, T034, T035, T036 | |

**Constitution Alignment Issues:**

- No constitution MUST conflict found. C1 is an evidence gap in Principle 4's type hint enforcement, not a dilution of the principle.
- Principle 3's analyze gate is met: `tasks.md` is complete at T001 to T038, `git status` is clean, `cafe/` does not exist, and `tests/test_cafe_scene.py` does not exist.
- Principle 3 says an unresolved CRITICAL or HIGH finding blocks the next phase. I1 is HIGH, so `/speckit.implement` is blocked.
- Reviewer separation cannot be checked from the repository. This session runs `PI_MODEL=hy4` in a fresh session; the builder's model is not recorded in the repo, so Kyaor must confirm the separation.
- Principle 3 makes the report part of the feature record. `docs/WORKFLOW.md` says the command writes nothing itself, so saving this as `specs/006-3d-cafe/reviews/analyze-YYYY-MM-DD.md` is a Kyaor action.
- Gates that pass: Principle 1 is N/A for the static surface (MACRO section 2, decision 39), the domain boundary rule passes with no imports or API calls, Principle 2 passes with two dependencies justified in Complexity Tracking, Principle 4's Python and Ruff scope is covered by T008 and T038, and invariants I1 to I4 plus the Data Layer rules are N/A with no stored data.

**Unmapped Tasks:**

T001, T002, and T003 carry no FR or SC id. They map to `plan.md` Phase 1, decision 39, R1, R15, and constitution Principle 4. T033 cites FR-031 and R14. No unmapped task needs action.

**Metrics:**

- Total Requirements: 41 (33 FR, 8 SC). All 8 SC need a recorded walkthrough result in T034 to T038, so each counts as buildable verification work here.
- Total Tasks: 38 (T001 to T038), with 3 `[P]` markers
- Coverage %: 100% (41 of 41 requirements have at least one task with an explicit FR or SC id)
- Ambiguity Count: 2
- Duplication Count: 1
- Critical Issues Count: 0
- Findings: 11 total (0 CRITICAL, 1 HIGH, 3 MEDIUM, 7 LOW)

## Next Actions

One HIGH finding remains, so resolve I1 before `/speckit.implement`. Constitution Principle 3 blocks the next phase on any unresolved CRITICAL or HIGH finding.

1. Run `/speckit.tasks` with refinement for I1 (add the `panelState` gating task and fix the dependency note), A1 (remove the dangling `C1` reference), U1 (Phase 2 file dependencies), and the wording fixes in I2, I3, I4, U3.
2. Run `/speckit.plan` to correct the FR-019 traceability row at `plan.md:L200` and narrow the gate 4 evidence if you add a type tag check for C1.
3. Run `/speckit.specify` with refinement only if you want A2 (four file rule), U2 (SC-002 measurement scope), or D1 (FR-022 overlap) settled in the spec.
4. Save this report in `specs/006-3d-cafe/reviews/`, then rerun `/speckit.analyze` on a reviewer model to confirm a clean report before `/speckit.implement`.

Would you like me to suggest concrete remediation edits for the top 3 issues (I1, A1, U1)? I will not apply them automatically, since this command is read only.
