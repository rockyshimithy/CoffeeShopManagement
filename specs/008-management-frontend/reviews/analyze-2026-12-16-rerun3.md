# Specification Analysis Report: M7 Management Platform Frontend (rerun 3)

**Saved**: 2026-12-16 | **Feature**: `008-management-frontend` | **Reviewer model**: Hy4

This is the read-only `/speckit.analyze` rerun on the current artifact snapshot, after the fixes in commit `b704d40` (`fix(008): resolve analyze rerun2 findings`). Context loaded: `spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`, plus `contracts/frontend.md`, `data-model.md`, `quickstart.md`, `checklists/requirements.md`, `docs/WORKFLOW.md`, `docs/GLOSSARY.md`, and `docs/MACRO.md` for cross checks. The analyze command changed no files. `.specify/extensions.yml` does not exist, so no hooks run before or after this phase. The working tree is clean on `feature/008-management-frontend`. `management/`, `design-tokens/`, and `tests/test_management_frontend.py` do not exist yet, so the constitution gate "analyze before code" holds. The three earlier reports in `reviews/` were read for comparison and left untouched.

## Specification Analysis Report

Kyaor, the analyze gate is clean. All three HIGH findings from rerun 2 are resolved: A1 (FR-046 protected-request wording), A2 (FR-008 admin session wording), and I1 (T031 store `Edit` gating). The six MEDIUM findings from rerun 2 are also resolved: U1 (nav flags), U2 (T007 dependencies), G1 (no-cookie assertion), I6 (CI gating), plus the wording fixes in `data-model.md` and `plan.md`. What remains is 3 MEDIUM and 8 LOW findings. Constitution Principle 3 blocks the next phase only on an unresolved CRITICAL or HIGH finding.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I2 | Inconsistency | MEDIUM | spec.md:L122, L128; tasks.md:L193; docs/GLOSSARY.md:L14 | Terminology drift: "stock record" (US5 scenario 9, T033) versus "Stock row" (Key Entities, glossary), and "item filters" in the US6 narrative versus "product filters" in FR-035, FR-038, T036, and T037. | Use "stock row" and "product filter" consistently. |
| I4 | Inconsistency | MEDIUM | contracts/frontend.md:L374; tasks.md:L102 (T020), L259 (T041) | Contract section 7 says "The session storage object contains only `refreshToken` and `epoch`". Contract section 3, T014, T020, and T041 place that object in the local storage key `management.session.v1`, and T020 requires `sessionStorage` to hold no access token. | Say "the local storage session object" in contract section 7. |
| U3 | Underspecification | MEDIUM | contracts/frontend.md:L363-391 (section 7); tasks.md:L259 (T041); spec.md:L282 (FR-046) | The FR-046 fix added a no-Cookie and no-cookies assertion to T041, but the contract's required browser coverage list does not record it. The same list omits three other T041 cases: preview server 404 and 405, screen-load 5xx with manual `Retry`, and no-store-assignment empty states. plan.md calls this contract the behavioural source of truth and the home of the required browser test coverage. | Extend contract section 7 with those four cases, or state that T041 exceeds the contract minimum. |
| A3 | Ambiguity | LOW | spec.md:L15, L23, L188, L213; tasks.md:L83 (T019), L104 (T022); contracts/frontend.md:L389 | "Short access token lifetime" and "clear connection message" have no numeric value or fixed text in the spec. T019 fixes 10 seconds, T022 and contract section 3 fix both message strings, but the spec never points at them. | Add pointers from FR-007 and the edge case to contract section 3, and note the lifetime comes from the 007 backend config. |
| A4 | Ambiguity | LOW | tasks.md:L83 (T019); contracts/frontend.md:L389; quickstart.md:L125 | "High" `AUTH_LOGIN_THROTTLE_RATE` and `AUTH_REFRESH_THROTTLE_RATE` limits have no numeric value, unlike the pinned `TOKEN_ACCESS_LIFETIME_SECONDS=10`. T020 intercepts a 429 for the UI case, so no server throttle value is needed for that test. | Fix exact values or state a lower bound above the suite's request count. |
| D1 | Duplication | LOW | spec.md:L216 (FR-010), L226 (FR-017), L307 (SC-002) | FR-010, FR-017, and SC-002 all ban client-side guessing or hardcoded data. Only FR-017 names the buildable post-write refresh. | Keep FR-017 as the buildable rule, narrow FR-010 to refusal handling, and keep SC-002 as the outcome. |
| D2 | Duplication | LOW | spec.md:L279 (FR-043), L280 (FR-044), L311 (SC-006) | The same configured origin and zero third-party request rule appears three times. FR-044 has only one task, T041, a verification task. | Merge FR-044 into FR-043 and keep SC-006 as the outcome. |
| D3 | Duplication | LOW | spec.md:L222 (FR-013), L224 (FR-015) | Both FR-013 and FR-015 require API messages rendered as text. FR-015 adds the no HTML sink rule. | Keep FR-015 as the text safety rule and narrow FR-013 to error handling. |
| G2 | Coverage Gap | LOW | spec.md:L223 (FR-014); tasks.md:L149 (T028), L172 (T030), L173 (T031) | Only T013, the `ui.js` confirmation helper, cites FR-014. The screen tasks that name the actual confirmations cite other FRs. | Tag FR-014 on T028, T030, and T031. |
| I3 | Inconsistency | LOW | spec.md:L164, L168, L175, L277 (FR-041), L314 (SC-009); tasks.md:L55 (T002), L59 (T006), L73 (T009), L264 (T043) | Prose mixes "color" and "colour" for the same palette concept, while identifiers such as `--color-primary` stay verbatim. | Pick one spelling for prose and leave identifiers verbatim. |
| I5 | Inconsistency | LOW | plan.md:L90, L219, L176-187; contracts/frontend.md:L156-190 (section 4), L191-341 (section 5) | plan.md says "eleven hash routes covering ten screens plus the history subroute", but the contract lists 11 routes and 11 screen sections, and plan.md lists 11 screen modules. | Say "eleven hash routes covering eleven screens, one of them a history subroute". |

No unresolved placeholders (TODO, TKTK, ???) appear in the three artifacts. Findings stayed within the 50 row limit. Stability: IDs carried over from rerun 2 keep their names when the underlying issue remains.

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
| FR-008 | Yes | T020, T021, T023, T029 | Rerun 2 A2 fixed |
| FR-009 | Yes | T018, T020, T021, T022 | |
| FR-010 | Yes | T016, T024, T026 | D1 |
| FR-011 | Yes | T012, T016, T024, T025 | Rerun 2 U1 fixed |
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
| FR-024 | Yes | T029, T031 | Rerun 2 I1 fixed |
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
| FR-046 | Yes | T015, T041 | Rerun 2 A1 and G1 fixed; U3 remains |
| FR-047 | Yes | T003, T007, T019, T044 | |
| SC-001 | Yes | T020, T027, T045 | Outcome criterion |
| SC-002 | Yes | T027, T029, T033, T036, T039, T045 | D1 |
| SC-003 | Yes | T024, T039 | |
| SC-004 | Yes | T027, T033, T036 | |
| SC-005 | Yes | T041 | |
| SC-006 | Yes | T041 | D2 |
| SC-007 | Yes | T020, T041 | |
| SC-008 | Yes | T020 | |
| SC-009 | Yes | T041, T043 | I3 |
| SC-010 | Yes | T045 | Buildable verification work |
| SC-011 | Yes | T020 | |
| SC-012 | Yes | T024, T029, T033 | |
| SC-013 | Yes | T044 | Buildable CI browser suite work |

SC-001 through SC-012 are verifiable feature outcomes, not post-launch business KPIs, so they stay in the inventory. SC-010 and SC-013 are the two that add buildable verification work.

**Constitution Alignment Issues:**

- No CRITICAL conflict with a MUST principle. Principle 3 holds: `tasks.md` is complete with 45 tasks, the working tree is clean, and `management/`, `design-tokens/`, and `tests/test_management_frontend.py` do not exist, so analyze runs before production code. The `docs/WORKFLOW.md` handoff checklist item 2 is satisfied.
- Reviewer separation holds. plan.md names `deepseek-v4.1-flash` as builder. This run is Hy4 in a fresh session with the repository as the only context.
- Principle 4 holds. tasks.md defines the JSDoc `@param` and `@returns` rule, T006 asserts it plus Python helper type hints, and plan.md Complexity Tracking justifies `@playwright/test`.
- The report is part of the feature record, but this command writes nothing. The Kyaor saves it as `specs/008-management-frontend/reviews/analyze-2026-12-16-rerun3.md`. The existing `analyze-2026-12-16.md`, `analyze-2026-12-16-rerun1.md`, and `analyze-2026-12-16-rerun2.md` must not be overwritten.

**Unmapped Tasks:**

| Task | Reason |
|------|--------|
| T001 | No FR, SC, or story tag. Setup baseline check justified by the `docs/WORKFLOW.md` handoff checklist. |

All other 44 tasks carry explicit requirement references. Phase 1 and Phase 2 tasks omit `[Story]` by the documented convention.

**Metrics:**

- Total Requirements: 60 (47 FR, 13 SC)
- Total Tasks: 45
- Coverage %: 100 (60 of 60; FR 47 of 47, SC 13 of 13)
- Ambiguity Count: 2
- Duplication Count: 3
- Critical Issues Count: 0
- HIGH: 0, MEDIUM: 3, LOW: 8, findings total: 11

## Next Actions

No CRITICAL or HIGH finding remains, so `/speckit.implement` may proceed under constitution Principle 3. The MEDIUM and LOW findings are optional polish.

1. Optionally edit `contracts/frontend.md` section 7 to fix U3 (record the four T041 cases) and I4 (say "local storage session object").
2. Optionally edit `tasks.md` to fix G2 (tag FR-014 on T028, T030, T031) and A4 (fix exact throttle values in T019).
3. Optionally run `/speckit.specify` with refinement for I2, A3, D1, D2, D3, and I3 wording.
4. Optionally run `/speckit.plan` for the I5 screen count wording.
5. Save this report as `specs/008-management-frontend/reviews/analyze-2026-12-16-rerun3.md` and commit it yourself. No further analyze rerun is required by the workflow.

## Remediation

Would you like me to suggest concrete remediation edits for the top 3 issues? I will not apply any edits automatically.
