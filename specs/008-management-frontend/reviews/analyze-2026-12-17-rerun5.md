# Specification Analysis Report: M7 Management Platform Frontend

**Saved**: 2026-12-17 | **Feature**: `008-management-frontend` | **Reviewer model**: Hy4

Read only `/speckit.analyze` run on the artifact snapshot at `856d316`
(`docs(008): resolve analyze rerun 4 findings`). The working tree is clean on
`feature/008-management-frontend`, and `management/`, `design-tokens/`, and
`tests/test_management_frontend.py` do not exist yet, so the constitution gate "analyze before
code" holds. Context loaded: `spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`,
plus `contracts/frontend.md`, `research.md`, `data-model.md`, `quickstart.md`,
`checklists/requirements.md`, `docs/WORKFLOW.md`, `docs/GLOSSARY.md`, and `docs/MACRO.md` for
cross checks. `.specify/extensions.yml` does not exist, so no extension hooks were checked or
run. The analyze command changed no files. At the Kyaor's request, this report was saved
afterwards as the feature record.

Kyaor, the analyze gate found 0 CRITICAL, 0 HIGH, and 100% coverage (59 of 59 requirements map
to at least one task). Five findings remain: 1 MEDIUM and 4 LOW. Constitution Principle 3 does
not block `/speckit.implement`. This was a read only run on `856d316`.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | research.md:L137-L138, L272-L273; contracts/frontend.md:L213; data-model.md:L131-L132; spec.md:L211 (FR-005), L215 (FR-009); tasks.md:L101 (T021), L102 (T022) | The rerun 4 fix replaced "the throttled message" with the API `detail` for 429, and split 429 from 5xx and network failures (fixed texts plus manual `Retry`) in FR-005, FR-009, T021, T022, and contract section 3. The supporting docs still say "throttled message", "connection or throttled message", or "API or connection message", and omit the 5xx case. | Use "API `detail`" in research R6/R11 and contract section 5.1. Name the 5xx fixed message and manual `Retry` in research R6 and data-model state transition 3, or point those lines at contract section 3. |
| D1 | Duplication | LOW | spec.md:L285 (FR-046), L317 (SC-013) | SC-013 restates FR-046's browser suite coverage list almost word for word, adding only the CI pass outcome. | Keep FR-046 as the normative rule; make SC-013 a short measurable outcome that references FR-046. |
| D2 | Duplication | LOW | spec.md:L225 (FR-016), L308 (SC-004) | SC-004 repeats FR-016's pagination, filter, and empty state rules verbatim. | Shorten SC-004 to the outcome check or cross reference FR-016. |
| I2 | Inconsistency | LOW | tasks.md:L102 (T022); spec.md:L211 (FR-005), L215 (FR-009); contracts/frontend.md:L153 | T022 forbids any `Retry` control on a 429, while the spec and the 429 error table row only require stopping automatic retries. The stricter rule exists only in the task. | Add "no manual `Retry` control" to FR-005, FR-009, or the 429 row, or drop it from T022. |
| I3 | Inconsistency | LOW | tasks.md:L257 (T041), L100 (T020), L362; spec.md:L311 (SC-007) | The earlier duplication fix moved token leak assertions to T020, but T041 still tags SC-007 even though its body now covers cookies, CSP, origins, and markup. | Remove SC-007 from T041's tag list, or add a brief storage check there. |

Five findings, well under the 50 row limit. No unresolved placeholders (TODO, TKTK, `???`, `<placeholder>`), and no vague adjectives lacking measurable criteria appear in the three core artifacts. `<base>` in T043 and `<tmp>` in T006 are documented substitutions with resolution instructions.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T018, T020 | |
| FR-002 | Yes | T018, T020 | |
| FR-003 | Yes | T014, T020, T021 | |
| FR-004 | Yes | T014, T020, T021 | |
| FR-005 | Yes | T015, T020, T021, T022 | I2 |
| FR-006 | Yes | T014, T020, T021 | |
| FR-007 | Yes | T014, T020, T021, T022 | |
| FR-008 | Yes | T020, T021, T023, T029 | |
| FR-009 | Yes | T018, T020, T021, T022 | I2 |
| FR-010 | Yes | T016, T024, T026 | |
| FR-011 | Yes | T012, T016, T024, T025 | |
| FR-012 | Yes | T012, T024, T025 | |
| FR-013 | Yes | T015, T024, T026 | |
| FR-014 | Yes | T013, T028, T030, T031 | |
| FR-015 | Yes | T006, T010, T041 | |
| FR-016 | Yes | T013, T015 | D2 |
| FR-017 | Yes | T023, T027, T028, T029, T030, T031, T032, T034 | |
| FR-018 | Yes | T011, T036, T037 | |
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
| FR-031 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-032 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-033 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-034 | Yes | T033, T035 | Range `FR-029 to FR-034` |
| FR-035 | Yes | T036, T037 | |
| FR-036 | Yes | T036, T037 | |
| FR-037 | Yes | T036, T038 | |
| FR-038 | Yes | T036, T037, T038 | |
| FR-039 | Yes | T039, T040 | |
| FR-040 | Yes | T039, T040 | |
| FR-041 | Yes | T002, T004, T006, T009, T041, T043 | |
| FR-042 | Yes | T006, T043 | |
| FR-043 | Yes | T004, T005, T017, T041, T042 | |
| FR-044 | Yes | T004, T005, T006, T041, T042 | |
| FR-045 | Yes | T015, T041 | |
| FR-046 | Yes | T003, T007, T019, T044 | D1 |
| SC-001 | Yes | T020, T027, T045 | Outcome criterion |
| SC-002 | Yes | T027, T029, T033, T036, T039, T045 | Buildable: no mocked screen data |
| SC-003 | Yes | T024, T039 | |
| SC-004 | Yes | T027, T033, T036 | D2 |
| SC-005 | Yes | T041 | Buildable: CSP header and meta fallback |
| SC-006 | Yes | T041 | Buildable: origin allowlist |
| SC-007 | Yes | T020, T041 | I3 |
| SC-008 | Yes | T020 | |
| SC-009 | Yes | T041, T043 | Buildable: canonical token file |
| SC-010 | Yes | T045 | Buildable: deploy artifact |
| SC-011 | Yes | T020 | |
| SC-012 | Yes | T024, T029, T033 | |
| SC-013 | Yes | T044 | Buildable: CI browser suite; D1 |

No SC item is a post launch business KPI, so all 13 stay in the inventory. Six require buildable work: SC-002, SC-005, SC-006, SC-009, SC-010, SC-013.

**Constitution Alignment Issues:**

- No CRITICAL conflict with a constitution MUST. Principle 3 holds: `tasks.md` is complete at
  44 tasks with phases, dependencies, checkpoints, and explicit FR/SC references.
  `management/`, `design-tokens/`, and `tests/test_management_frontend.py` do not exist, and the
  working tree is clean, so analyze ran before production code.
- Reviewer separation holds. `plan.md:L3` names `deepseek-v4.1-flash` as the builder; this run
  is Hy4 in a fresh session with the repository as the only shared context.
- Principle 3 blocks the next phase on an unresolved CRITICAL or HIGH finding. There are none,
  so the gate is clear.
- Principle 3 also makes the review report part of the feature record, and `docs/WORKFLOW.md`
  says the command writes nothing itself. This report is saved as
  `specs/008-management-frontend/reviews/analyze-2026-12-17-rerun5.md`. Nine earlier reports
  exist; the latest is `analyze-2026-12-17-rerun4.md`.
- Principle 4 holds. T006 requires type hints on every Python helper and checks JSDoc `@param`
  and `@returns` on every export. Complexity Justification holds through the six rows in
  `plan.md` Complexity Tracking, including `@playwright/test` as a dependency outside `uv`.
- Invariants I1 to I4 and the data layer query rules are addressed in the Constitution Check
  table in `plan.md`. No plan element widens API scoping or adds a stock write path.

**Unmapped Tasks:**

| Task | Reason |
|------|--------|
| T001 | No FR, SC, or story tag. The baseline check follows the `docs/WORKFLOW.md` handoff checklist. |

The other 43 tasks carry explicit requirement references. Phase 1 and Phase 2 omit `[Story]` by
the documented convention.

**Metrics:**

- Total Requirements: 59 (46 FR, 13 SC)
- Total Tasks: 44
- Coverage %: 100 (59 of 59 requirements with at least one task)
- Ambiguity Count: 0
- Duplication Count: 2
- Critical Issues Count: 0
- HIGH: 0, MEDIUM: 1, LOW: 4, findings total: 5

## Next Actions

No CRITICAL or HIGH issue blocks `/speckit.implement`. The MEDIUM finding is stale wording in
supporting docs, so fix it before implementation if you want the contract family fully aligned.

1. For I1, manually edit `specs/008-management-frontend/research.md` (R6, R11),
   `contracts/frontend.md` section 5.1, and `data-model.md` state transition 3 to use
   "API `detail`" for 429 and to name the 5xx fixed message with manual `Retry`.
2. For the LOW items, either `Run /speckit.specify with refinement` for D1, D2, and I2, or
   manually edit `spec.md` and `tasks.md`; I3 needs only a task tag change in `tasks.md:L257`.
3. Save this report as `specs/008-management-frontend/reviews/analyze-2026-12-17-rerun5.md`,
   then review and commit it. The agent does not commit or push.
4. Run `/speckit.implement` on the resulting snapshot.

## Remediation

Would you like me to suggest concrete remediation edits for the top 5 issues? No edits are
applied automatically.
