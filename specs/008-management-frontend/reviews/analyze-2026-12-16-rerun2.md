# Specification Analysis Report: M7 Management Platform Frontend (rerun 2)

**Saved**: 2026-12-16 | **Feature**: `008-management-frontend` | **Reviewer model**: Hy4

This is the read-only `/speckit.analyze` rerun on the current artifact snapshot, after the fixes to
`reviews/analyze-2026-12-16.md` and `reviews/analyze-2026-12-16-rerun1.md`. Context loaded:
`spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`, plus `contracts/frontend.md`,
`data-model.md`, `quickstart.md`, `docs/WORKFLOW.md`, `docs/GLOSSARY.md`, and `docs/MACRO.md` for
cross checks. The analyze command changed no files. `management/`, `design-tokens/`, and
`tests/test_management_frontend.py` do not exist yet, so the constitution gate "analyze before
code" holds. The Kyaor approved saving this report after the run and will commit it.

## Specification Analysis Report

Kyaor, the analyze gate is not clean. Three HIGH findings remain across `spec.md`, `plan.md`, and `tasks.md`. There is no CRITICAL constitution conflict, and all 60 requirements have at least one task. No files were modified.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| A1 | Ambiguity | HIGH | spec.md:L282 (FR-046); tasks.md:L79 (T015); contracts/frontend.md:L96 | FR-046 says "Every API request MUST send the access token only in the `Authorization` header". A literal reading puts a bearer token on login, renewal, and logout. FR-001 signs in with email and password, T015 says those three calls send none, and contract section 3 says the same. | Reword to "On protected requests, the access token MUST appear only in the `Authorization` header; login, renewal, and logout send none." |
| A2 | Ambiguity | HIGH | spec.md:L214 (FR-008), L193 (edge case); tasks.md:L168 (T029); contracts/frontend.md:L138 | "MUST leave the admin's session" has no complement, so the verb has no stated outcome. Read as "leave the session", it signs the admin out. The edge case, contract section 3 item 8, and T029 say the admin's session continues. | Change to "MUST leave the admin's session unchanged" or "MUST keep the admin signed in". |
| I1 | Inconsistency | HIGH | spec.md:L242 (FR-024); tasks.md:L168 (T029), L173 (T031); data-model.md:L56; contracts/frontend.md:L329; docs/MACRO.md:L131 (decision 28) | T031 says "actions `Edit` and `Delete` only for ADMIN". FR-024 gives edit to any actor with `store.change`, data-model.md grants `store.change` to REGIONAL_MANAGER, decision 28 lets a regional manager rename a store, contract 5.10 restricts only `Delete` to ADMIN, and T029 says "create and edit for allowed roles, delete only for an admin". | Change T031 to "actions `Edit` for `store.create`/`store.change` roles and `Delete` only for ADMIN". |
| U1 | Underspecification | MEDIUM | spec.md:L220 (FR-011), L43-61 (US2); plan.md:L166; data-model.md:L47-67; tasks.md:L76 (T012), L80 (T016), L127 (T025) | T025 must render nav links "only for screens the map allows" using nine labels, and T016 maps every route to a "client read capability". The permission map has no capability for `Waste report` or `Activity`, so their nav gating is undefined. US2 scenario 1 requires both read screens for a barista. | Add nav-only `waste.read` and `activity.read` flags (or state they derive from `stock.read`) in T012 and data-model.md, then have T016 and T025 cite them. |
| U2 | Underspecification | MEDIUM | tasks.md:L60 (T007), L56 (T003), L57 (T004), L58 (T005), L83 (T019), L102 (T020), L272-300 | T007 uses `management/package-lock.json` (T003), `npm run build` (T004), `serve.mjs` (T005), and Playwright config and specs (T019, T020), yet declares no dependency on any of them. The Dependencies section lists no T007 dependency, and it sits in Phase 1 before all of them. | List T007 dependencies on T003, T004, T005, T019, and T020 in "Dependencies and Execution Order", plus the existing scaffold note. |
| G1 | Coverage Gap | MEDIUM | spec.md:L282 (FR-046); tasks.md:L79 (T015), L102 (T020), L259 (T041) | FR-046 has only the `api.js` implementation task T015. No browser test asserts `credentials: "omit"` or that no cookie accompanies API requests. T020 and T041 check token absence in storage, URL, console, and page text, which is a different rule. | Add a browser assertion in T041 or T020 for `credentials: "omit"` and no cookies on API requests. |
| I2 | Inconsistency | MEDIUM | spec.md:L122, L128, L265, L268; tasks.md:L193 (T033); docs/GLOSSARY.md | Terminology drift: "stock record" (US5 scenario 9, T033) versus "Stock row" (Key Entities, glossary), and "item filters" in the US6 narrative versus "product filters" in FR-035, FR-038, T036, and T037. | Use "stock row" and "product filter" consistently. |
| I4 | Inconsistency | MEDIUM | contracts/frontend.md:L374; tasks.md:L102 (T020), L259 (T041) | Contract section 7 says "The session storage object contains only `refreshToken` and `epoch`". Contract section 3, T014, T020, and T041 place that object in the local storage key `management.session.v1`, and T020 requires `sessionStorage` to hold no access token. | Say "the local storage session object" in contract section 7. |
| I6 | Inconsistency | MEDIUM | tasks.md:L54 (T001), L60 (T007), L63 (Phase 1 Checkpoint), L264 (T044) | T007 adds a CI `management` job that is red until T019 and T020 land, while T001 says "Do not proceed while the baseline is red", the Phase 1 checkpoint says "the existing suite still passes", and T044 expects the CI job to pass the same steps. No workflow-level gating is described. | State how the scaffold job stays non-blocking until T020 (for example a job condition), and record that the job turns green at T020. |
| A3 | Ambiguity | LOW | spec.md:L15, L188, L213; tasks.md:L83 (T019), L104 (T022) | "short access token lifetime" and "clear connection message" have no numeric value or fixed text in the spec. T019 fixes 10 seconds, T022 and contract section 3 fix both message strings, but the spec never points at them. | Add pointers from FR-007 and the edge case to contract section 3, and note the lifetime comes from the 007 backend config. |
| D1 | Duplication | LOW | spec.md:L216 (FR-010), L226 (FR-017), L307 (SC-002) | FR-010, FR-017, and SC-002 all ban client-side guessing or hardcoded data. Only FR-017 names the buildable post-write refresh. | Keep FR-017 as the buildable rule, narrow FR-010 to refusal handling, and keep SC-002 as the outcome. |
| D2 | Duplication | LOW | spec.md:L279 (FR-043), L280 (FR-044), L311 (SC-006) | The same configured origin and zero third-party request rule appears three times. FR-044 has only one task (T041), a verification task. | Merge FR-044 into FR-043 and keep SC-006 as the outcome. |
| D3 | Duplication | LOW | spec.md:L222 (FR-013), L224 (FR-015) | Both FR-013 and FR-015 require API messages rendered as text. FR-015 adds the no HTML sink rule. | Keep FR-015 as the text safety rule and narrow FR-013 to error handling. |
| G2 | Coverage Gap | LOW | spec.md:L223 (FR-014); tasks.md:L77 (T013), L149 (T028), L172 (T030), L173 (T031) | Only T013 (the `ui.js` confirmation helper) cites FR-014. The screen tasks that name the actual confirmations, T028, T030, and T031, cite other FRs. | Tag FR-014 on T028, T030, and T031. |
| I3 | Inconsistency | LOW | spec.md:L168, L175, L277 (FR-041); plan.md:L229; tasks.md:L55 (T002), L59 (T006), L73 (T009), L263 (T043) | Prose mixes "color" and "colour" for the same palette concept, while identifiers such as `--color-primary` stay verbatim. | Pick one spelling for prose and leave identifiers verbatim. |
| I5 | Inconsistency | LOW | plan.md:L90, L178-188; contracts/frontend.md:L170-180, L209-340 | plan.md says "eleven hash routes covering ten screens plus the history subroute", but contract section 4 lists 11 routes, contract section 5 defines 11 screen sections, and plan.md lists 11 screen modules. | Say "eleven hash routes covering eleven screens, one of them a history subroute". |

No unresolved placeholders (TODO, TKTK, ???) appear in the three artifacts. Findings stayed within the 50 row limit.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T018, T020 | |
| FR-002 | Yes | T018, T020 | |
| FR-003 | Yes | T014, T020, T021 | |
| FR-004 | Yes | T014, T020, T021 | |
| FR-005 | Yes | T015, T020, T021, T022 | |
| FR-006 | Yes | T014, T020, T021 | |
| FR-007 | Yes | T014, T020, T021, T022 | A3 |
| FR-008 | Yes | T020, T021, T023, T029 | A2 |
| FR-009 | Yes | T018, T020, T021, T022 | |
| FR-010 | Yes | T016, T024, T026 | D1 |
| FR-011 | Yes | T012, T016, T024, T025 | U1 |
| FR-012 | Yes | T012, T024, T025 | |
| FR-013 | Yes | T015, T024, T026 | D3 |
| FR-014 | Yes | T013 | G2 |
| FR-015 | Yes | T006, T010, T041 | D3 |
| FR-016 | Yes | T013, T015 | |
| FR-017 | Yes | T023, T027, T028, T029, T030, T031, T032, T034 | D1 |
| FR-018 | Yes | T011, T037 | |
| FR-019 | Yes | T020, T023 | |
| FR-020 | Yes | T029, T030 | |
| FR-021 | Yes | T029, T030 | |
| FR-022 | Yes | T029, T030 | |
| FR-023 | Yes | T029, T031 | |
| FR-024 | Yes | T029, T031 | I1 |
| FR-025 | Yes | T029, T032 | |
| FR-026 | Yes | T029, T032 | |
| FR-027 | Yes | T027, T028 | |
| FR-028 | Yes | T027, T028 | |
| FR-029 | Yes | T033, T034 | |
| FR-030 | Yes | T033, T034 | |
| FR-031 | Yes | T033, T034 | |
| FR-032 | Yes | T033, T034 | |
| FR-033 | Yes | T033, T034 | |
| FR-034 | Yes | T033, T035 | |
| FR-035 | Yes | T036, T037 | I2 |
| FR-036 | Yes | T036, T037 | |
| FR-037 | Yes | T036, T038 | |
| FR-038 | Yes | T036, T037, T038 | I2 |
| FR-039 | Yes | T039, T040 | |
| FR-040 | Yes | T039, T040 | |
| FR-041 | Yes | T002, T004, T006, T009, T041, T043 | I3 |
| FR-042 | Yes | T006, T043 | |
| FR-043 | Yes | T004, T005, T008, T017, T041, T042 | D2 |
| FR-044 | Yes | T041 | D2, verification task only |
| FR-045 | Yes | T004, T005, T006, T008, T041, T042 | Contract section 2 records the `img-src 'self'` justification |
| FR-046 | Yes | T015 | A1, G1 |
| FR-047 | Yes | T003, T007, T019, T044 | |
| SC-001 | Yes | T020, T027, T045 | Outcome criterion |
| SC-002 | Yes | T027, T029, T033, T036, T039, T045 | D1 |
| SC-003 | Yes | T024, T039 | |
| SC-004 | Yes | T027, T033, T036 | |
| SC-005 | Yes | T041 | |
| SC-006 | Yes | T041 | D2 |
| SC-007 | Yes | T020, T041 | |
| SC-008 | Yes | T020 | |
| SC-009 | Yes | T041, T043 | |
| SC-010 | Yes | T045 | Buildable verification work |
| SC-011 | Yes | T020 | |
| SC-012 | Yes | T024, T029, T033 | |
| SC-013 | Yes | T044 | Buildable CI browser suite work |

SC-001 through SC-012 are verifiable feature outcomes, not post-launch business KPIs, so they stay in the inventory. SC-010 and SC-013 are the two that add buildable verification work.

**Constitution Alignment Issues:**

- No CRITICAL conflict with a MUST principle. Principle 3 holds: `tasks.md` is complete with 45 tasks, and `management/`, `design-tokens/`, and `tests/test_management_frontend.py` do not exist, so analyze runs before production code.
- Reviewer separation holds. plan.md names `deepseek-v4.1-flash` as builder. This run is Hy4 in a fresh session with the repository as the only context.
- Principle 4 holds. tasks.md defines the JSDoc `@param` and `@returns` rule, T006 asserts it plus Python helper type hints, and plan.md Complexity Tracking justifies `@playwright/test`.
- The report is part of the feature record, but this command writes nothing. `docs/WORKFLOW.md` says the Kyaor saves it as `specs/008-management-frontend/reviews/analyze-YYYY-MM-DD.md`. The existing `analyze-2026-12-16.md` and `analyze-2026-12-16-rerun1.md` must not be overwritten.

**Unmapped Tasks:**

| Task | Reason |
|------|--------|
| T001 | No FR, SC, or story tag. Setup baseline check justified by the `docs/WORKFLOW.md` handoff checklist. |

All other 44 tasks carry explicit requirement references. Phase 1 and Phase 2 tasks omit `[Story]` by the documented convention.

**Metrics:**

- Total Requirements: 60 (47 FR, 13 SC)
- Total Tasks: 45
- Coverage %: 100 (60 of 60; FR 47 of 47, SC 13 of 13)
- Ambiguity Count: 3
- Duplication Count: 3
- Critical Issues Count: 0
- HIGH: 3, MEDIUM: 6, LOW: 7, findings total: 16

## Next Actions

Resolve the three HIGH findings before `/speckit.implement`. Constitution Principle 3 says an unresolved CRITICAL or HIGH finding blocks the next phase.

1. Run `/speckit.specify` with refinement to fix A1 (FR-046 protected-request wording) and A2 (FR-008 admin session wording).
2. Manually edit `tasks.md` to fix I1 in T031: grant `Edit` to `store.create`/`store.change` roles and keep `Delete` for ADMIN only.
3. For the MEDIUM findings, run `/speckit.plan` to adjust the permission map (U1) and run `/speckit.tasks` to add T007 dependencies (U2), the CI gating note (I6), and the FR-046 cookie assertion (G1).
4. The LOW findings are optional polish. Merge the duplicated origin rule in FR-043/FR-044, and pick one spelling for "color" in prose.

## Remediation

Would you like me to suggest concrete remediation edits for the top 3 issues? I will not apply any edits automatically.
