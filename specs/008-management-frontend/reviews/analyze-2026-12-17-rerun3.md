# Specification Analysis Report: M7 Management Platform Frontend

**Saved**: 2026-12-17 | **Feature**: `008-management-frontend` | **Reviewer model**: Hy4

Read only `/speckit.analyze` run on the artifact snapshot at `a4f39f2`
(`docs(008): align plan phases with refined tasks`). The working tree is clean on
`feature/008-management-frontend`, and `management/`, `design-tokens/`, and
`tests/test_management_frontend.py` do not exist yet, so the constitution gate "analyze before
code" holds. Context loaded: `spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`,
plus `contracts/frontend.md`, `research.md`, `data-model.md`, `quickstart.md`,
`checklists/requirements.md`, `docs/WORKFLOW.md`, `docs/GLOSSARY.md`, and `docs/MACRO.md` for
cross checks. The analyze command changed no files. At the Kyaor's request, this report was saved
afterwards as the feature record.

Kyaor, the analyze gate found 4 HIGH findings, so `/speckit.implement` is blocked by Principle 3
until they are fixed. Coverage is 100%, with 59 of 59 requirements mapped to at least one task
and no constitution MUST conflict in the artifact content.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Coverage Gap | MEDIUM | spec.md:L198, L227; tasks.md:L72 (T011), L213 (T036), L234 (T039) | The decimals and UTC offset edge case, plus FR-018's exact value rule, are implemented in `format.js`. No browser test seeds a decimal or UTC offset value and asserts the literal API string with the `UTC` label. | Add a decimal and UTC offset case to T036 or T039 that asserts the exact API string, the `UTC` label, and no client-side recalculation. |
| D1 | Duplication | LOW | tasks.md:L146, L169-L171, L194, L213, L217 (task prose); spec.md:L226 | "After every successful write, update the screen from the API response or a fresh read, never from a client-side guess" is repeated across many task descriptions and restates FR-017. | Keep FR-017 as the single normative statement and shorten task prose to "per FR-017". No duplicate requirements exist. |
| I1 | Inconsistency | HIGH | spec.md:L211 (FR-005), L215 (FR-009), L188; tasks.md:L100 (T021); contracts/frontend.md:L123-L131 | FR-005 says any failed renewal MUST clear the local session and return to sign in. FR-009, the unreachable API edge case, contract section 3 item 6, and T021 say a 429, 5xx, or network renewal failure keeps the stored session and shows a manual `Retry` control. | Narrow FR-005 to "a renewal refused as unauthenticated (401)". Name 429, 5xx, and network failures as keep-session cases with manual `Retry`. |
| I2 | Inconsistency | HIGH | tasks.md:L77 (T016), L78 (T017), L82 (checkpoint); plan.md:L229 | T016 requires the full eleven-route table with every signed-in route mapped to a screen module, and T017 requires importing the screen modules. Only `sign-in.js` exists in Phase 2; the other ten modules arrive in T023, T028, T030-T032, T034-T035, T037-T038, and T040. No task specifies lazy or guarded imports, so the Phase 2 checkpoint "the page boots" has no defined implementation. | Specify guarded dynamic imports that tolerate missing modules until their phase, or move the full route table and imports to T040 and state the Phase 2 route subset. |
| I3 | Inconsistency | HIGH | tasks.md:L55 (T004), L57 (T006), L58 (T007), L60, L82; plan.md:L228, L229 | T006's artifact file-list assert requires `styles.css`, `main.js`, and all screen modules, but T006 itself says those asserts become meaningful only at T009-T040 and are rerun in T044. T007 makes the blocking `tests` CI job run that pytest module from Phase 1. T004 already writes `index.html` pointing to `./main.js` while `main.js` lands in Phase 2. No skip or staging mechanism is defined, and the Phase 2 checkpoint claims "all source asserts pass" while the plan says "for the modules present" and "full asserts rerun in T044". | Define conditional skip or staged asserts in T006 keyed to file presence, or move the file-list and JSDoc asserts to a T044 task. Align the two checkpoint statements. |
| I4 | Inconsistency | HIGH | spec.md:L176 (US8 scenario 5), L313 (SC-009); plan.md:L29; tasks.md:L256 (T041); contracts/frontend.md:L58-L70 | US8 scenario 5 says a palette change applies when the site is "rebuilt or reloaded". The build copies `design-tokens/palette.css` to `dist/palette.css`, so a reload alone cannot pick up a source change. T041 tests only the rebuild path. | Change the wording to "rebuilt, then reloaded", and add a reload-without-rebuild negative case to T041 or drop the claim. |
| I5 | Inconsistency | MEDIUM | spec.md:L280 (FR-044); plan.md:L82-L84; tasks.md:L55 (T004), L56 (T005), L260 (T042); contracts/frontend.md:L65-L70; docs/MACRO.md:L142 | FR-044 requires the Content Security Policy "from decision 41", which takes `img-src` from per-deployment config. T004, T005, and T042 fix `img-src 'self'` with no config input. Contract section 2 justifies the narrowing, but the spec and plan do not record it. | Record the fixed `img-src 'self'` deviation in FR-044 or the Assumptions section, and in plan Constraints. Keep the contract justification. |
| I6 | Inconsistency | MEDIUM | tasks.md:L27 (Terminology), L76 (T015), L256 (T041); spec.md:L281 (FR-045); contracts/frontend.md:L99 | FR-045 now says "sign-in, renewal, and sign-out requests". T015, T041, and contract section 3 use "login" and "logout" in prose, while the tasks Terminology section reserves code spellings for identifiers. | Use "sign in", "sign out", "sign-in", and "sign-out" in prose. Keep `/api/auth/login/` and `/api/auth/logout/` as code spellings only. |
| I7 | Inconsistency | LOW | tasks.md:L58 (T007), L262 (T044) | T007 says the `management` job stays non-blocking "until T019 and T020 land", but its own note says the job passes only after T021-T023, and T044 removes the condition at the end. "Required (blocking)" also depends on branch protection settings that are out of scope. | Say the condition persists until T044 and use "blocking CI job" instead of "required". |
| I8 | Inconsistency | LOW | tasks.md:L52-L70 (task IDs) | T008 was removed by the last refinement. IDs jump from T007 to T009 and end at T045, giving 44 tasks. No task references T008, so no dependency is broken. | Keep the gap for stable IDs, or renumber in one dedicated pass. Do not renumber now. |
| U1 | Underspecification | MEDIUM | tasks.md:L70 (T009), L57 (T006); spec.md:L313 (SC-009); contracts/frontend.md:L352-L356 | T009 permits `transparent` and `currentColor` as non-colour keywords. T006 forbids "raw colour literal (hex, rgb, hsl, or named palette colour)" and SC-009 says zero raw colour values, with no exemption for those two keywords. A strict source assert would reject legitimate T009 styles. | State the exemption in T006, contract section 6, and SC-009, or remove the two keywords from T009. |

Eleven findings, under the 50 row limit. No unresolved placeholders (TODO, TKTK, `???`,
`<placeholder>`) appear in the three artifacts. No vague adjectives lack measurable criteria.

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T018, T020 | |
| FR-002 | Yes | T018, T020 | |
| FR-003 | Yes | T014, T020, T021 | |
| FR-004 | Yes | T014, T020, T021 | |
| FR-005 | Yes | T015, T020, T021, T022 | I1 conflict with T021 |
| FR-006 | Yes | T014, T020, T021 | |
| FR-007 | Yes | T014, T020, T021, T022 | |
| FR-008 | Yes | T020, T021, T023, T029 | |
| FR-009 | Yes | T018, T020, T021, T022 | |
| FR-010 | Yes | T016, T024, T026 | |
| FR-011 | Yes | T012, T016, T024, T025 | |
| FR-012 | Yes | T012, T024, T025 | |
| FR-013 | Yes | T015, T024, T026 | |
| FR-014 | Yes | T013, T028, T030, T031 | |
| FR-015 | Yes | T006, T010, T041 | |
| FR-016 | Yes | T013, T015 | |
| FR-017 | Yes | T023, T027, T028, T029, T030, T031, T032, T034 | D1 |
| FR-018 | Yes | T011, T037 | C1 |
| FR-019 | Yes | T020, T023 | |
| FR-020 | Yes | T029, T030 | |
| FR-021 | Yes | T029, T030 | Range `FR-020 to FR-026` |
| FR-022 | Yes | T029, T030 | |
| FR-023 | Yes | T029, T031 | |
| FR-024 | Yes | T029, T031 | |
| FR-025 | Yes | T029, T032 | |
| FR-026 | Yes | T029, T032 | |
| FR-027 | Yes | T027, T028 | |
| FR-028 | Yes | T027, T028 | |
| FR-029 | Yes | T033, T034 | Range `FR-029 to FR-034` |
| FR-030 | Yes | T033, T034 | |
| FR-031 | Yes | T033, T034 | |
| FR-032 | Yes | T033, T034 | |
| FR-033 | Yes | T033, T034 | |
| FR-034 | Yes | T033, T035 | |
| FR-035 | Yes | T036, T037 | |
| FR-036 | Yes | T036, T037 | |
| FR-037 | Yes | T036, T038 | |
| FR-038 | Yes | T036, T037, T038 | |
| FR-039 | Yes | T039, T040 | |
| FR-040 | Yes | T039, T040 | |
| FR-041 | Yes | T002, T004, T006, T009, T041, T043 | |
| FR-042 | Yes | T006, T043 | |
| FR-043 | Yes | T004, T005, T017, T041, T042 | |
| FR-044 | Yes | T004, T005, T006, T041, T042 | I5 |
| FR-045 | Yes | T015, T041 | I6 |
| FR-046 | Yes | T003, T007, T019, T044 | |
| SC-001 | Yes | T020, T027, T045 | Outcome criterion |
| SC-002 | Yes | T027, T029, T033, T036, T039, T045 | Buildable: no mocked screen data |
| SC-003 | Yes | T024, T039 | |
| SC-004 | Yes | T027, T033, T036 | |
| SC-005 | Yes | T041 | Buildable: CSP header and meta fallback |
| SC-006 | Yes | T041 | Buildable: origin allowlist |
| SC-007 | Yes | T020, T041 | |
| SC-008 | Yes | T020 | |
| SC-009 | Yes | T041, T043 | Buildable: canonical token file; I4, U1 |
| SC-010 | Yes | T045 | Buildable: deploy artifact and config |
| SC-011 | Yes | T020 | |
| SC-012 | Yes | T024, T029, T033 | |
| SC-013 | Yes | T044 | Buildable: CI browser suite |

No SC item is a post-launch business KPI, so all 13 stay in the inventory. Six add buildable
verification work: SC-002, SC-005, SC-006, SC-009, SC-010, SC-013.

**Constitution Alignment Issues:**

- No CRITICAL conflict with a constitution MUST in spec, plan, or tasks. Principle 3 holds:
  `tasks.md` is complete at 44 tasks with phases, dependencies, checkpoints, and explicit FR/SC
  references. `management/`, `design-tokens/`, and `tests/test_management_frontend.py` do not
  exist, and the working tree is clean on `feature/008-management-frontend`, so analyze ran before
  production code.
- Reviewer separation holds. `plan.md:L3` names `deepseek-v4.1-flash` as the builder; this run is
  Hy4 in a fresh session with the repository as the only shared context.
- Principle 3 says "An unresolved CRITICAL or HIGH finding blocks the next phase." The 4 HIGH
  findings (I1 to I4) therefore block `/speckit.implement` until fixed.
- Principle 3 says the review report is part of the feature record, and `docs/WORKFLOW.md` says the
  command writes nothing, so the saved file is the only record. Seven reports exist in
  `specs/008-management-frontend/reviews/`, the latest being `analyze-2026-12-17-rerun2.md`.
  Commit `396883c` ("resolve analyze rerun 7 findings") has no matching saved report. This run
  needs the Kyaor to save it as
  `specs/008-management-frontend/reviews/analyze-2026-12-17-rerun3.md`.
- Principle 4 holds. T006 requires type hints on every Python helper, a Ruff clean module, and
  JSDoc `@param` and `@returns` checks. Complexity Justification holds through the six rows in
  `plan.md` Complexity Tracking.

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
- Ambiguity Count: 0
- Duplication Count: 1 (task prose only; 0 duplicate requirements)
- Critical Issues Count: 0
- HIGH: 4, MEDIUM: 4, LOW: 3, findings total: 11

## Next Actions

Resolve the 4 HIGH findings before `/speckit.implement`. Constitution Principle 3 blocks the phase
while any HIGH finding is unresolved.

1. Run `/speckit.specify` with refinement to fix I1 (narrow FR-005), I4 (palette rebuild wording),
   and I5 (record the `img-src 'self'` deviation). Add the C1 decimal and UTC offset case to the
   spec's edge cases or leave it as a test task.
2. Run `/speckit.tasks` with refinement to fix I2 (guarded dynamic imports or a T040 route table),
   I3 (T006 gating and aligned checkpoints), U1 (colour keyword exemption), and I6 (sign-in and
   sign-out prose).
3. Manually edit `tasks.md` for the LOW items I7, I8, and D1 if you want them cleaned up.
4. Save this report as `specs/008-management-frontend/reviews/analyze-2026-12-17-rerun3.md` and
   commit it. The agent does not commit or push.
5. Rerun `/speckit.analyze` on the committed snapshot to confirm zero HIGH findings.

## Remediation

Would you like me to suggest concrete remediation edits for the top 4 issues? No edits are applied
automatically.
