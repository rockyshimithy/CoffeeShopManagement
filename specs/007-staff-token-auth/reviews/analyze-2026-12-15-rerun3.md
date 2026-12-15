# Analyze Report: M7 Split Frontend Auth: Bearer Tokens and CORS

**Feature**: `specs/007-staff-token-auth`
**Phase**: Analyze, phase 7 in `docs/WORKFLOW.md`, rerun 3 after the second fix pass
**Date**: 2026-12-15
**Reviewer model**: `hy4`, fresh session (`PI_SESSION_ID=01a27b6e-42e3-739b-bf6f-c7f9fe8386dc`)
**Builder model**: `deepseek-v4.1-flash`, recorded in `plan.md`
**Artifacts read**: `spec.md`, `plan.md`, `tasks.md`, `.specify/memory/constitution.md`,
`docs/WORKFLOW.md`, `docs/MACRO.md`, `docs/GLOSSARY.md`, and the existing
`reviews/analyze-2026-12-15*.md` reports. Supporting docs checked for fact verification:
`research.md`, `data-model.md`, `contracts/api.md`, `quickstart.md`,
`checklists/requirements.md`, `checklists/security.md`, plus the current `src/` and `tests/`
tree.

Prerequisite script: `.specify/scripts/bash/check-prerequisites.sh --json --require-spec
--require-tasks --include-tasks` returned `FEATURE_DIR=specs/007-staff-token-auth` and
`AVAILABLE_DOCS=[research.md, data-model.md, contracts/, quickstart.md, tasks.md]`. All three
core artifacts exist. `tasks.md` is complete with 23 tasks, the working tree is clean, and no
feature code has been written yet. No `.specify/extensions.yml` exists, so no before-analyze or
after-analyze hooks were checked or run.

The second fix pass (commit `3df6ad9`) closed all 13 findings from
`reviews/analyze-2026-12-15-rerun2.md`: the type-hint gate (D1), the throttle rate mechanism
(C2), the `caplog` mechanism (C1), T020 record keeping (C3), the builder model record (D2),
the fresh family deadline test (E1), the renewal configurability and second-IP tests (E2), the
frontend tab MUST (E3), the token family definition (F1), the FR-009 traceability row (F2),
the Branch label (F3), the terminology note (F4), and the format exception (F5). None of those
13 findings recurs in this snapshot.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Underspecification | MEDIUM | tasks.md:T019; spec.md:SC-007; src/apps/shop/public_urls.py | "every public shop route ... with no bearer token still answers 200" cannot be built as written. `POST /api/public/orders/` is POST only and returns 201 for a valid anonymous order (GET answers 405), and `products/<str:pk>/` needs an existing product id. A literal parametrized GET sweep over the five routes fails. | Change T019 to "answers as before with no token": GET routes 200, `POST /api/public/orders/` 201 with a valid cart, and name the product fixture used for the detail route. SC-007 itself says "still answers", so no spec change is needed. |
| C2 | Underspecification | MEDIUM | tasks.md:Phase Dependencies (US4), T018, T008, T003 | "US4 ... can run alongside US2 and US3 after the settings file is free" is not a task-level dependency. T018 edits `src/core/settings.py`, which T003 and T008 also edit, and T018 carries no "This task depends on" note. | State explicitly that T018 depends on T008 and T003, or that US4 starts after US1 completes, and keep the three settings edits serialized. |
| C3 | Underspecification | LOW | tasks.md:T018; spec.md:FR-018 | T018 says "explicitly allow `Authorization` and `Content-Type`" without naming the setting that controls preflight headers, while it does name `CORS_ALLOW_METHODS`, `CORS_ALLOW_ALL_ORIGINS`, and `CORS_ALLOW_CREDENTIALS`. | Name `CORS_ALLOW_HEADERS` in T018 so FR-018's header claim has an exact implementation target. |
| F1 | Inconsistency | MEDIUM | spec.md:FR-013, Key Entities; plan.md:L20; contracts/api.md:L81; research.md:R2, R10, R11; data-model.md:L29 | The credential-event fix landed in `spec.md` and `plan.md` only. Supporting docs that `tasks.md` names as prerequisites still say the deadline comes from "the original sign in": `contracts/api.md` says rotation copies "the same absolute family deadline as the original sign in", and `research.md` R2 titles the family "per sign in". FR-013 and T005 now require a fresh 30 day deadline for a self-service password change family, so the contract sentence is wrong for that family. | Propagate "credential event (sign in or self-service password change)" into research.md R2, R10, R11, data-model.md state changes, and the refresh paragraph of contracts/api.md. |
| F2 | Inconsistency | LOW | tasks.md:Terminology note, T006, T012, T015, T016, T023 | The new terminology note claims task prose uses "sign in", "sign out", and "renewal", but task prose still says "login throttling" (T006), "logout cases" (T015), "refresh route" (T014), and "observed login, refresh reuse, logout" (T023). The note also omits wire names such as `/api/auth/login/` and `AUTH_LOGIN_THROTTLE_RATE`. | Reword the note to say that class, setting, route, and field identifiers keep their code spelling while prose prefers spec words, or align the listed task lines. No execution impact. |
| F3 | Inconsistency | LOW | spec.md:FR-009, US1 scenario 7, SC-006; tasks.md:T011; contracts/api.md:L116 | FR-009 and SC-006 permit tokens in "self-service password change responses" without naming route shapes. T011 and the contract also put token fields in `PATCH /api/accounts/<id>/` when the actor changes its own password, a fourth response shape that the leak assertions must treat as allowed. | Say in FR-009 that "self-service password change" covers both `/api/auth/me/` and the self-targeted account route, so T005's leak assertions stay aligned with T011. |

No near-duplicate requirements were found. The overlaps around FR-004/FR-005, FR-012, and
FR-021 are recorded as deliberate in `checklists/requirements.md`. No unresolved placeholders,
TODOs, or `[NEEDS CLARIFICATION]` markers exist. The vague-sounding phrases ("short lifetime",
"basic per-client-IP throttling") are quantified by 900 seconds, 2592000 seconds, 10/min, and
30/min. No requirement or success criterion requiring buildable work has zero task coverage.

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
| FR-009 | Yes | T005, T012, T014 | Leakage assertions; see F3 |
| FR-010 | Yes | T003, T005, T007, T015 | 15 minute access lifetime |
| FR-011 | Yes | T012, T013, T014 | Single-use rotation |
| FR-012 | Yes | T012, T013 | Reuse revokes family |
| FR-013 | Yes | T003, T005, T007, T012, T013 | Fixed 30 day deadline, fresh password change window now asserted; see F1 |
| FR-014 | Yes | T012, T013 | Simultaneous renewal race |
| FR-015 | Yes | T015, T016 | Sign out revokes family |
| FR-016 | Yes | T012, T013, T014 | Generic renewal refusal body |
| FR-017 | Yes | T017, T018 | Explicit allowlist, no wildcard |
| FR-018 | Yes | T017, T018 | Allow-origin and preflight methods; see C3 |
| FR-019 | Yes | T017, T018 | Unlisted origin gets no permission |
| FR-020 | Yes | T017, T018 | No cross-origin credentials |
| FR-021 | Yes | T017, T019 | CORS is not authorization |
| FR-022 | Yes | T017, T018 | Second origin by configuration only |
| FR-023 | Yes | T017, T018 | Exact scheme, host, port match |
| FR-024 | Yes | T019, T020 | Admin session sign in kept |
| FR-025 | Yes | T019, T020 | Public shop anonymous; see C1 |
| FR-026 | Yes | T003, T004, T006, T009 | Sign-in throttle 10/min |
| FR-027 | Yes | T003, T004, T012, T014 | Renewal throttle 30/min |
| SC-001 | N/A (excluded) | T023 (manual observation) | User outcome metric |
| SC-002 | Yes | T005, T017, T019, T022 | Zero authorization regressions via full suite |
| SC-003 | Yes | T012, T013 | Spent token family revocation |
| SC-004 | Yes | T005, T012, T013 | Absolute deadline never moves |
| SC-005 | Yes | T017, T018 | Allowlist and no credentials header |
| SC-006 | Yes | T005, T012, T014, T022 | Session-scoped `logging.Handler` from T005 covers suite-wide leaks |
| SC-007 | Yes | T019, T020 | Admin and public shop boundary; see C1 |
| SC-008 | Yes | T003, T006, T012, T023 | Configurable rates, throttled IP, second IP unaffected |

**Constitution Alignment Issues:** None. No CRITICAL or HIGH findings exist in this snapshot.

- Principle 3 review gate: `tasks.md` is complete (23 tasks), the working tree is clean, and no
  feature code exists. `src/core/cors.py`, `src/apps/identity/throttles.py`, migration
  `0004_tokens_and_token_version.py`, and the four new test files are all absent. Phase order
  holds, and this analyze run is the required gate before production code.
- Principle 3 reviewer separation: `plan.md` now records builder `deepseek-v4.1-flash`; this
  run is `hy4` (`PI_MODEL=hy4`) in a fresh session, so the separation is checkable and holds.
- Principle 3 report record: `docs/WORKFLOW.md` requires the report saved as
  `specs/NNN-slug/reviews/analyze-YYYY-MM-DD.md`. Today's base filename is taken, so this rerun
  uses `analyze-2026-12-15-rerun3.md`, matching the earlier rerun naming. Kyaor still needs to
  commit it, since analyze does not commit.
- Principle 4: the plan gate and T021 now agree on "every new or changed code file declares
  basic type hints", with T021 checking by reading each named file. No dilution of the MUST.
- Principle 1 (domain boundary): PASS. `core` calls public `identity.services`; no context
  imports another context's models.
- Principle 2 (Ponytail): PASS. No new dependency. `django-cors-headers>=4.9` and
  `djangorestframework>=3.18` are already in `pyproject.toml`. Complexity Tracking justifies
  the two collections, the exact-origin middleware subclass, and `User.token_version`.
- Invariants I1 to I4 and data layer rules: no conflict found. `DEFAULT_AUTO_FIELD` is
  `django_mongodb_backend.fields.ObjectIdAutoField`; `core/transactions.retry_on_conflict` and
  `django_mongodb_backend.transaction.atomic` exist; the plan uses the MongoDB atomic, not the
  Django no-op.

**Unmapped Tasks:**

T001, T021, T022, and T023 have no FR or SC key. They are baseline, lint, full-suite, and
quickstart evidence tasks mapped to Principle 4 and `docs/WORKFLOW.md`; T023 also records the
SC-001 observation. They are not orphaned. No other task lacks a requirement or story mapping.

**Metrics:**

- Total Requirements: 37 (29 FR, 8 SC)
- Requirements assessed for coverage: 36 (SC-001 excluded as a user outcome metric)
- Total Tasks: 23
- Coverage %: 100 (36 of 36 assessed keys have at least one task)
- Ambiguity Count: 0
- Duplication Count: 0
- Critical Issues Count: 0
- High Issues Count: 0
- Total Findings: 6 (3 MEDIUM, 3 LOW)

## Next Actions

Only LOW and MEDIUM issues remain, so `/speckit.implement` may proceed under Principle 3. The
MEDIUM items are cheap to fix first and protect SC-007 verification and the FR-013 contract.

- C1, C2, C3, F2: `Run /speckit.tasks` with refinement to correct the public route status
  assertion, name the T018 settings dependency and `CORS_ALLOW_HEADERS`, and fix the
  terminology note.
- F1: `Run /speckit.plan` (or manually edit `research.md`, `data-model.md`, and
  `contracts/api.md`) to carry "credential event" into the supporting docs that `tasks.md` names
  as prerequisites.
- F3: `Run /speckit.specify with refinement` to state that FR-009's self-service password
  change category covers the self-targeted account route.
- Kyaor: commit `specs/007-staff-token-auth/reviews/analyze-2026-12-15-rerun3.md` as the
  feature record for this gate.
- After any artifact fix, rerun `/speckit.analyze` on a reviewer model in a fresh session, as
  `docs/WORKFLOW.md` requires.

## Remediation Offer

Would you like me to suggest concrete remediation edits for the top 3 issues? No edits are
applied automatically by the analyze command.
