# Analyze Report: M5 3D Cafe (rerun, working tree with e0a1d59)

**Feature**: `specs/006-3d-cafe` | **Phase**: 7 Analyze (reviewer) | **Date**: 2026-12-09
**Status**: Read-only cross-artifact review, uncommitted files included at Kyaor's request. 1 CRITICAL, 2 HIGH, 7 MEDIUM, 2 LOW. Superseded by `reviews/analyze-2026-12-09-rerun-2.md`.
**Artifacts**: spec.md, plan.md, tasks.md, research.md, data-model.md, contracts/interaction.md, quickstart.md, checklists/requirements.md, .specify/memory/constitution.md, docs/WORKFLOW.md

## Specification Analysis Report

Kyaor, this analysis covers the working tree, not just the committed snapshot. The six modified, uncommitted artifacts are included, and there are no untracked files. `tasks.md` is complete (T001 to T038), no `cafe/` code exists, and the branch is `feature/006-3d-cafe` with 384 tests collected.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Constitution Alignment | CRITICAL | `docs/WORKFLOW.md` handoff item 2; `tasks.md:L168-170`; constitution Principle 3; `git status` | `tasks.md` says `git status` must be clean before `/speckit.analyze` runs on a reviewer model, and the handoff checklist that Principle 3 designates requires a clean or committed tree. Six files are modified and uncommitted, so the mandated fixed snapshot gate is not met. Your request to include uncommitted files was honored for this analysis, but it does not change the gate. | Have the Kyaor commit the six files, then rerun `/speckit.analyze` on a reviewer model in a fresh session. Do not start `/speckit.implement` before that. |
| I1 | Inconsistency | HIGH | `contracts/interaction.md:L78`; `spec.md:L93,L135,L171`; `research.md:R10`; `quickstart.md:L139-152`; `tasks.md:T009,T014` | Contract §3 still says "The fallback's anchor points at the same value, so it is the same link, not a second one." The uncommitted fix removed the href correction from T014, so the anchor keeps the committed `http://localhost:8000/` after a deploy rewrite. The spec, SC-004, and R10 record that stale link as an exception only for JavaScript disabled. With JavaScript on and WebGL off, the visible fallback link goes to localhost on a rewritten deploy. | Pick one behavior and apply it everywhere. Either restore one href correction in `main.js` at load for the JavaScript enabled fallback, or widen the recorded exception to cover any fallback display. Then fix contract §3, R10, `spec.md` Edge Cases, SC-004, quickstart step 11, T009, and T014 together. |
| A1 | Ambiguity | HIGH | `spec.md:L173` (SC-006); `tasks.md:T038`; `src/apps/shop/management/commands/populate_shop.py:L29-78` | "a currency symbol, a price formatted number, or a demo stock count" has no defined pattern. The demo stock counts are `12, 30, 8, 0, 20, 2`, so ordinary CSS values such as `12px`, `20px`, or `2px` would match a "demo stock count". The SC-006 check is untestable as written. | Define the exact check, for example grep the six literal price strings and six product names from `populate_shop`, and state that bare numbers in CSS are not product data. Fold the same wording into SC-006 and T038. |
| G1 | Coverage Gap | MEDIUM | `spec.md:L173`; `tasks.md:T038`; `quickstart.md` step 3 | SC-006 claims the built output (four `cafe/dist/` files) contains zero prices or stock numbers, but T038 reads only `index.html`, `styles.css`, and `config.js` for currency, price, and stock signals. `app.js` is checked for product names only. | Add `app.js` to the price and stock grep, or state in SC-006 that the check covers the three authored files and explain why the bundle is exempt. |
| G2 | Coverage Gap | MEDIUM | `plan.md:L68`; `tasks.md:T035,T037`; `spec.md` Edge Cases | The plan sets a "60 fps target" with no threshold and no measurement task. T037 records four numbers, none of them fps, and T035's 6x CPU throttle checks only that interactions complete. | Drop the fps target from the plan, or add a recorded fps measurement with a pass value to T037 and the walkthrough results block. |
| G3 | Coverage Gap | MEDIUM | `spec.md:L121` (FR-010); `tasks.md:T010,T016,T026` | FR-010 names "proxy focus" as a first successful input that dismisses the hint. T010 owns `dismissHint()`, but no task wires a call to it on proxy focus. T026 describes focus visibility and activation, not hint dismissal. | Add one clause to T026: call `dismissHint()` when a focus proxy receives focus. |
| U1 | Underspecification | MEDIUM | `tasks.md:T009`; `spec.md:L141` (FR-024); `contracts/interaction.md` §3 | T009 creates the renderer in a `try`/`catch`, then validates `CAFE_CONFIG.shopUrl`, and says "on any other error keep the fallback with its shop link". If renderer creation throws before validation on a deploy with an invalid address, the link stays, which FR-024 forbids. | State the order: validate the configuration first, before renderer creation, and run the failed start handler on any error where `shopUrl` is `null`. |
| U2 | Underspecification | MEDIUM | `tasks.md:T034,T035,T036,T037,T038`; `spec.md:L155` (FR-032) | T034 asks for eight SC result rows in a table with a `Device` column, but assigns device values only to T035 (`Desktop`) and T036 (`Touch (320 px)`). SC-008 is owned by both devices yet has one row, and T037/T038 name no device value for their rows. | Define the Device value for each SC row, for example `Desktop`, `Touch (320 px)`, or `n/a`, and decide whether SC-008 needs two rows. |
| I2 | Inconsistency (terminology drift) | MEDIUM | `checklists/requirements.md:L49`; `docs/GLOSSARY.md:L25-26`; `spec.md:L57,L64,L122`; `contracts/interaction.md` §2 | The checklist still says "shop sign", which the glossary says "Plaque" supersedes. The spec says focus reaches the "shop plaque" and "Services board trigger", while the contract says focus reaches only the `#target-shop` and `#target-services` proxies and the canvas has no `tabindex`. | Use "Plaque" and "Service window (hatch)" in the checklist, and say "focus proxy" where the spec means the button rather than the 3D object. |
| I3 | Inconsistency | MEDIUM | `tasks.md:T009`; `contracts/interaction.md` §9; `spec.md:L112` (FR-004) | T009's "on any other error keep the fallback with its shop link and stop" does not limit that clause to the first frame. Contract §9 says the fallback stays hidden once the scene started, even after a later render error. | Scope the T009 clause to errors before the first successful frame, and name the contract §9 rule explicitly. |
| D1 | Duplication | LOW | `spec.md:L113,L153` (FR-005, FR-030); SC-003 | FR-005 forbids runtime requests to any other host, and FR-030 repeats "nothing fetched from a third party at runtime" while adding the four file artifact shape. SC-003 measures the same rule a third time. | Keep FR-005 as the rule and narrow FR-030 to artifact composition, or record the overlap as deliberate in the checklist notes. |
| I4 | Inconsistency (feature record) | LOW | `reviews/analyze-2026-12-09.md:L4,L7`; working tree | The committed report says 1 HIGH finding is unresolved and must be fixed before implement. The committed fixes plus the uncommitted edits resolve it. The feature record now disagrees with the artifacts it reviews. | Save this report as `specs/006-3d-cafe/reviews/analyze-YYYY-MM-DD.md` and mark the older report superseded, per `docs/WORKFLOW.md` "Where the evidence lands". |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T002, T003, T004, T005 | Static site and CI build gate |
| FR-002 | Yes | T005 | Relative references |
| FR-003 | Yes | T011, T012, T020 | World, shell, hatch, counter, machine behind window |
| FR-004 | Yes | T005, T009 | See I1 and I3 |
| FR-005 | Yes | T004, T006, T008 | See D1 |
| FR-006 | Yes | T008, T038 | See A1 and G1 |
| FR-007 | Yes | T015, T016 | Walk, pointer lock, Escape |
| FR-008 | Yes | T024, T025 | Touch look and tap |
| FR-009 | Yes | T015 | Two clamps |
| FR-010 | Yes | T005, T010, T016 | Partial, see G3 |
| FR-011 | Yes | T005, T018, T026, T031 | Keyboard proxies |
| FR-012 | Yes | T020, T021, T023 | Fixed timeline |
| FR-013 | Yes | T021 | Ignore while playing |
| FR-014 | Yes | T013, T018, T028 | Highlight and label |
| FR-015 | Yes | T025 | Coarse pointer gate |
| FR-016 | Yes | T028, T029, T032 | Camera ease and panel |
| FR-017 | Yes | T007, T030 | Five authored names |
| FR-018 | Yes | T010, T029, T031 | Three close paths |
| FR-019 | Yes | T029, T031, T032 | Suspend while open |
| FR-020 | Yes | T005, T026, T030, T031 | Dialog semantics |
| FR-021 | Yes | T013, T014, T018, T019, T025 | See I1 |
| FR-022 | Yes | T005, T014, T030, T038 | One outbound link |
| FR-023 | Yes | T007, T009, T014, T035 | Config read at load |
| FR-024 | Yes | T009, T019, T035 | See U1 |
| FR-025 | Yes | T009 | Pixel ratio cap |
| FR-026 | Yes | T009, T022 | Pause and resume loop |
| FR-027 | Yes | T006, T009, T027 | Resize and 320 px |
| FR-028 | Yes | T017, T022 | Intro and reduced motion |
| FR-029 | Yes | T019, T023, T035 | Console check |
| FR-030 | Yes | T003, T004 | Four file artifact |
| FR-031 | Yes | T008, T033 | Three asserts and negative proof |
| FR-032 | Yes | T034, T035, T036, T037, T038 | See U2 |
| FR-033 | Yes | T017 | Snaps to standing pose |
| SC-001 | Yes | T037 | 3 s measurement |
| SC-002 | Yes | T003, T004, T037 | 256000 byte budget |
| SC-003 | Yes | T008, T037 | Third party host count |
| SC-004 | Yes | T035, quickstart step 11 | Deploy rewrite check, see I1 |
| SC-005 | Yes | T019, T035 | Recorded outcome metric |
| SC-006 | Yes | T038 | See A1 and G1 |
| SC-007 | Yes | T037 | Recorded outcome metric |
| SC-008 | Yes | T027, T035, T036 | Desktop and touch, see U2 |

**Constitution Alignment Issues:**

- C1 is the only CRITICAL item. Principle 3 points to `docs/WORKFLOW.md` for phase owners and the handoff checklist, and `tasks.md` states the clean status rule itself. The tree is dirty, so the gate is unmet. Fixing this is a process action by the Kyaor, not an edit to spec, plan, or tasks.
- Principle 3 also requires the reviewer model to differ from the builder, in a fresh session, with the repository as the only shared context. This session runs `PI_MODEL=hy4`. The builder's model is not visible from the repository, so the Kyaor must confirm the separation rule.
- Principle 3 says the review report is part of the feature record, and `docs/WORKFLOW.md` says the report is saved and committed. See I4. This command wrote nothing, so saving the report is a Kyaor action.
- Gates that pass: Principle 1 is N/A because the scene is a separate static surface under MACRO section 2, and the domain boundary rule passes with no imports or API calls. Principle 2 passes with two dependencies justified in Complexity Tracking. Principle 4 now passes: the plan states the Python scope, and T008 requires basic type hints in `tests/test_cafe_scene.py`. Invariants I1 to I4 and the Data Layer rules are N/A with no stored data.

**Unmapped Tasks:** None. T001 is the baseline gate, T002 and T003 map to decision 39 and R1/R15, and T033 maps to FR-031 and R14. None carries an FR or SC id, which is expected for setup and proof tasks.

**Metrics:**

- Total Requirements: 41 (33 FR, 8 SC). Six SC require buildable verification work, SC-005 and SC-007 are recorded outcome metrics.
- Total Tasks: 38 (T001 to T038), with 4 `[P]` markers
- Coverage: 100% (41 of 41 requirements have at least one task)
- Ambiguity Count: 1 (A1)
- Duplication Count: 1 (D1)
- Critical Issues Count: 1 (C1)
- Findings: 12 total (1 CRITICAL, 2 HIGH, 7 MEDIUM, 2 LOW)

## Next Actions

CRITICAL issues exist, so resolve them before `/speckit.implement`. Principle 3 blocks the next phase on any unresolved CRITICAL or HIGH finding.

1. Clear C1. Kyaor, commit the six modified files first: `git add specs/006-3d-cafe/checklists/requirements.md specs/006-3d-cafe/contracts/interaction.md specs/006-3d-cafe/plan.md specs/006-3d-cafe/quickstart.md specs/006-3d-cafe/spec.md specs/006-3d-cafe/tasks.md && git commit -m "spec: resolve analyze findings for M5 3D cafe"`. Then rerun `/speckit.analyze` on a reviewer model in a fresh session.
2. Resolve I1 and A1 in one editing pass across `contracts/interaction.md`, `spec.md`, `research.md`, `quickstart.md`, and `tasks.md`. If the fallback behavior changes, run `/speckit.plan` to adjust the configuration design. If SC-006's meaning changes, run `/speckit.specify` with refinement.
3. Clear the MEDIUM items manually: edit `tasks.md` to add the T026 hint call, the T009 boot order, the T034 device values, and the app.js check; edit `plan.md` to drop or measure the fps target.
4. Save this report to `specs/006-3d-cafe/reviews/analyze-YYYY-MM-DD.md` and mark `analyze-2026-12-09.md` superseded.

Would you like me to suggest concrete remediation edits for the top 3 issues (C1, I1, A1)? I will not apply them automatically.
