## Specification Analysis Report

Prerequisite check returned `FEATURE_DIR=/home/kyaor.guest/Documents/Projects/CoffeeShopManagement/specs/007-staff-token-auth`. All three core artifacts exist. `tasks.md` has 23 tasks. No `.specify/extensions.yml` exists, so no before-analyze hooks were checked or run. This is a read-only report.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| F1 | Inconsistency | HIGH | `spec.md:L128` (Edge Cases), `spec.md:L96-97` (US4 scenarios 6, 7), `spec.md:L172` (FR-022) | The edge case says "No origin allowlist is configured outside local development. No cross-origin request is permitted". Read literally, production has no allowlist. US4 scenario 6 says the deployment configuration lists the management origin and later the shop origin, scenario 7 says the production allowlist is an explicit list, and FR-022 requires both origins by configuration alone. FR-017 also forbids wildcards "including in local development", which presumes a local allowlist. No task asserts the empty-allowlist case. | Reword as a condition: "When no origin allowlist is configured, no cross-origin request is permitted". Add an explicit `CORS_ALLOWED_ORIGINS=[]` case to T017; T018's `env.list("CORS_ALLOWED_ORIGINS", default=[])` already implements that state. |
| F2 | Inconsistency | MEDIUM | `plan.md:L34-37` (Terminology note), `plan.md:L14`, `L53-54`, `L89`, `L138-141`, `L151`; `tasks.md:L24-26` | The plan note says prose uses "sign in", "sign out", and "renewal". Plain prose still says "logout", "session login", "concurrent refresh race", "login and renewal rate classes", "refresh route, logout", and "login, bearer, logout". The matching note in `tasks.md` is accurate. | Align plan prose to the spec words, or narrow the note so it only exempts class, setting, route, and field identifiers. |
| F3 | Inconsistency | MEDIUM | `tasks.md:L178` (Phase 7 deps), `tasks.md:L146` (T019), `tasks.md:L96` (T014) | Phase 7 "depends on US1 and US4", and Phase 6 says US4 can run alongside US2 and US3. T019 resolves routes in `src/apps/identity/urls.py`, excludes `auth/refresh/`, and says its cases "may pass after US1 to US4". T014 creates `auth/refresh/` in US2, which is not in Phase 7's dependency chain. T019 can therefore run before that route exists, making its exclusion vacuous and its "every other protected staff route" sweep incomplete. Its "after US1 to US4" phrase also contradicts the declared dependency. | Add US2 (T014) to the Phase 7 dependency line, or have T019 derive routes dynamically after US2 and restate its ordering note. |
| C1 | Underspecification | MEDIUM | `tasks.md:L146` (T019), `plan.md:L126-155` (Project Structure), `plan.md:L133-136` (Traceability) | T019 names `src/core/urls.py`, `src/apps/shop/public_urls.py`, `src/apps/shop/api.py`, and the `make_shop_product` and `make_online_stock` fixtures as its verification surface. The plan's Project Structure and Testing sections name none of them; only `apps/shop/api.py` appears in Traceability as unchanged. All of these files and fixtures exist in the repo, so the task does not invent them, but the plan does not define this surface. | Add the URL modules and fixture names to the plan's Project Structure or Testing section, or state in T019 that they are existing untouched files. |
| B1 | Ambiguity | MEDIUM | `spec.md:L91` (US4 scenario 1), `spec.md:L168` (FR-018), `tasks.md:L128` (T017), `tasks.md:L132` (T018), `contracts/api.md` (CORS) | FR-018 requires a preflight to permit "the methods and request headers the API uses, including `Authorization` and JSON content type". "JSON content type" names a media type value, not a request header. T018 and the contract implement `Content-Type` in `CORS_ALLOW_HEADERS`, and T017 repeats the spec phrase. The criterion is ambiguous between the header name and the `application/json` value. | Say "`Content-Type` header" in FR-018, US4 scenario 1, and T017, matching T018 and the contract. |

No near-duplicate requirements were found. `checklists/requirements.md` records the FR-004/FR-005, FR-012, and FR-021 overlaps as deliberate. No TODO, TKTK, `???`, or `[NEEDS CLARIFICATION]` markers exist in the three artifacts. "Short lifetime", "configurable limit", and "basic per-client-IP throttling" are quantified by 900 seconds, 2592000 seconds, `10/min`, and `30/min`.

**Coverage Summary Table:**

SC-001 is excluded from the buildable inventory. `plan.md:L63-65` calls it design intent only, and T023 records a manual observation.

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T005, T007, T009 | Sign in returns profile plus pair |
| FR-002 | Yes | T005, T009 | Identical refusal message; existing `INVALID_CREDENTIALS` path kept |
| FR-003 | Yes | T005, T010, T012, T013 | Deactivated account refused for sign in and renewal |
| FR-004 | Yes | T005, T008 | Bearer `Authorization` header |
| FR-005 | Yes | T005, T008, T017, T019 | Missing, malformed, expired token refused |
| FR-006 | Yes | T008, T009, T019, T020 | No session cookie on JSON API |
| FR-007 | Yes | T005, T007, T008 | Live user state on every request |
| FR-007A | Yes | T005, T007, T010, T011 | Credential change cut-off and reactivation |
| FR-007B | Yes | T005, T010, T011 | Self change pair, admin change no pair |
| FR-008 | Yes | T005, T019, T020, T022 | Existing role and store rules unchanged; full suite runs through the bearer fixture |
| FR-009 | Yes | T005, T012, T014 | Leakage assertions; T012 now permits the success renewal pair |
| FR-010 | Yes | T003, T005, T007, T015 | 15 minute access lifetime |
| FR-011 | Yes | T012, T013, T014 | Single-use rotation |
| FR-012 | Yes | T012, T013 | Reuse revokes family |
| FR-013 | Yes | T003, T005, T007, T012, T013 | Fixed 30 day deadline, fresh password change deadline asserted |
| FR-014 | Yes | T012, T013 | Simultaneous renewal race |
| FR-015 | Yes | T015, T016 | Sign out revokes family |
| FR-016 | Yes | T012, T013, T014 | Generic renewal refusal body |
| FR-017 | Yes | T017, T018 | Explicit allowlist, no wildcard |
| FR-018 | Yes | T017, T018 | Allow-origin and preflight methods and headers; see B1 |
| FR-019 | Yes | T017, T018 | Unlisted origin gets no permission |
| FR-020 | Yes | T017, T018 | No cross-origin credentials |
| FR-021 | Yes | T017, T019 | CORS is not authorization |
| FR-022 | Yes | T017, T018 | Second origin by configuration only; see F1 |
| FR-023 | Yes | T017, T018 | Exact scheme, host, port match |
| FR-024 | Yes | T019, T020 | Admin session sign in kept |
| FR-025 | Yes | T019, T020 | Public shop anonymous |
| FR-026 | Yes | T003, T004, T006, T009 | Sign-in throttle 10/min |
| FR-027 | Yes | T003, T004, T012, T014 | Renewal throttle 30/min |
| SC-001 | N/A (excluded) | T023 (manual observation) | User outcome metric |
| SC-002 | Yes | T005, T017, T019, T022 | Zero authorization regressions via full suite |
| SC-003 | Yes | T012, T013 | Spent token family revocation |
| SC-004 | Yes | T005, T012, T013 | Absolute deadline never moves |
| SC-005 | Yes | T017, T018 | Allowlist and no credentials header |
| SC-006 | Yes | T005, T012, T014, T022 | Session-scoped `logging.Handler` from T005 |
| SC-007 | Yes | T019, T020 | Admin and public shop boundary |
| SC-008 | Yes | T003, T006, T012, T023 | Configurable rates, throttled IP, second IP unaffected |

**Constitution Alignment Issues:** None. No constitution MUST is diluted or contradicted.

- Principle 3 review gate: `tasks.md` is complete with 23 tasks, the working tree is clean, and no feature code exists. `src/core/cors.py`, `src/apps/identity/throttles.py`, migration `0004_tokens_and_token_version.py`, and the four new test files are absent. Phase order holds.
- Principle 3 reviewer separation: `plan.md` records builder `deepseek-v4.1-flash`; this run is `hy4` (`PI_MODEL=hy4`) in fresh session `PI_SESSION_ID=01a27b85-7cc9-72b6-94e5-4a263005a1ee`. The separation is checkable and holds.
- Principle 3 report record: `docs/WORKFLOW.md` requires the report saved as `specs/NNN-slug/reviews/analyze-YYYY-MM-DD.md`. Analyze writes nothing itself, so Kyaor must save it.
- Principle 4: the plan gate and T021 agree on "every new or changed code file declares basic type hints".
- Principle 1 and Principle 2: `core` calls public `identity.services`, no context imports another context's models, and no new dependency is added. `django-cors-headers>=4.9` and `djangorestframework>=3.18` are already in `pyproject.toml`. Complexity Tracking justifies the two collections, the exact-origin middleware subclass, and `User.token_version`.
- Invariants I1 to I4 and data layer rules: no conflict found. `DEFAULT_AUTO_FIELD` is `django_mongodb_backend.fields.ObjectIdAutoField`, and the plan uses the MongoDB atomic, not the Django no-op.

**Unmapped Tasks:** T001, T021, T022, and T023 carry no FR or SC key. They are baseline, lint, full-suite, and quickstart evidence tasks mapped to Principle 4 and `docs/WORKFLOW.md`; T023 also records the SC-001 observation. No other task lacks a requirement or story mapping.

**Metrics:**

- Total Requirements: 37 (29 FR, 8 SC)
- Requirements assessed for coverage: 36 (SC-001 excluded as a user outcome metric)
- Total Tasks: 23
- Coverage %: 100 (36 of 36 assessed keys have at least one task)
- Ambiguity Count: 1
- Duplication Count: 0
- Critical Issues Count: 0
- High Issues Count: 1
- Total Findings: 5 (1 HIGH, 4 MEDIUM)

## Next Actions

One HIGH issue exists, so resolve it before `/speckit.implement`. Constitution Principle 3 says an unresolved CRITICAL or HIGH finding blocks the next phase.

1. F1: `Run /speckit.specify with refinement` to reword `spec.md:L128` as a condition on missing configuration. Then `Run /speckit.tasks with refinement` to add the empty-allowlist case to T017.
2. F3: `Run /speckit.tasks with refinement` to add US2 (T014) to the Phase 7 dependency line and restate the T019 ordering note.
3. B1: `Run /speckit.specify with refinement` to replace "JSON content type" with "`Content-Type` header" in FR-018 and US4 scenario 1, then `Run /speckit.tasks with refinement` to match T017.
4. F2 and C1: `Run /speckit.plan` to align the terminology note's claim with the prose and to name the T019 verification surface.
5. Kyaor, save this report for the feature record, for example as `specs/007-staff-token-auth/reviews/analyze-2026-12-15-rerun5.md`. Analyze does not write files, so the save needs your approval and action.
6. After any artifact fix, rerun `/speckit.analyze` on a reviewer model in a fresh session, as `docs/WORKFLOW.md` requires.

## Remediation Offer

Would you like me to suggest concrete remediation edits for the top 3 issues? No edits are applied automatically by the analyze command.
