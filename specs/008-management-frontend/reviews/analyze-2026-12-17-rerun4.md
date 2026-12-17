# Specification Analysis Report: M7 Management Platform Frontend

**Saved**: 2026-12-17 | **Feature**: `008-management-frontend` | **Reviewer model**: Hy4

Read only `/speckit.analyze` run on the artifact snapshot at `6dd0551`
(`docs(008): refine spec and tasks after analyze rerun 3`). The working tree is clean on
`feature/008-management-frontend`, and `management/`, `design-tokens/`, and
`tests/test_management_frontend.py` do not exist yet, so the constitution gate "analyze before
code" holds. Context loaded: `spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`,
plus `contracts/frontend.md`, `research.md`, `data-model.md`, `quickstart.md`,
`checklists/requirements.md`, `docs/WORKFLOW.md`, `docs/GLOSSARY.md`, and `docs/MACRO.md` for
cross checks. `.specify/extensions.yml` does not exist, so no extension hooks were checked or
run. The analyze command changed no files. At the Kyaor's request, this report was saved
afterwards as the feature record.

Kyaor, the analyze gate found 1 HIGH finding, 0 CRITICAL, and 100% coverage (59 of 59
requirements map to at least one task). Constitution Principle 3 blocks `/speckit.implement`
until the HIGH finding is fixed. This was a read only run on `6dd0551`; no files changed.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | HIGH | spec.md:L211 (FR-005), L215 (FR-009), L222 (FR-013), L38, L315; contracts/frontend.md:L123-L124, L153-L154; tasks.md:L99 (T020), L100 (T021), L101 (T022), L125 (T026) | FR-005 makes a throttled (429) renewal show "the fixed message" with a manual `Retry` control. FR-009, FR-013, US1 scenario 8, SC-011, contract section 3 item 6, the 429 error row, T020, and T026 require the API `detail` and no retry control for 429. T021 says "shows the message from contract section 3". No task builds a 429 `Retry` control. | Remove 429 from the "fixed message plus Retry" clause of FR-005. Keep the API `detail` for 429, limit the fixed messages and `Retry` to 5xx and network failures, then align T021 and T022. |
| A1 | Ambiguity | MEDIUM | spec.md:L211, L215, L38, L315; contracts/frontend.md:L124-L130, L154 | "the fixed message" (singular) and "the throttled message" have no exact text in spec.md. The contract defines two different fixed texts (5xx and network) and uses the API `detail` for 429. | Name the exact texts in FR-005 and FR-009, or point both to contract section 3 explicitly, so each phrase has one meaning. |
| A2 | Ambiguity | MEDIUM | spec.md:L314 (SC-010); contracts/frontend.md:L36-L42; tasks.md:L55 (T004), L260 (T042) | SC-010 says the artifact is "configured only with the management origin, the API origin, and the allowed API origin list". Contract section 1 defines exactly one config input, `MANAGEMENT_API_ORIGIN`. "allowed API origin list" appears nowhere else; other artifacts say "CORS allowlist" or "`CORS_ALLOWED_ORIGINS` entry for the management origin". | Rewrite SC-010 as "configured with `MANAGEMENT_API_ORIGIN` and the API's `CORS_ALLOWED_ORIGINS` entry for the management origin". |
| C1 | Coverage Gap | MEDIUM | spec.md:L227 (FR-018), L198; tasks.md:L72 (T011), L213 (T036), L234 (T039) | T036 now covers decimal quantity and total plus a UTC offset, but no browser test asserts the API's exact price string or the `UTC` label on order lines. FR-018 names prices, and the edge case names "quantity, total, and price". | Add to T039 a decimal unit price and offset timestamp case that asserts the exact API string and the `UTC` label. |
| D1 | Duplication | LOW | tasks.md:L99 (T020), L165 (T029), L256 (T041) | T020 and T041 repeat the token leak assertion nearly verbatim. The "no store assignments shows an empty state" case appears in T020, T029, and T041 with widening scope. | Keep T020 as the canonical token leak suite and let T041 focus on the deploy and CSP angles, or record the widening scope in the task notes. |
| I2 | Inconsistency | MEDIUM | tasks.md:L73 (T012), L75 (T014), L77 (T016), L79 (T018), L82, L100 (T021) | T016 uses the `profile.read` and `shift.read` capability keys from T012 but names only T013 as a dependency. T018 wires the submit to "the session sign-in path", while T014 defers sign in to T021 in Phase 3 and T021 depends on T018. No stub or note is given, so the Phase 2 checkpoint "the page boots" leaves the submit path undefined. | Add T012 to T016's dependencies. State in T018 that the submit calls `api.js` directly or uses a stub that T021 replaces, and record the cross phase note in Dependencies and Execution Order. |
| I3 | Inconsistency | MEDIUM | spec.md:L106, L110, L117, L258 (FR-031), L267 (FR-037); tasks.md:L179, L183; docs/GLOSSARY.md:L12 | "delivery" and "deliveries" in spec and Phase 7 prose drift from "received" and `RECEIVED` in the glossary, contract section 5.4, T033, and T034. | Use "received movement" in prose, or add "delivery" as a prose synonym in `docs/GLOSSARY.md` and note it in the tasks Terminology section. |
| U1 | Underspecification | MEDIUM | tasks.md:L261 (T043); spec.md:L181, L279 (FR-042), L313 (SC-009) | `git diff --stat` shows only uncommitted changes, so on a clean tree it cannot prove that `src/apps/shop` and `3d-cafe` show no changes from this feature. "extend `tests/test_management_frontend.py` only if a source-level gap remains" gives no criterion for a gap. | Record the feature's base commit and compare with `git diff --stat <base>..HEAD -- src/apps/shop 3d-cafe`. Name the concrete condition that would extend the source assert file. |

Eight findings, under the 50 row limit. No unresolved placeholders (TODO, TKTK, `???`, `<placeholder>`) and no unmeasurable vague adjectives appear in the three artifacts.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T018, T020 | |
| FR-002 | Yes | T018, T020 | |
| FR-003 | Yes | T014, T020, T021 | |
| FR-004 | Yes | T014, T020, T021 | |
| FR-005 | Yes | T015, T020, T021, T022 | I1, A1 |
| FR-006 | Yes | T014, T020, T021 | |
| FR-007 | Yes | T014, T020, T021, T022 | |
| FR-008 | Yes | T020, T021, T023, T029 | |
| FR-009 | Yes | T018, T020, T021, T022 | I1, A1 |
| FR-010 | Yes | T016, T024, T026 | |
| FR-011 | Yes | T012, T016, T024, T025 | I2 |
| FR-012 | Yes | T012, T024, T025 | |
| FR-013 | Yes | T015, T024, T026 | I1 |
| FR-014 | Yes | T013, T028, T030, T031 | |
| FR-015 | Yes | T006, T010, T041 | |
| FR-016 | Yes | T013, T015 | |
| FR-017 | Yes | T023, T027, T028, T029, T030, T031, T032, T034 | |
| FR-018 | Yes | T011, T036, T037 | C1 |
| FR-019 | Yes | T020, T023 | |
| FR-020 | Yes | T029, T030 | Range `FR-020 to FR-026` |
| FR-021 | Yes | T029, T030 | Range `FR-020 to FR-026` |
| FR-022 | Yes | T029, T030 | Range `FR-020 to FR-026` |
| FR-023 | Yes | T029, T031 | Range `FR-020 to FR-026` |
| FR-024 | Yes | T029, T031 | Range `FR-020 to FR-026` |
| FR-025 | Yes | T029, T032 | Range `FR-020 to FR-026` |
| FR-026 | Yes | T029, T032 | Range `FR-020 to FR-026` |
| FR-027 | Yes | T027, T028 | |
| FR-028 | Yes | T027, T028 | |
| FR-029 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-030 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-031 | Yes | T033, T034 | I3 |
| FR-032 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-033 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-034 | Yes | T033, T035 | Range `FR-029 to FR-034` |
| FR-035 | Yes | T036, T037 | Range `FR-035 to FR-038` |
| FR-036 | Yes | T036, T037 | Range `FR-035 to FR-038` |
| FR-037 | Yes | T036, T038 | I3 |
| FR-038 | Yes | T036, T037, T038 | Range `FR-035 to FR-038` |
| FR-039 | Yes | T039, T040 | C1 |
| FR-040 | Yes | T039, T040 | |
| FR-041 | Yes | T002, T004, T006, T009, T041, T043 | |
| FR-042 | Yes | T006, T043 | U1 |
| FR-043 | Yes | T004, T005, T017, T041, T042 | |
| FR-044 | Yes | T004, T005, T006, T041, T042 | |
| FR-045 | Yes | T015, T041 | |
| FR-046 | Yes | T003, T007, T019, T044 | |
| SC-001 | Yes | T020, T027, T045 | Outcome criterion |
| SC-002 | Yes | T027, T029, T033, T036, T039, T045 | Buildable: no mocked screen data |
| SC-003 | Yes | T024, T039 | |
| SC-004 | Yes | T027, T033, T036 | |
| SC-005 | Yes | T041 | Buildable: CSP header and meta fallback |
| SC-006 | Yes | T041 | Buildable: origin allowlist |
| SC-007 | Yes | T020, T041 | D1 |
| SC-008 | Yes | T020 | |
| SC-009 | Yes | T041, T043 | Buildable: canonical token file; U1 |
| SC-010 | Yes | T045 | Buildable: deploy artifact; A2 |
| SC-011 | Yes | T020 | I1, A1 |
| SC-012 | Yes | T024, T029, T033 | |
| SC-013 | Yes | T044 | Buildable: CI browser suite |

No SC item is a post launch business KPI, so all 13 stay in the inventory. Six add buildable
work: SC-002, SC-005, SC-006, SC-009, SC-010, SC-013.

**Constitution Alignment Issues:**

- No CRITICAL conflict with a constitution MUST. Principle 3 holds: `tasks.md` is complete at
  44 tasks with phases, dependencies, checkpoints, and explicit FR/SC references.
  `management/`, `design-tokens/`, and `tests/test_management_frontend.py` do not exist, and the
  working tree is clean, so analyze ran before production code.
- Reviewer separation holds. `plan.md:L3` names `deepseek-v4.1-flash` as the builder; this run
  is Hy4 in a fresh session with the repository as the only shared context.
- Principle 3 says "An unresolved CRITICAL or HIGH finding blocks the next phase." The 1 HIGH
  finding (I1) therefore blocks `/speckit.implement`.
- Principle 3 says the review report is part of the feature record, and `docs/WORKFLOW.md` says
  the command writes nothing, so a saved file is the only record. Eight reports exist in
  `specs/008-management-frontend/reviews/`, the latest being `analyze-2026-12-17-rerun3.md`.
  This run needs the Kyaor to save it as
  `specs/008-management-frontend/reviews/analyze-2026-12-17-rerun4.md`.
- Principle 4 holds. T006 requires type hints on every Python helper, a Ruff clean module, and
  JSDoc `@param` and `@returns` checks. Complexity Justification holds through the six rows in
  `plan.md` Complexity Tracking, including `@playwright/test` as a dependency outside `uv`.

**Unmapped Tasks:**

| Task | Reason |
|------|--------|
| T001 | No FR, SC, or story tag. The baseline check is justified by the `docs/WORKFLOW.md` handoff checklist. |

The other 43 tasks carry explicit requirement references. Phase 1 and Phase 2 tasks omit
`[Story]` by the documented convention.

**Metrics:**

- Total Requirements: 59 (46 FR, 13 SC)
- Total Tasks: 44
- Coverage %: 100 (59 of 59 requirements with at least one task)
- Ambiguity Count: 2
- Duplication Count: 1
- Critical Issues Count: 0
- HIGH: 1, MEDIUM: 6, LOW: 1, findings total: 8

## Next Actions

Resolve I1 before `/speckit.implement`. Constitution Principle 3 blocks the phase while any HIGH
finding is unresolved.

1. Run `/speckit.specify` with refinement to fix I1 (split FR-005 by failure type), A1 (exact
   message texts), and A2 (SC-010 config wording).
2. Run `/speckit.tasks` with refinement to fix I2 (T012 and T016 dependency, T018 submit path),
   C1 (decimal price and UTC label in T039), and U1 (T043 base commit check).
3. For I3, either adjust spec prose to "received movement" or add "delivery" as a prose synonym
   in `docs/GLOSSARY.md`. Add the term to the tasks Terminology section.
4. Manually edit `tasks.md` for the LOW item D1 if you want the repeated assertions
   consolidated.
5. Save this report as `specs/008-management-frontend/reviews/analyze-2026-12-17-rerun4.md` and
   commit it. The agent does not commit or push.
6. Rerun `/speckit.analyze` on the committed snapshot to confirm zero HIGH findings.

## Remediation

Would you like me to suggest concrete remediation edits for the top 7 issues (1 HIGH and 6
MEDIUM)? No edits are applied automatically.
