# Analyze Report: M5 3D Cafe (rerun 2, pass 4)

**Feature**: `specs/006-3d-cafe` | **Phase**: 7 Analyze (reviewer) | **Date**: 2026-12-09
**Status**: Read-only cross-artifact review. 0 CRITICAL, 2 HIGH, 7 MEDIUM, 3 LOW. Supersedes `reviews/analyze-2026-12-09-rerun.md`.
**Artifacts**: spec.md, plan.md, tasks.md, research.md, data-model.md, contracts/interaction.md, quickstart.md, checklists/requirements.md, .specify/memory/constitution.md, docs/WORKFLOW.md

## Specification Analysis Report

Kyaor, this is a read only review of `spec.md`, `plan.md`, and `tasks.md` in `specs/006-3d-cafe/`. No files were modified. Two HIGH findings block `/speckit.implement` under constitution Principle 3.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| A1 | Ambiguity | HIGH | `spec.md:L113,L135,L153,L170`; `plan.md:L67`; `tasks.md:T037` | FR-005 forbids any runtime request to a host other than the scene's own. FR-021 and SC-005 require navigation to the configured shop address. SC-003 expects zero third party requests across one full walkthrough, and that walkthrough ends on the shop page. No artifact defines which hosts count as third party or where the network measurement stops, so SC-003 is untestable as written. | Define third party as any host other than the static site and the configured shop address. State in SC-003 and T037 that the network tab window ends before the final plaque navigation, or that the shop origin is first party. Fix FR-005, SC-003, and T037 together. |
| A2 | Ambiguity | HIGH | `spec.md:L168`; `plan.md:L67`; `tasks.md:T034,T037` | SC-001 sets a 3 second target on a "mid range laptop" but never defines the machine class. T037 measures a 10 Mbit throttle only, and T034's Environment section records Browser, Version, OS, and Hardware acceleration but no CPU, RAM, or machine name. | Name the exact test machine or define the class in SC-001 and add that field to the Environment section. Otherwise drop "mid range" and keep the 3 second and 10 Mbit thresholds with the recorded device fields. |
| C1 | Constitution Alignment | MEDIUM | `plan.md:L91`; `tasks.md:L10,L54,L55-L56,L145-L149`; `.specify/memory/constitution.md` Principle 4 | The plan marks the type hint MUST as PASS and cites T009 to T030 for JSDoc annotations. None of those tasks mentions JSDoc or a type hint check. Only the `tasks.md` preamble states the rule, and no task or CI step verifies it. T008 does require Python type hints. | Add one explicit check, for example in T038 and the `cafe` CI job, that every exported function in `cafe/src/*.js` carries JSDoc types. Or correct the gate evidence to point at the `tasks.md` preamble. |
| D1 | Duplication | LOW | `spec.md:L135,L136` | FR-021 already says the plaque "MUST be the scene's only outbound link". FR-022 repeats that rule as a negative limit. | Fold FR-022 into FR-021 and renumber, or record the overlap as deliberate in `checklists/requirements.md` the way the FR-005 and FR-030 overlap is recorded. |
| G1 | Coverage Gap | MEDIUM | `spec.md:L171`; `tasks.md:T034,T035`; `quickstart.md` step 11 | SC-004 appears only in T034, which assigns the result row to T035. T035 names neither SC-004 nor its two recorded outcomes: a committed default cannot ship unnoticed, and the JavaScript disabled fallback anchor is the one exception. Both survive only as an indirect pointer to quickstart step 11. | Add "SC-004" and both recorded outcomes to T035's description and to the walkthrough results block. |
| I1 | Inconsistency | MEDIUM | `spec.md:L120`; `plan.md:L166,L200` pointing to `data-model.md:L60-L70`; `contracts/interaction.md` §7 | FR-009 says the camera stays in a "12 m by 12 m yard in front of the trailer". The plan's data model puts the trailer footprint inside that yard at `z` in [-6.0, -3.9] and pushes the camera to `z >= -3.55`, so usable depth is 9.55 m and the yard is not entirely in front of the trailer. | Reword FR-009 to "bounded 12 m by 12 m yard with the trailer on its far edge, camera clamped out of the inflated footprint", matching `data-model.md` and contract §7. |
| I2 | Inconsistency | MEDIUM | `tasks.md:T034,T035,T036`; `quickstart.md` step 8 item 4; `spec.md:L57` | T036 puts "keyboard proxies" in the `Touch (320 px)` device column. Quickstart step 8 and the US3 independent test put Tab and Enter proxy checks "On the desktop, with no pointer". T035, the Desktop task, does not list any US3 keyboard steps. | Move keyboard proxy steps to T035's Desktop list, or name the device for that step in the walkthrough. Remove "keyboard proxies" from T036. |
| I3 | Inconsistency | MEDIUM | `plan.md:L197,L200`; `tasks.md:T006,T007,T027,T030`; `spec.md:L131` | Traceability maps FR-016 to FR-020 to `board.js`, `ui.js`, `styles.css`, yet FR-017 names `cafe/src/services.js` as the authoritative copy (T007, T030). It maps FR-025 to FR-027 only to `main.js`, yet T006 and T027 implement FR-027. | Add `cafe/src/services.js` to FR-017's home and `cafe/src/styles.css` to FR-027's home in the traceability table. |
| I4 | Inconsistency (terminology drift) | MEDIUM | `spec.md:L128,L135`; `data-model.md` §The interaction registry; `docs/GLOSSARY.md:L25` | "Secondary objects" is never defined. The data model calls them "interactive objects" in the registry, and FR-021 calls the plaque "the shop entrance", a term absent from the glossary. A builder cannot tell whether the plaque belongs to the pointer hover rule or only the gaze rule. | Define "secondary object" as the board and machine objects under hover, with the plaque under gaze. Use "Plaque" per `docs/GLOSSARY.md` instead of "shop entrance". |
| U1 | Underspecification | MEDIUM | `spec.md:L112,L121,L88-L102`; `plan.md:L177`; `tasks.md:T005,T009,T010`, Phase 2 checkpoint | The hint's state on the fallback path is not defined. FR-010 keeps the hint until the first accepted input, but the fallback is terminal and ignores input (contract §6). The tasks checkpoint says "the fallback plus hint otherwise", the plan exit says "the fallback otherwise", and T009's failed start handler never hides the hint. A movement hint can sit next to fallback text forever. | Pick one rule. Recommended: hide the hint with the fallback. State it in FR-004 or FR-010, T009's failed start handler, and the Phase 2 checkpoint. |
| U2 | Underspecification | LOW | `spec.md:L153`; `tasks.md:T004`; `contracts/interaction.md` §1 | FR-030 lists "a page, its configuration value, and its script assets" (three kinds) and then says "those four" files, never naming `styles.css`. T004 and contract §1 do name all four. | Name the four files in FR-030, or replace "those four" with "the files listed in the interaction contract, section 1". |
| U3 | Underspecification | LOW | `tasks.md:T034,T037,T038` | T034 asks for "an empty results table ... plus nine SC result rows" without saying whether the SC rows are extra rows in that table or a second table. T037 and T038 call them "SC result rows of `walkthrough.md`". | State in T034 that SC rows are appended to the same table, using `Step` values SC-001 to SC-008. |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T004, T005 | |
| FR-002 | Yes | T005 | |
| FR-003 | Yes | T011, T012, T020 | |
| FR-004 | Yes | T005, T009 | Hint state on fallback is U1 |
| FR-005 | Yes | T006 | Also T008 assert 2; see A1 |
| FR-006 | Yes | T038 | |
| FR-007 | Yes | T015, T016 | |
| FR-008 | Yes | T024, T025 | |
| FR-009 | Yes | T015 | See I1 |
| FR-010 | Yes | T005, T010, T016, T024 | See U1 |
| FR-011 | Yes | T005, T018, T026 | |
| FR-012 | Yes | T020, T021, T023 | |
| FR-013 | Yes | T021, T023 | |
| FR-014 | Yes | T010, T013, T018, T028 | See I4 |
| FR-015 | Yes | T018, T025 | |
| FR-016 | Yes | T028, T029, T032 | |
| FR-017 | Yes | T007, T030 | Authoritative file missing from plan traceability, see I3 |
| FR-018 | Yes | T010, T029, T031 | |
| FR-019 | Yes | T029, T031 | |
| FR-020 | Yes | T005, T006, T010, T026, T030, T031, T032 | |
| FR-021 | Yes | T009, T013, T014, T018 | See A1 and I4 |
| FR-022 | Yes | T005, T014, T038 | Duplicate of an FR-021 clause, see D1 |
| FR-023 | Yes | T004, T007, T014 | |
| FR-024 | Yes | T009, T014 | |
| FR-025 | Yes | T009 | |
| FR-026 | Yes | T009 | |
| FR-027 | Yes | T006, T009, T027 | |
| FR-028 | Yes | T017, T022 | |
| FR-029 | Yes | T019, T023, T035 | |
| FR-030 | Yes | T004 | See U2 |
| FR-031 | Yes | T008, T033 | |
| FR-032 | Yes | T034, T035, T036 | |
| FR-033 | Yes | T017 | |
| SC-001 | Yes | T034, T037 | See A2 |
| SC-002 | Yes | T004, T034, T037 | |
| SC-003 | Yes | T034, T037 | See A1 |
| SC-004 | Yes | T034 (T035 by ownership) | Indirect coverage, see G1 |
| SC-005 | Yes | T019, T034 (T035 by ownership) | |
| SC-006 | Yes | T034, T038 | |
| SC-007 | Yes | T034, T037 | |
| SC-008 | Yes | T027, T034, T035, T036 | Device assignment conflict, see I2 |

**Constitution Alignment Issues:**

No constitution conflicts found. Principle 3 requires `analyze` on a complete `tasks.md` before production code, and `git status` is clean, `cafe/` does not exist, and `tests/test_cafe_scene.py` does not exist. C1 is an evidence gap in the plan's Principle 4 PASS claim, not a dilution of a MUST. Principle 3 also says an unresolved CRITICAL or HIGH finding blocks the next phase, so A1 and A2 must be fixed before `/speckit.implement`.

**Unmapped Tasks:**

None needing action. T001 is the only task with no FR or SC id. It is the Phase 1 baseline gate from `plan.md:L176`. T002 and T003 map to decision 39 and R1 or R15. T033 maps to FR-031 and R14.

**Metrics:**

- Total Requirements: 41 (33 FR, 8 SC). All 8 SC counted because each needs a recorded walkthrough result in T034 to T038.
- Total Tasks: 38 (T001 to T038)
- Coverage %: 100% (41 of 41 with at least one task by explicit ID or phrase reference)
- Ambiguity Count: 2
- Duplication Count: 1
- Critical Issues Count: 0
- Findings: 12 total (2 HIGH, 7 MEDIUM, 3 LOW)

## Next Actions

Resolve the 2 HIGH findings before `/speckit.implement`. Constitution Principle 3 and `docs/WORKFLOW.md` put `analyze` at phase 7 and make the review loop 7, then 6, then 8 when the report has gaps.

1. Run `/speckit.specify` with refinement to settle A1 (FR-005, SC-003), A2 (SC-001), I1 (FR-009), I4 (FR-014, FR-021), U1 (FR-004, FR-010), and U2 (FR-030).
2. Run `/speckit.plan` to adjust the Constitution Check gate 4 evidence (C1) and the Traceability rows for FR-017 and FR-027 (I3).
3. Run `/speckit.tasks` to add coverage: SC-004 outcomes in T035 (G1), the keyboard proxy device assignment in T035 and T036 (I2), hint hiding in T009's failed start handler (U1), the SC row placement in T034 (U3), and a JSDoc check (C1).
4. Rerun `/speckit.analyze` on a reviewer model in a fresh session. Save this report as `specs/006-3d-cafe/reviews/analyze-2026-12-09-rerun-2.md`, since `docs/WORKFLOW.md` makes the saved report the only record of the phase.
5. Run `/speckit.implement` only after that report has no CRITICAL or HIGH findings.

Would you like me to suggest concrete remediation edits for the top 3 issues? I will not apply any edits automatically, since this command is read only.
