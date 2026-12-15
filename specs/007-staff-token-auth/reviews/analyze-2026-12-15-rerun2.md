# Analyze Report: M7 Split Frontend Auth: Bearer Tokens and CORS

**Feature**: `specs/007-staff-token-auth`
**Phase**: Analyze, phase 7 in `docs/WORKFLOW.md`, rerun 2 after earlier fix passes
**Date**: 2026-12-15
**Reviewer model**: `hy4`, fresh session
**Artifacts read**: `spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`,
`docs/WORKFLOW.md`, `reviews/analyze-2026-12-15.md`, `reviews/analyze-2026-12-15-rerun.md`.
Supporting docs checked for fact verification: `research.md`, `data-model.md`,
`contracts/api.md`, `quickstart.md`, `checklists/requirements.md`, `checklists/security.md`.

All three artifacts exist, `tasks.md` is complete with 23 tasks, the working tree is clean, and
no feature code has been written yet. No `.specify/extensions.yml` exists, so no before-analyze
or after-analyze hooks were checked or run.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Underspecification | MEDIUM | tasks.md:T005 | "session scoped `caplog` assertion" cannot be built as written. In pytest 9.2.0, `caplog` is a function-scoped fixture (`@fixture` in `_pytest/logging.py`), so a session-scoped fixture that requests it raises ScopeMismatch. SC-006's suite-wide leak claim rests on this mechanism. | Specify a session-scoped custom `logging.Handler` in `tests/conftest.py`, or an autouse function-scoped `caplog` check, and state how it recognizes issued and presented tokens. |
| C2 | Underspecification | MEDIUM | tasks.md:T004, T003; research.md:R7 | T004 requires `SimpleRateThrottle` subclasses reading `settings.AUTH_LOGIN_THROTTLE_RATE` and `AUTH_REFRESH_THROTTLE_RATE`. No task adds `REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]`, and DRF's `get_rate()` reads `THROTTLE_RATES[scope]` and raises `ImproperlyConfigured` when the scope is absent. R7 implies reading settings per instance, but tasks.md never names the mechanism. | State in T004 that each class overrides `get_rate()` (or sets `rate`) from its custom setting, keeping distinct `scope` values. T006's `override_settings` test then works. |
| C3 | Underspecification | LOW | tasks.md:T020 | T020 mixes a test assertion with a "read-only inspection" of `src/core/settings.py`, `src/core/authentication.py`, and `src/apps/shop/api.py`. It does not say where the inspection result is recorded, unlike T001, T021, T022, and T023. | Record the inspection result in `tasks.md`, or fold the claim into the existing assertion about `DEFAULT_AUTHENTICATION_CLASSES`. |
| D1 | Constitution | CRITICAL | constitution.md Principle 4; plan.md:L84; tasks.md:T021 | Principle 4 says "All code must include basic type hints". The plan gate claims PASS on the narrower evidence "New service functions are typed", and T021 checks type hints only in `src/apps/identity/services.py`. The other 12 new or changed files have no type-hint check. Under this command's constitution authority, that is a dilution of a MUST, so the artifacts must change. | Broaden the plan gate evidence and T021 to confirm basic type hints on every new or changed code file, including `src/core/cors.py`, `src/core/authentication.py`, `src/apps/identity/throttles.py`, `views.py`, `serializers.py`, and `models.py`. If the principle itself should be narrower, that needs a separate constitution amendment. |
| D2 | Constitution | LOW | constitution.md Principle 3; docs/WORKFLOW.md "The two model roles"; reviews/*.md | Reviewer separation cannot be verified from the repository. No artifact records the builder model. This run is `hy4` (`PI_MODEL=hy4`) in a fresh session, matching the earlier rerun report's reviewer model. | Record the builder model id in the feature record, for example in the `plan.md` header, so the separation gate is checkable. |
| E1 | Coverage Gap | MEDIUM | spec.md:L161 (FR-013); tasks.md:T005, T007, T010, T012 | FR-013's clause "a family created by a self-service password change gets its own fresh 30 day deadline" has no explicit test. T005 only proves the fresh pair works immediately; T012 proves rotation does not extend an existing family deadline. | Add a case in T005 or T012 asserting the password-change family's `expires_at` is a new 30 day window and that renewal within it does not move it. |
| E2 | Coverage Gap | MEDIUM | spec.md:L204 (SC-008); tasks.md:T003, T006, T012 | SC-008 requires both limits to change in configuration without a code change and another client IP to stay unaffected. T006 tests `override_settings` only for `AUTH_LOGIN_THROTTLE_RATE` and only login for the second IP. T012's renewal cases cover 429 only. | Add a renewal `AUTH_REFRESH_THROTTLE_RATE` override case and a second-client-IP renewal case to T012. |
| E3 | Coverage Gap | MEDIUM | spec.md:L211 (Assumptions); spec.md:L217-218 (Out of Scope); tasks.md (all tasks) | The Assumptions section contains a MUST: "The management frontend MUST coordinate refresh across its browser tabs". That frontend is Out of Scope, no task covers it, and no acceptance scenario or test proves it. FR-014 covers only the server-side race consequence. | Reclassify it as a consumer-facing assumption, or add an acceptance scenario and a task if it is genuinely in scope, or move it to the frontend milestone in `docs/MACRO.md`. |
| F1 | Inconsistency | MEDIUM | spec.md:L190, L151, L161; plan.md:L20 | "Token family: The chain of refresh tokens issued from one sign in" and "one `TokenFamily` per sign in" conflict with FR-007B and FR-013, which create a fresh family from a self-service password change without a sign in. | Redefine a family as created by one credential event (sign in or self-service password change) and update the plan Summary. |
| F2 | Inconsistency | MEDIUM | plan.md:L161 (Traceability); tasks.md:T009, T011, T014, T016 | The FR-009 traceability row names `core/authentication.py`, `core/settings.py`, and `identity/services.py`, but the tasks emit token response bodies in `identity/views.py` and `identity/serializers.py`. Those files are absent from the row. | Add `identity/views.py` and `identity/serializers.py` to the FR-009 row, plus the tests that prove SC-006. |
| F3 | Inconsistency | LOW | spec.md:L3; plan.md:L3; tasks.md:T001 | Both artifacts label the field "**Branch**" while saying it is a feature directory convention, not the git branch. T001 records `git branch --show-current`, and the repo is on `master`. | Relabel the field as "Feature directory" in both artifacts. |
| F4 | Inconsistency | LOW | spec.md User Stories and Edge Cases; tasks.md:T005, T006, T012, T015, T017; plan.md Summary | Terminology drift. The spec says "sign in", "sign out", and "renewal". Tasks and plan say "LoginView", "LogoutView", "login throttling", and "refresh". | Add a short terminology note in `tasks.md`, or use spec terms in task prose. No execution impact. |
| F5 | Inconsistency | LOW | tasks.md:L14-19 (Format); T001-T004, T021-T023 | The format section declares `[Story]` for every task, but seven setup, foundational, and polish tasks carry no story tag. | State in the Format section that cross-cutting phases omit `[Story]`. |

No near-duplicate requirements were found. The overlaps around FR-004/FR-005, FR-012, and
FR-021 are recorded as deliberate in `checklists/requirements.md`. No unresolved placeholders,
TODOs, or `[NEEDS CLARIFICATION]` markers exist. The vague-sounding phrases ("short lifetime",
"basic per-client-IP throttling") are quantified by 900 seconds, 2592000 seconds, 10/min, and
30/min.

**Coverage Summary Table:**

SC-001 is excluded as a user outcome metric needing no buildable work. `plan.md` says it is
design intent only, and T023 records a manual observation.

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T005, T007, T009 | Sign in returns profile plus pair |
| FR-002 | Yes | T005, T009 | Identical refusal message |
| FR-003 | Yes | T005, T010, T012, T013 | Deactivated account refused |
| FR-004 | Yes | T005, T008 | Bearer `Authorization` header |
| FR-005 | Yes | T005, T008, T017, T019 | Missing, malformed, expired token refused |
| FR-006 | Yes | T008, T009, T019, T020 | No session cookie on JSON API |
| FR-007 | Yes | T005, T007 | Live user state on every request |
| FR-007A | Yes | T005, T007, T010, T011 | Credential change cut-off and reactivation |
| FR-007B | Yes | T005, T010, T011 | Self change pair, admin change no pair |
| FR-008 | Yes | T005, T019, T020, T022 | Existing role and store rules unchanged |
| FR-009 | Yes | T005, T012, T014 | Leakage assertions; see C1 and F2 |
| FR-010 | Yes | T003, T005, T007, T015 | 15 minute access lifetime |
| FR-011 | Yes | T012, T013, T014 | Single-use rotation |
| FR-012 | Yes | T012, T013 | Reuse revokes family |
| FR-013 | Yes | T003, T007, T012, T013 | Fixed 30 day deadline; see E1 |
| FR-014 | Yes | T012, T013 | Simultaneous renewal race |
| FR-015 | Yes | T015, T016 | Sign out revokes family |
| FR-016 | Yes | T012, T013, T014 | Generic renewal refusal body |
| FR-017 | Yes | T017, T018 | Explicit allowlist, no wildcard |
| FR-018 | Yes | T017, T018 | Allow-origin and preflight methods |
| FR-019 | Yes | T017, T018 | Unlisted origin gets no permission |
| FR-020 | Yes | T017, T018 | No cross-origin credentials |
| FR-021 | Yes | T017, T019 | CORS is not authorization |
| FR-022 | Yes | T017, T018 | Second origin by configuration only |
| FR-023 | Yes | T017, T018 | Exact scheme, host, port match |
| FR-024 | Yes | T019, T020 | Admin session sign in kept |
| FR-025 | Yes | T019, T020 | Public shop anonymous |
| FR-026 | Yes | T003, T004, T006, T009 | Sign-in throttle 10/min |
| FR-027 | Yes | T003, T004, T012, T014 | Renewal throttle 30/min; see C2 |
| SC-001 | N/A (excluded) | T023 (manual observation) | User outcome metric |
| SC-002 | Yes | T005, T017, T019, T022 | Zero authorization regressions via full suite |
| SC-003 | Yes | T012, T013 | Spent token family revocation |
| SC-004 | Yes | T012, T013 | Absolute deadline never moves |
| SC-005 | Yes | T017, T018 | Allowlist and no credentials header |
| SC-006 | Yes (partial) | T005, T012, T014, T022 | Suite-wide mechanism unbuildable as written; see C1 |
| SC-007 | Yes | T019, T020 | Admin and public shop boundary |
| SC-008 | Yes (partial) | T003, T006, T012, T023 | Renewal configurability and second IP untested; see E2 |

**Constitution Alignment Issues:**

- D1 is the blocking issue. Principle 4 says "All code must include basic type hints", and the
  plan gate plus T021 narrow that check to `src/apps/identity/services.py`. Per this command's
  constitution authority, the spec, plan, or tasks must be adjusted. I did not reinterpret the
  principle.
- Principle 3 review gate: `tasks.md` is complete (23 tasks), the working tree is clean, and no
  feature code exists. `src/core/cors.py`, `src/apps/identity/throttles.py`, migration
  `0004_tokens_and_token_version.py`, and the four new test files are all absent. Phase order
  holds, and this analyze run is the required gate before production code.
- Principle 3 reviewer separation: see D2. The builder model is not recorded in the repository.
- Principle 3 report record: `docs/WORKFLOW.md` requires the analyze report to be saved as
  `specs/NNN-slug/reviews/analyze-YYYY-MM-DD.md` and says the command writes nothing itself.
  Two reports already exist for 2026-12-15. Kyaor needs to save and commit this run's report,
  using a suffix since today's filename is taken.
- Principle 1 (domain boundary): PASS. `core` calls public `identity.services`; no context
  imports another context's models.
- Principle 2 (Ponytail): PASS. No new dependency. `django-cors-headers>=4.9` and
  `djangorestframework>=3.18` are in `pyproject.toml` and `uv.lock`. Complexity Tracking
  justifies the two collections, the exact-origin middleware subclass, and
  `User.token_version`.
- Invariants I1 to I4 and data layer rules: no conflict found. `DEFAULT_AUTO_FIELD` is
  `django_mongodb_backend.fields.ObjectIdAutoField`; `core/transactions.retry_on_conflict` and
  `django_mongodb_backend.transaction.atomic` exist; the plan uses the MongoDB atomic, not the
  Django no-op.

**Unmapped Tasks:**

T001, T021, T022, and T023 have no FR or SC key. They are baseline, lint, full-suite, and
quickstart evidence tasks mapped to Principle 4 and `docs/WORKFLOW.md`, so they are not
orphaned. No other task lacks a requirement or story mapping.

**Metrics:**

- Total Requirements: 37 (29 FR, 8 SC)
- Requirements assessed for coverage: 36 (SC-001 excluded as a user outcome metric)
- Total Tasks: 23
- Coverage %: 100 (36 of 36 assessed keys have at least one task)
- Ambiguity Count: 0
- Duplication Count: 0
- Critical Issues Count: 1 (D1)
- High Issues Count: 0
- Total Findings: 13 (1 CRITICAL, 7 MEDIUM, 5 LOW)

## Next Actions

Resolve D1 before `/speckit.implement`. Principle 3 says an unresolved CRITICAL or HIGH finding
blocks the next phase. The MEDIUM findings do not block the phase, but C1 and C2 are cheap fixes
that protect SC-006 and FR-026/FR-027 test coverage.

- D1, C1, C2, C3, E1, E2, F5: `Run /speckit.tasks` with refinement to widen the type-hint gate,
  name the throttle rate mechanism, fix the caplog mechanism, add the two missing test cases,
  and document the format exception.
- E3, F1, F3: `Run /speckit.specify` with refinement to reclassify the frontend tab MUST,
  redefine "Token family", and relabel "Branch".
- F2, D2: `Run /speckit.plan` to update the FR-009 traceability row and record the builder model.
- F4: `Manually edit tasks.md` to add a short terminology note.
- Kyaor: save this report under `specs/007-staff-token-auth/reviews/` and commit it, since
  analyze is read-only.
- After the fixes, rerun `/speckit.analyze` on a reviewer model in a fresh session, as
  `docs/WORKFLOW.md` requires.
