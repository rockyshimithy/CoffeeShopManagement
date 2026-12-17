# Specification Analysis Report: M7 Management Platform Frontend (rerun 1)

**Saved**: 2026-12-16 | **Feature**: `008-management-frontend` | **Reviewer model**: Hy4

This is the read-only `/speckit.analyze` rerun on the updated artifact snapshot, after the fixes to
the first report at `reviews/analyze-2026-12-16.md`. Context loaded: `spec.md`, `plan.md`,
`tasks.md`, `.specify/memory/constitution.md`, plus `contracts/frontend.md`, `data-model.md`,
`quickstart.md`, `docs/WORKFLOW.md`, `docs/GLOSSARY.md`, and `docs/MACRO.md` for cross checks.
The analyze command changed no files. `management/` and `design-tokens/` do not exist yet, so the
constitution gate "analyze before code" holds. The Kyaor requested this report be saved after the
run.

## Specification Analysis Report

Two HIGH inconsistencies remain in the updated artifacts, Kyaor, so the analyze gate is not clean yet. Constitution conflicts are zero, all 60 requirements have at least one task, and this is a fresh reviewer run on the updated snapshot after `reviews/analyze-2026-12-16.md`.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| A1 | Ambiguity | MEDIUM | spec.md:L282 (FR-046); contracts/frontend.md:L84-96 | FR-046 says "Every API request MUST send the access token only in the `Authorization` header", but the contract says login, renewal, and logout send no bearer token and FR-001 signs in with email and password. | Reword to "On protected requests, the access token MUST appear only in the `Authorization` header; login, renewal, and logout send none." |
| A2 | Ambiguity | LOW | spec.md:L15, L188, L213; tasks.md:L104 (T022) | "Short access token lifetime" and "clear connection message" have no numeric value or fixed text in the spec. The contract section 3 and T019 fix the message text and the 10 second E2E lifetime, but the spec never points at them. | Add a pointer from FR-007 and the edge case to the fixed messages in contract section 3, and note that the lifetime comes from the 007 backend config. |
| C1 | Constitution Alignment | MEDIUM | docs/WORKFLOW.md handoff checklist item 2; git status | The working tree has 7 modified spec artifacts, uncommitted on `feature/008-management-frontend`. The handoff checklist requires a clean or committed tree so the reviewer reads a fixed snapshot. Principle 3 points at that checklist. | Kyaor saves and commits the artifact fixes, then reruns `/speckit.analyze` if the snapshot changes. |
| D1 | Duplication | MEDIUM | tasks.md:L57 (T004), L58 (T005), L81 (T017), L259 (T041) | The exact origin validation rule is implemented three times: T004 validates `MANAGEMENT_API_ORIGIN`, T005 uses "the same API origin input as T004", T017 uses "the same exact-origin rules as the build". No task defines one shared validator. T041 tests the build and runtime paths but not `serve.mjs`. | Define one validator module referenced by T004, T005, and T017, and add an invalid origin case for `serve.mjs` to T041 or T006. If three copies stay, record that choice in plan.md Complexity Tracking. |
| D2 | Duplication | LOW | spec.md:L222 (FR-013), L224 (FR-015) | FR-013 requires API messages rendered as text and FR-015 requires all API data rendered as text. FR-015 adds the no HTML sink rule. | Keep FR-015 as the text safety rule and narrow FR-013 to error handling. |
| G1 | Coverage Gap | MEDIUM | spec.md:L224 (FR-015); tasks.md:L59 (T006), L74 (T010), L259 (T041) | FR-015 is tagged only on T010, the DOM builder. T006 asserts banned HTML sinks under FR-041, FR-042, FR-045, and T041 tests markup as text under SC-005, so the text only rule itself is not traceable across screens. | Add FR-015 to T006 and T041, or to the screen tasks that render API strings. |
| G2 | Coverage Gap | LOW | tasks.md:L54 (T001), L55 (T002), L56 (T003), L104 (T022) | Four tasks carry no FR or SC tag. T002 maps to FR-041, T003 to FR-047, T022 to FR-005, FR-007, FR-009 by inference only. T001 is the baseline check justified by the handoff checklist. | Add explicit FR tags to T002, T003, and T022. Leave T001 as a process step. |
| G3 | Coverage Gap | LOW | tasks.md:L259 (T041); spec.md:L314 (SC-008); tasks.md:L102 (T020) | T041's tag "SC-005 to SC-009" includes SC-008, the cross tab renewal and sign out case, but T041 has no cross tab case. SC-008 is covered by T020. | Narrow T041's tag to SC-005, SC-006, SC-007, SC-009. |
| I1 | Inconsistency | HIGH | spec.md:L258 (FR-031), L118 (US5 scenario 5); contracts/frontend.md:L253; tasks.md:L193 (T033), L197 (T034) | FR-031 says "waste MUST require a note before submission". US5 scenario 5, contract section 5.4, and T033 all expect a blank note to be submitted and refused by the API with the form input kept. | Reword FR-031 to "a blank waste note shows the API's message and stores nothing", matching FR-010 and SC-002. If client validation is wanted instead, change the contract and T033 and assert that no request is sent. |
| I2 | Inconsistency | HIGH | spec.md:L220 (FR-011), L55 (US2 scenario 3), L317 (SC-012); tasks.md:L123 (T024), L127 (T025) | FR-011 says a control for a disallowed action "MUST NOT be offered". US2 scenario 3 and SC-012 allow "absent or disabled", T025 says "omit or disable", and T024 asserts a barista sees no such control at all. | Standardize on "absent" in FR-011, US2 scenario 3, SC-012, and T025, or explicitly allow a disabled inert control and update T024 and FR-011 to match. |
| I3 | Inconsistency | MEDIUM | tasks.md:L59 (T006), L57 (T004), L72 (T008), L295 | T006 is marked `[P]` in Phase 1 and listed as parallel with T002 and T003, yet it invokes `build.mjs` (T004), asserts built `index.html` (T008), and asserts JSDoc exports (T010 to T040). The prose defers those asserts to T044, but `[P]` means no dependency on an incomplete task. | Remove `[P]` from T006 or state explicit dependencies on T002 and T004, and keep the built file asserts deferred to T044 as the prose already says. |
| I4 | Inconsistency | MEDIUM | tasks.md:L259 (T041), L241 (T040), L289 | "Tests are written first and must fail before implementation" applies to every user story, but T041 is the only browser test task without that note and it depends on T040, an implementation task. | Record an explicit US8 verification phase exemption in Dependencies and Execution Order, or add the failing first note with a red first check for `security.spec.js`. |
| I5 | Inconsistency | MEDIUM | spec.md:L122, L128, L139, L265, L268; docs/GLOSSARY.md; tasks.md:L193 (T033) | Terminology drift: "stock record" appears in US5 scenario 9 and T033 while the glossary and Key Entities define "Stock row". US6 says "item filters" while FR-035, FR-038, the contract, and tasks say "product" filters. | Use "stock row" and "product filter" consistently in the spec and tasks. |
| I6 | Inconsistency | LOW | spec.md:L168, L175, L277 (FR-041); plan.md; tasks.md:L55 (T002) | Prose mixes "color" and "colour" for the same palette concept, while identifiers stay `--color-*`. | Pick one spelling for prose and leave identifiers verbatim. |
| U1 | Underspecification | MEDIUM | tasks.md:L58 (T005), L59 (T006), L259 (T041) | T005 requires `serve.mjs` to reject path traversal and unknown paths with 404, serve only GET and HEAD, and take the same origin input as T004. No task asserts any of those four behaviors, though FR-043, FR-044, and FR-045 depend on the preview server during local verification. | Add a source assert or a security spec case for traversal 404, non GET rejection, and an invalid origin passed to `serve.mjs`. |

No unresolved placeholders (TODO, TKTK, ???) were found in the three artifacts.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T018, T020 | |
| FR-002 | Yes | T018, T020 | |
| FR-003 | Yes | T014, T020, T021 | |
| FR-004 | Yes | T014, T020, T021 | |
| FR-005 | Yes | T015, T020, T021 | |
| FR-006 | Yes | T014, T020, T021 | |
| FR-007 | Yes | T014, T020, T021 | |
| FR-008 | Yes | T020, T021, T023, T029 | Admin password change case added in T029 |
| FR-009 | Yes | T018, T020, T021 | |
| FR-010 | Yes | T016, T024, T026 | |
| FR-011 | Yes | T012, T016, T024, T025 | Wording conflict I2 |
| FR-012 | Yes | T012, T024, T025 | |
| FR-013 | Yes | T015, T024, T026 | Overlap D2 |
| FR-014 | Yes | T013 | Screen confirmations in T028, T030, T031 are untagged |
| FR-015 | Yes | T010 | Traceability gap G1 |
| FR-016 | Yes | T013, T015 | |
| FR-017 | Yes | T023, T027, T028, T029, T030, T031, T032, T034 | Zero coverage gap from the prior run is fixed |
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
| FR-031 | Yes | T033, T034 | Conflict I1 |
| FR-032 | Yes | T033, T034 | |
| FR-033 | Yes | T033, T034 | |
| FR-034 | Yes | T033, T035 | |
| FR-035 | Yes | T036, T037 | |
| FR-036 | Yes | T036, T037 | |
| FR-037 | Yes | T036, T038 | |
| FR-038 | Yes | T036, T037, T038 | |
| FR-039 | Yes | T039, T040 | |
| FR-040 | Yes | T039, T040 | |
| FR-041 | Yes | T004, T006, T009, T041, T043 | |
| FR-042 | Yes | T006, T043 | |
| FR-043 | Yes | T004, T005, T008, T017, T041, T042 | |
| FR-044 | Yes | T041 | |
| FR-045 | Yes | T004, T005, T006, T008, T041, T042 | Contract section 2 records the `img-src 'self'` justification |
| FR-046 | Yes | T015 | Wording ambiguity A1 |
| FR-047 | Yes | T007, T019, T044 | |
| SC-001 | Yes | T020, T027, T045 | |
| SC-002 | Yes | T027, T029, T033, T036, T039, T045 | |
| SC-003 | Yes | T024, T039 | |
| SC-004 | Yes | T027, T033, T036 | |
| SC-005 | Yes | T041 | |
| SC-006 | Yes | T041 | |
| SC-007 | Yes | T020, T041 | |
| SC-008 | Yes | T020, T041 | T041 tag overclaims, see G3 |
| SC-009 | Yes | T041, T043 | |
| SC-010 | Yes | T045 | |
| SC-011 | Yes | T020 | |
| SC-012 | Yes | T024, T029, T033 | |
| SC-013 | Yes | T044 | Only success criterion that adds buildable tooling |

SC-001 to SC-012 are verifiable outcome criteria, not business KPIs, so they stay in the inventory. SC-013 is the one that requires new buildable work, the CI browser suite.

**Constitution Alignment Issues:**

- No CRITICAL conflict with a MUST principle. Principle 3 holds: `tasks.md` is complete, and `management/`, `design-tokens/`, and `tests/test_management_frontend.py` do not exist yet, so analyze runs before production code.
- Reviewer separation holds. plan.md names `deepseek-v4.1-flash` as builder, this run is Hy4, and this session started fresh with the repository as the only context.
- Principle 4 holds now. tasks.md defines the JSDoc `@param` and `@returns` rule, and T006 asserts it plus Python helper type hints. Complexity Tracking in plan.md justifies `@playwright/test`.
- C1 is the one open gate: the review snapshot is not clean or committed as `docs/WORKFLOW.md` requires.
- The report belongs in the feature record. This command writes nothing, so Kyaor must save it. The existing `reviews/analyze-2026-12-16.md` must not be overwritten.

**Unmapped Tasks:**

| Task | Reason |
|------|--------|
| T001 | No FR, SC, or story tag. Setup baseline check justified by the WORKFLOW handoff checklist. |
| T002 | No FR tag. Inferred FR-041 from the canonical token file prose. |
| T003 | No FR tag. Inferred FR-047 from the test dependency setup. |
| T022 | `[US1]` story tag only. Inferred FR-005, FR-007, FR-009 from session wiring prose. |

**Metrics:**

- Total Requirements: 60 (47 FR, 13 SC)
- Total Tasks: 45
- Coverage %: 100 (60 of 60; FR 47 of 47, SC 13 of 13)
- Ambiguity Count: 2
- Duplication Count: 2
- Critical Issues Count: 0
- HIGH: 2, MEDIUM: 8, LOW: 5, findings total: 15

## Next Actions

Two HIGH findings remain. Constitution Principle 3 says an unresolved CRITICAL or HIGH finding blocks the next phase, so resolve I1 and I2 before `/speckit.implement`.

1. Run `/speckit.specify` with refinement to fix I1 (FR-031 blank waste note) and I2 (FR-011, US2 scenario 3, SC-012 control wording).
2. Run `/speckit.tasks` or manually edit `specs/008-management-frontend/tasks.md` to fix I3 (T006 `[P]`), I4 (T041 tests first note), D1 (shared origin validator), U1 (`serve.mjs` checks), G1, G2, G3.
3. Run `/speckit.plan` to adjust architecture only if you choose a shared validator module for D1. The CSP `img-src` question from the prior report is already settled by `contracts/frontend.md:L77-80`.
4. Save this report as `specs/008-management-frontend/reviews/analyze-2026-12-16-rerun1.md` and commit it yourself, then rerun `/speckit.analyze` in a fresh reviewer session.

## Remediation

Would you like me to suggest concrete remediation edits for the top 3 issues? I will not apply them automatically.
