Kyaor, this is a read only review of `specs/006-3d-cafe/spec.md`, `plan.md`, and `tasks.md`. No files were modified. The three artifacts are complete, `tasks.md` has T001 to T038, `git status` is clean, and no `cafe/` code exists yet. I found 0 CRITICAL and 0 HIGH findings, so constitution Principle 3 does not block `/speckit.implement`.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| A1 | Ambiguity | MEDIUM | `tasks.md:L39` (T003), `tasks.md:L149` (T038) | Both cite "(Principle 4, C1)", but no spec, plan, or tasks text defines `C1`. In `reviews/`, `C1` means three different findings: a clean tree gate, a Principle 4 scope fix, and the JSDoc evidence gap. The reference does not point to one rule. | Replace `C1` with an explicit reference such as "constitution Principle 4, tasks.md preamble JSDoc rule", or define `C1` once in the artifacts. |
| C1 | Constitution Alignment | MEDIUM | `plan.md:L91,L99-L101`; `tasks.md:L10,L39,L53,L149`; `.specify/memory/constitution.md` Principle 4 | Principle 4 requires basic type hints. The named enforcement (`awk` in T003 and T038) fails only when an `export` line has no JSDoc block above it, so a block with no `@param` or `@returns` types passes. The preamble covers exported functions, but the check covers every export, including the array T007 creates without asking for a JSDoc block. | State in T007 that `services.js` carries a JSDoc block above its export. Either check for type tags, or narrow the plan's claim to "JSDoc block present". No constitution change is needed. |
| G1 | Coverage Gap | MEDIUM | `spec.md:L57,L61,L128`; `tasks.md:T018,T027,T034,T035`; `quickstart.md` step 8 | US3 scenario 1 and FR-014 require desktop hover highlight and label on secondary objects. T018 and T028 implement it, but the US3 independent test, quickstart step 8, T027's checklist, T034's step list, and T035's Desktop list have no hover observation. | Add one desktop hover step (highlight, label, clear on leave) to quickstart step 8, T027 or T035, and T034's step list. |
| G2 | Coverage Gap | MEDIUM | `spec.md:L96,L147`; `tasks.md:T009,T027,T034,T036` | FR-027 and the resize or rotation edge case require the viewport to fill on resize and orientation change. T009 implements both handlers, but verification tasks check only a static portrait viewport at 320 px. No task observes an actual resize or rotation. | Add a resize or rotation observation to T034's step list and to T035 (Desktop) or T036 (Touch (320 px)). |
| G3 | Coverage Gap | MEDIUM | `tasks.md:T034,T035,T037`; `spec.md:L172` | T034 assigns the SC-005 result row to T035, but T035 names only SC-004, SC-008, FR-029, and FR-032 and never records landing on the shop's home page. The SC-005 observation sits in T019 instead. T037 owns the SC-003 network count, but no execution task names the network tab check that produces it. | Add SC-005 and its outcome to T035, and name the network tab observation that feeds T037's SC-003 number. |
| I1 | Inconsistency | MEDIUM | `plan.md:L192`; `tasks.md:T008,T038`; `spec.md:L114,L173` | Traceability says FR-005 and FR-006 are "enforced by assert 2 in `tests/test_cafe_scene.py`". Assert 2 checks request primitives and absolute URLs only. FR-006 (no product names, prices, stock numbers) is checked by the manual SC-006 grep in T038 over `cafe/dist/`. | Split the row: cite assert 2 for FR-005, and SC-006 plus T038 for FR-006. |
| I2 | Inconsistency | MEDIUM | `spec.md:L173`; `tasks.md:T038` | T038 says the grep and file read "confirms no product name, price, or stock number appears". SC-006 says a demo stock count cannot be told apart from a layout value, and that the check uses names and price strings as the signals. | Reword T038 to "confirms no product name or price string appears" and keep SC-006's stock number caveat. |
| U1 | Underspecification | MEDIUM | `tasks.md:L156-L161` (Dependencies), T004, T005 to T007, T009 | T004 copies `src/index.html`, `src/styles.css`, and `src/config.js` from T005, T006, and T007. T009 reads `CAFE_CONFIG` from T007. The dependency list names only T002 before T004, T008 after T007, and T009/T010 after T005/T006. | Add notes that T004's build needs the files from T005 to T007, and T009 needs `config.js` from T007. Also note that T034 precedes T035 to T038. |
| A2 | Ambiguity | LOW | `spec.md:L153,L170`; `contracts/interaction.md` section 1 | FR-030 and contract section 1 say no file other than the four is requested at runtime. SC-003 measures the whole walkthrough including the final Plaque navigation, which requests the shop home page. FR-005 makes that origin first party, so the intent is clear but the wording is unqualified. | Qualify the four file rule as "before the outbound navigation" or "from the scene's own origin". |
| D1 | Duplication | LOW | `spec.md:L135-L136`; `checklists/requirements.md` Notes | FR-022 restates FR-021's "MUST be the scene's only outbound link". The checklist notes call FR-022 a deliberate limit but do not record this overlap as deliberate, unlike the FR-005/FR-030 note. | Fold FR-022 into FR-021, or add one sentence to the checklist notes recording the overlap. |
| I3 | Inconsistency | LOW | `tasks.md:T013,T028`; `spec.md:L128,L130` | T013 cites FR-014 for the plaque, but FR-014 explicitly says "The Plaque is not a secondary object". T028 cites FR-016 for mesh creation, while the ease and panel opening belong to T029. | Correct the citations: T013 to FR-021 and the gaze rule, T028 to FR-014 and the board layout. |
| U2 | Underspecification | LOW | `quickstart.md:L172`; `spec.md:L168`; `tasks.md:T037` | quickstart step 13 tells the SC-001 row to record browser, version, OS, and hardware acceleration, but SC-001 also requires CPU model and RAM. T037 covers all six fields through the Environment section. | Add CPU model and RAM to the quickstart step 13 row. |
| U3 | Underspecification | LOW | `spec.md:L169`; `tasks.md:T004,T037` | SC-002 caps "transferred JavaScript" at 250 KiB compressed, while T004 and T037 enforce and record the gzipped size of `app.js` only. `config.js` is also transferred JavaScript. | State that the budget applies to `app.js`, or include `config.js` in the measurement. |

No overflow: 13 findings, well under the 50 row cap.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T004, T005 | |
| FR-002 | Yes | T005 | |
| FR-003 | Yes | T011, T012, T020 | |
| FR-004 | Yes | T005, T009 | Hint hidden with fallback is now consistent |
| FR-005 | Yes | T006, T008 | Assert 2; see I1 |
| FR-006 | Yes | T038 | Manual SC-006 grep, not assert 2; see I1, I2 |
| FR-007 | Yes | T015, T016 | |
| FR-008 | Yes | T024, T025 | |
| FR-009 | Yes | T015 | |
| FR-010 | Yes | T005, T009, T010, T016, T024, T026 | |
| FR-011 | Yes | T005, T018, T026 | |
| FR-012 | Yes | T020, T021, T023 | |
| FR-013 | Yes | T021, T023 | |
| FR-014 | Yes | T010, T013, T018, T028 | Implementation only, no observation task; see G1, I3 |
| FR-015 | Yes | T018, T025 | |
| FR-016 | Yes | T028, T029, T032 | |
| FR-017 | Yes | T007, T030 | |
| FR-018 | Yes | T010, T029, T031 | |
| FR-019 | Yes | T029, T031 | |
| FR-020 | Yes | T005, T006, T010, T026, T030, T031, T032 | |
| FR-021 | Yes | T009, T013, T014, T018 | See A2, I3 |
| FR-022 | Yes | T005, T014, T038 | Duplicates an FR-021 clause; see D1 |
| FR-023 | Yes | T004, T007, T014 | |
| FR-024 | Yes | T009, T014 | |
| FR-025 | Yes | T009 | |
| FR-026 | Yes | T009 | |
| FR-027 | Yes | T006, T009, T027 | Dynamic clause unverified; see G2 |
| FR-028 | Yes | T017, T022 | |
| FR-029 | Yes | T019, T023, T035 | |
| FR-030 | Yes | T004 | See A2 |
| FR-031 | Yes | T008, T033 | |
| FR-032 | Yes | T034, T035, T036 | |
| FR-033 | Yes | T017 | |
| SC-001 | Yes | T034, T037 | Machine class now defined; see U2 |
| SC-002 | Yes | T004, T034, T037 | See U3 |
| SC-003 | Yes | T034, T037 | First party now defined; see A2, G3 |
| SC-004 | Yes | T034, T035 | Both recorded outcomes now in T035 |
| SC-005 | Yes | T019, T034, T035 | Row ownership unclear; see G3 |
| SC-006 | Yes | T034, T038 | See I2 |
| SC-007 | Yes | T034, T037 | |
| SC-008 | Yes | T027, T034, T035, T036 | Two device rows now defined |

**Constitution Alignment Issues:**

- C1 is an evidence gap in the plan's Principle 4 PASS claim, not a dilution of a MUST. The `awk` gate exists now, but it checks block presence rather than type hints, and T007 does not ask for a JSDoc block on its exported array.
- Principle 3's analyze gate is met: `tasks.md` is complete, the tree is clean, and no production code exists. Principle 3 also requires the review on a different model in a fresh session. This session runs `PI_MODEL=hy4`; the builder's model is not visible from the repository, so Kyaor must confirm that separation.
- Principle 3 makes the report part of the feature record, and `docs/WORKFLOW.md` says the command writes nothing. Saving this report as `specs/006-3d-cafe/reviews/analyze-YYYY-MM-DD.md` is a Kyaor action.
- Gates that pass: Principle 1 is N/A for the static surface (MACRO section 2, decision 39), the domain boundary rule passes with no imports or API calls, Principle 2 passes with two dependencies justified in Complexity Tracking, Principle 4's Python and Ruff scope is covered by T008 and T038, and invariants I1 to I4 plus the Data Layer rules are N/A with no stored data.

**Unmapped Tasks:**

T001, T002, and T003 carry no FR or SC id. They map to `plan.md` Phase 1 (baseline, package and lockfile, CI job), decision 39, R1, and R15. T033 maps to FR-031 and R14 even though it names only FR-031. No unmapped task needs action.

**Metrics:**

- Total Requirements: 41 (33 FR, 8 SC). All 8 SC need a recorded walkthrough result in T034 to T038, so each counts as buildable verification work here.
- Total Tasks: 38 (T001 to T038), with 3 `[P]` markers
- Coverage %: 100% (41 of 41 requirements have at least one task with an explicit FR or SC id)
- Ambiguity Count: 2
- Duplication Count: 1
- Critical Issues Count: 0
- Findings: 13 total (0 CRITICAL, 0 HIGH, 8 MEDIUM, 5 LOW)

## Next Actions

Only LOW and MEDIUM findings remain, so you may proceed to `/speckit.implement`. Constitution Principle 3 blocks the next phase only on unresolved CRITICAL or HIGH findings, and there are none. I suggest clearing the MEDIUM items first, since they touch verification evidence that `/speckit.converge` will read later.

1. Run `/speckit.tasks` with refinement for G1 (desktop hover step), G2 (resize or rotation step), G3 (SC-005 in T035 and the SC-003 network observation), U1 (dependency notes), C1 (JSDoc block in T007), and I2 (T038 wording).
2. Run `/speckit.plan` to split the FR-005/FR-006 traceability row (I1) and narrow the gate 4 evidence claim (C1).
3. Run `/speckit.specify` with refinement only if you want A2 (four file rule wording), D1 (FR-022 overlap), or U3 (SC-002 measurement scope) settled in the spec.
4. Manually edit `tasks.md` for the citation fixes in I3 and `quickstart.md` step 13 for U2.
5. Save this report in `specs/006-3d-cafe/reviews/`, then run `/speckit.implement`.

Would you like me to suggest concrete remediation edits for the top 3 issues (G1, G2, C1)? I will not apply them automatically, since this command is read only.
