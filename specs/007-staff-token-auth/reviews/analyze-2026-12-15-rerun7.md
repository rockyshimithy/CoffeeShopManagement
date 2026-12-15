## Specification Analysis Report

Kyaor, this is a clean report for `specs/007-staff-token-auth/`, run 7 in a fresh reviewer session. The prerequisite script returned `FEATURE_DIR=/home/kyaor.guest/Documents/Projects/CoffeeShopManagement/specs/007-staff-token-auth` with `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, and `tasks.md` available. All three core artifacts exist. No `.specify/extensions.yml` exists, so no hooks were checked or run. The analysis is read only. Exact identifiers and the required table syntax are kept verbatim, so hyphens appear only there.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|

No findings. The duplication, ambiguity, underspecification, constitution alignment, coverage, and inconsistency passes each produced zero results.

Checks behind that result: the FR-004/FR-005, FR-012, and FR-021 overlaps are recorded as deliberate in `specs/007-staff-token-auth/checklists/requirements.md`. No TODO, TKTK, `???`, `[NEEDS CLARIFICATION]`, or `<placeholder>` markers exist in the three core artifacts. "Short lifetime", "configurable limit", and "basic per-client-IP throttling" are quantified as 900 seconds, 2592000 seconds, `10/min`, and `30/min`. The "generic 401 body" is spelled out as `{"detail": "Invalid refresh token."}` in `specs/007-staff-token-auth/contracts/api.md`. All four findings from run 6 are closed in the current files: the quickstart step 6 sign in and new access token call, CHK033 wording, the three terminology phrases, and the Phase 6 parallel wording.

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

- Principle 3 review gate: `tasks.md` is complete with 23 unticked tasks. `git status --short` is empty on `feature/007-staff-token-auth`, so the reviewer read a fixed snapshot. No feature code exists: `src/core/cors.py`, `src/apps/identity/throttles.py`, migration `0004_tokens_and_token_version.py`, and the three new test files are absent; `src/core/authentication.py` still holds `SessionAuthentication`, and `src/apps/identity/models.py` has no `TokenFamily`. Phase order holds.
- Principle 3 reviewer separation: `plan.md:L3` records builder `deepseek-v4.1-flash`. This run is `hy4` in fresh session `01a27bb5-d0ae-74b5-9672-eb40250147bc`. The separation is checkable and holds.
- Principle 3 blocking rule: "An unresolved CRITICAL or HIGH finding blocks the next phase." This run has 0 CRITICAL and 0 HIGH findings, so the gate to `implement` is satisfied.
- Principle 3 report record: `docs/WORKFLOW.md` requires the report saved as `specs/NNN-slug/reviews/analyze-YYYY-MM-DD.md`. Analyze writes nothing itself, so Kyaor saves and commits it, following the `-rerunN` naming already in `reviews/`.
- Principle 4: the plan gate and T021 agree on "every new or changed code file declares basic type hints". T007 and T013 require hints on new public functions; T021 checks every changed file including tests; T022 runs the full suite.
- Principles 1 and 2: `core` calls public `identity.services`, no context imports another context's models, and no new dependency is added. Complexity Tracking justifies the two collections, the exact-origin middleware subclass, and `User.token_version`.
- Invariants I1 to I4 and data layer rules: no conflict found. T013 uses `django_mongodb_backend.transaction.atomic` with `retry_on_conflict`, not the Django no-op. `data-model.md` uses `ObjectIdAutoField`. No list endpoint is added. Current `src/core/settings.py` sets `CORS_ALLOW_ALL_ORIGINS = DEBUG`, but T018 explicitly sets it to `False` in every environment, which satisfies FR-017.
- Known limitation, recorded rather than hidden: `plan.md:L68-74` and `research.md:R7` note that throttling uses Django's per-process memory cache, which fits the single service process named in `plan.md:L75-77`. A multi-worker deployment would need a shared cache. This is not a contradiction with FR-026 or FR-027 in the declared scope.

**Unmapped Tasks:** T001, T021, T022, and T023 carry no FR or SC key. They are baseline, lint, full-suite, and quickstart evidence tasks mapped to Principle 4 and `docs/WORKFLOW.md`; T023 also records the SC-001 observation. No other task lacks a requirement or story mapping.

**Metrics:**

- Total Requirements: 37 (29 FR, 8 SC)
- Requirements assessed for coverage: 36 (SC-001 excluded as a user outcome metric)
- Total Tasks: 23
- Coverage %: 100 (36 of 36 assessed keys have at least one task)
- Ambiguity Count: 0
- Duplication Count: 0
- Critical Issues Count: 0
- High Issues Count: 0
- Total Findings: 0

## Next Actions

No CRITICAL or HIGH issues exist, so Constitution Principle 3 does not block `/speckit.implement`. No LOW or MEDIUM findings remain either.

1. `Run /speckit.implement` on the builder model in a fresh session. `docs/WORKFLOW.md` says the review loop is 7 then 6 then 8 when analyze finds gaps; there are no gaps here.
2. Kyaor, save this report as `specs/007-staff-token-auth/reviews/analyze-2026-12-15-rerun7.md` and commit it. Analyze writes nothing itself.
3. After implement, `Run /speckit.converge` on a reviewer model in a fresh session, and repeat after each fix pass until it reports Converged.
4. Verify with the commands in `AGENTS.md`: `docker compose up -d mongo`, `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .`

## Remediation Offer

Would you like me to suggest concrete remediation edits for the top 0 issues? There are no findings to remediate, and analyze applies no edits automatically.
