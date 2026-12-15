## Specification Analysis Report

Feature: `specs/007-staff-token-auth/` | Run: 2026-12-15 rerun 6 | Reviewer: `hy4`, fresh session `01a27b95-0ace-7420-9a19-4f03a6402ebe`

Prerequisite check: `.specify/scripts/bash/check-prerequisites.sh --json --require-spec --require-tasks --include-tasks` returned `FEATURE_DIR=/home/kyaor.guest/Documents/Projects/CoffeeShopManagement/specs/007-staff-token-auth` and `AVAILABLE_DOCS` with `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `tasks.md`. `spec.md`, `plan.md`, and `tasks.md` all exist. No `.specify/extensions.yml` exists, so no before-analyze or after-analyze hooks were checked or run. The analysis itself is read-only; the Kyaor explicitly approved saving this report file.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Underspecification | MEDIUM | `specs/007-staff-token-auth/quickstart.md:L83-99` (step 6), `tasks.md:L159` (T023), `spec.md:L150-151` (FR-007A, FR-007B) | Quickstart step 6 says "Sign in again and keep both the access and refresh token" but gives no sign in command. Its curl calls reuse `$ACCESS` and `$REFRESH` from step 3. Step 4 already spent `$REFRESH` and revoked its whole family, so the final 401 does not prove password change revocation. The expected line also says "The new access token works immediately" with no call that uses it. T023 must record password change results from this guide. | Add the sign in command that rebinds `ACCESS` and `REFRESH` in step 6, use that fresh `REFRESH` in the final renewal 401 check, and add a call with the new access token from the PATCH response. Alternatively, have T023 record the exact reason the step cannot run, as T023 already allows. |
| F1 | Inconsistency | LOW | `checklists/security.md:L60` (CHK033), `spec.md:L128` (Edge Cases), `reviews/analyze-2026-12-15-rerun5.md` (F1 fix) | CHK033 still asks "Is behavior defined when no origin allowlist is configured outside development?" The rerun 5 F1 fix reworded the edge case to "When no origin allowlist is configured, no cross-origin request is permitted." The checked item points at Spec §Edge Cases, so the stale qualifier "outside development" remains in the feature record. | Reword CHK033 to "Is behavior defined when no origin allowlist is configured?" No execution impact. |
| F2 | Inconsistency | LOW | `plan.md:L14`, `plan.md:L34-37` (Terminology note), `tasks.md:L85`, `tasks.md:L140`, `tasks.md:L24-26` (Terminology note) | Residual terminology drift. Plan Summary says "logout and password change revocation", the Phase 4 Goal says "refresh rotates a single-use token", and the US5 Goal says "Django admin session login still works". The spec words are "sign in", "sign out", and "renewal". The plan note carves out only "when naming routes and test areas", and the tasks note claims task prose uses the spec words. | Align those three phrases with the spec words, or widen the notes' carve-out to cover plain prose too. Style only, no execution impact. |
| B1 | Ambiguity | LOW | `tasks.md:L174`, `tasks.md:L176-177`, `tasks.md:L240-242` (Parallel Team Strategy) | Phase 6 says "once US1 completes, US4 can run alongside US2 and US3", while Phase 5 says US3 depends on US1 and US2, and the Parallel Team Strategy has a developer writing US3 tests and views while another takes US2. Read as three way parallelism, the sentence contradicts the declared dependency. Read as "alongside US2, or alongside US3", it is consistent. The execution intent is ambiguous. | Reword to "US4 can run alongside US2, or alongside US3 after US2 completes", and align the Parallel Team Strategy line with T016's T013 dependency. |

No near-duplicate requirements were found. `checklists/requirements.md` records the FR-004/FR-005, FR-012, and FR-021 overlaps as deliberate. No TODO, TKTK, `???`, `[NEEDS CLARIFICATION]`, or `<placeholder>` markers exist in the three core artifacts. "Short lifetime", "configurable limit", and "basic per-client-IP throttling" are quantified by 900 seconds, 2592000 seconds, `10/min`, and `30/min`. The "generic 401 body" used by T012, T013, and T014 is spelled out as `{"detail": "Invalid refresh token."}` in `contracts/api.md`, which `tasks.md` lists as a prerequisite. The prior rerun 5 findings (F1, F2, F3, C1, B1) are all resolved in the current artifacts.

**Coverage Summary Table:**

SC-001 is excluded from the buildable inventory as a user outcome metric. `plan.md:L63-65` calls it design intent only, and T023 records a manual observation.

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T005, T007, T009 | Sign in returns profile plus pair |
| FR-002 | Yes | T005, T009 | Identical refusal message |
| FR-003 | Yes | T005, T010, T012, T013 | Deactivated account refused for sign in and renewal |
| FR-004 | Yes | T005, T008 | Bearer `Authorization` header |
| FR-005 | Yes | T005, T008, T017, T019 | Missing, malformed, expired token refused |
| FR-006 | Yes | T008, T009, T019, T020 | No session cookie on JSON API |
| FR-007 | Yes | T005, T007, T008 | Live user state on every request |
| FR-007A | Yes | T005, T007, T010, T011 | Credential change cut-off and reactivation |
| FR-007B | Yes | T005, T010, T011 | Self change pair, admin change no pair |
| FR-008 | Yes | T005, T019, T020, T022 | Existing role and store rules unchanged; full suite runs through the bearer fixture |
| FR-009 | Yes | T005, T012, T014 | Leakage assertions; T012 permits the success renewal pair |
| FR-010 | Yes | T003, T005, T007, T015 | 15 minute access lifetime |
| FR-011 | Yes | T012, T013, T014 | Single-use rotation |
| FR-012 | Yes | T012, T013 | Reuse revokes family |
| FR-013 | Yes | T003, T005, T007, T012, T013 | Fixed 30 day deadline, fresh password change deadline asserted |
| FR-014 | Yes | T012, T013 | Simultaneous renewal race |
| FR-015 | Yes | T015, T016 | Sign out revokes family |
| FR-016 | Yes | T012, T013, T014 | Generic renewal refusal body |
| FR-017 | Yes | T017, T018 | Explicit allowlist, no wildcard |
| FR-018 | Yes | T017, T018 | Allow-origin and preflight methods and headers |
| FR-019 | Yes | T017, T018 | Unlisted origin gets no permission |
| FR-020 | Yes | T017, T018 | No cross-origin credentials |
| FR-021 | Yes | T017, T019 | CORS is not authorization |
| FR-022 | Yes | T017, T018 | Second origin by configuration only |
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

- Principle 3 review gate: `tasks.md` is complete with 23 tasks. `git status --short` is empty on `feature/007-staff-token-auth`, so the reviewer read a fixed snapshot. No feature code exists: `src/core/cors.py`, `src/apps/identity/throttles.py`, migration `0004_tokens_and_token_version.py`, and the three new test files are absent; `src/core/authentication.py` still holds `SessionAuthentication`, and `src/apps/identity/models.py` has no `TokenFamily`. Phase order holds.
- Principle 3 reviewer separation: `plan.md:L3` records builder `deepseek-v4.1-flash`. This run is `hy4` (`PI_MODEL=hy4`) in fresh session `PI_SESSION_ID=01a27b95-0ace-7420-9a19-4f03a6402ebe`. The separation is checkable and holds.
- Principle 3 report record: `docs/WORKFLOW.md` requires the report saved as `specs/NNN-slug/reviews/analyze-YYYY-MM-DD.md`, and the Kyaor approved saving it. This file is the record, following the existing `-rerunN` naming in `reviews/`.
- Principle 3 blocking rule: "An unresolved CRITICAL or HIGH finding blocks the next phase." This run has 0 CRITICAL and 0 HIGH findings, so the gate to `implement` is satisfied.
- Principle 4: the plan gate and T021 agree on "every new or changed code file declares basic type hints". T007 and T013 require hints on new public functions; T021 checks every changed file including tests.
- Principles 1 and 2: `core` calls public `identity.services`, no context imports another context's models, and no new dependency is added. `django-cors-headers>=4.9` and `djangorestframework>=3.18` are already in `pyproject.toml`. Complexity Tracking justifies the two collections, the exact-origin middleware subclass, and `User.token_version`.
- Invariants I1 to I4 and data layer rules: no conflict found. T013 uses `django_mongodb_backend.transaction.atomic` with `retry_on_conflict`, not the Django no-op. `data-model.md` uses `ObjectIdAutoField`. No list endpoint is added. Current `src/core/settings.py` sets `CORS_ALLOW_ALL_ORIGINS = DEBUG`, but T018 explicitly sets it to `False` in every environment, which satisfies FR-017.
- Known limitation, recorded rather than hidden: `plan.md:L68-74` and `research.md:R7` note that throttling uses Django's per-process memory cache, which fits the single service process named in `plan.md:L75-77`. A multi-worker deployment would need a shared cache. This is not a contradiction with FR-026 or FR-027 in the declared scope.

**Unmapped Tasks:** T001, T021, T022, and T023 carry no FR or SC key. They are baseline, lint, full-suite, and quickstart evidence tasks mapped to Principle 4 and `docs/WORKFLOW.md`; T023 also records the SC-001 observation. No other task lacks a requirement or story mapping.

**Metrics:**

- Total Requirements: 37 (29 FR, 8 SC)
- Requirements assessed for coverage: 36 (SC-001 excluded as a user outcome metric)
- Total Tasks: 23
- Coverage %: 100 (36 of 36 assessed keys have at least one task)
- Ambiguity Count: 1
- Duplication Count: 0
- Critical Issues Count: 0
- High Issues Count: 0
- Total Findings: 4 (1 MEDIUM, 3 LOW)

## Next Actions

No CRITICAL or HIGH issues exist, so Constitution Principle 3 does not block `/speckit.implement`. `docs/WORKFLOW.md` says the review loop is 7 then 6 then 8 when analyze finds gaps. The one MEDIUM gap sits in `quickstart.md`, which T023 must run end to end.

1. Recommended short refinement pass: `Run /speckit.tasks with refinement` to fix C1 in `quickstart.md` step 6, and manually edit `checklists/security.md` CHK033, the three terminology phrases, and the Phase 6 parallel wording for F1, F2, and B1. After any artifact fix, rerun `/speckit.analyze` on a reviewer model in a fresh session, as `docs/WORKFLOW.md` requires.
2. Alternatively, proceed straight to `Run /speckit.implement` on the builder model in a fresh session. T023 already allows recording the exact reason a quickstart step cannot run. The three LOW findings are wording only.
3. After implement, `Run /speckit.converge` on a reviewer model in a fresh session, and repeat after each fix pass until it reports Converged.
4. Verify with the commands in `AGENTS.md`: `docker compose up -d mongo`, `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .`
5. Kyaor, save and commit this report. Analyze writes nothing itself apart from the approved report file.

## Remediation Offer

Would you like me to suggest concrete remediation edits for the top 4 issues? No edits are applied automatically by the analyze command.
