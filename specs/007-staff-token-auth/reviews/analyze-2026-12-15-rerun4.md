# Analyze Report: M7 Split Frontend Auth: Bearer Tokens and CORS

**Feature**: `specs/007-staff-token-auth`
**Phase**: Analyze, phase 7 in `docs/WORKFLOW.md`, rerun 4 after the third fix pass
**Date**: 2026-12-15
**Reviewer model**: `hy4`, fresh session (`PI_SESSION_ID=01a27b7a-4628-77da-a3b6-51ef91669940`)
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

The third fix pass (commit `85c667a`) closed all 6 findings from
`reviews/analyze-2026-12-15-rerun3.md`: the public route status assertion (C1), the T018
settings dependency (C2), the `CORS_ALLOW_HEADERS` naming (C3), the credential event wording
in supporting docs (F1), the terminology note (F2), and the FR-009 self-targeted account route
(F3). None of those 6 findings recurs in this snapshot.

The analyze command wrote nothing itself. This file was saved after the report was produced,
with the Kyaor's explicit approval, as required by the report record rule in
`docs/WORKFLOW.md`.

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| B1 | Ambiguity | HIGH | `tasks.md:L90` (T012); `tasks.md:L95` (T014); `spec.md:L153` (FR-009), `L202` (SC-006) | T012 requires that "no renewal or refusal response ... echoes a presented or issued token", yet the same task requires a valid renewal to return a new access and refresh token pair. FR-009 and SC-006 explicitly allow tokens in renewal response bodies, and T014 requires the 200 renewal body to carry the pair. The assertion cannot be implemented as written and conflicts with the contract. | Mirror the wording of T005 and T014: assert that refusal and error bodies, URLs, query strings, and captured server logs never contain a presented or issued token, and that success bodies carry only the pair issued by that response. |
| C1 | Underspecification | MEDIUM | `tasks.md:L145` (T019); `tasks.md:L127` (T017); `spec.md:FR-006`, `L203` (SC-007) | T017 delegates both sweeps to T019. T019 enumerates the five public shop routes but names no route set for "every other protected staff route in a parametrized sweep". The verification surface for "every protected JSON API endpoint" is left to inference. | Name the URL modules to sweep, such as `src/core/urls.py` plus `apps.identity`, `apps.stores`, `apps.catalog`, `apps.workforce`, `apps.inventory`, and `apps.commerce` URL configs, or list the protected routes in T019. |
| C2 | Underspecification | MEDIUM | `specs/007-staff-token-auth/quickstart.md:L66-77`; `tasks.md:L158` (T023) | T023 must run the quickstart end to end. Quickstart step 5 says "Sign in again to get a fresh pair" in prose, then uses `$REFRESH_NEW` twice without assigning it anywhere. The sign out and later renewal calls cannot run as written, and T023 has to record sign-out evidence. | Add the sign in command that sets `REFRESH_NEW` in step 5, or explicitly have T023 record the exact reason that step cannot run. |
| F1 | Inconsistency | LOW | `tasks.md:L7-8`; `plan.md:L58-61` | The tasks header says `SC-001` to `SC-008` "are criteria only a suite can prove". The plan says SC-001 is a user outcome observed by hand in T023 and is not a buildable task assertion. | Change the header to `SC-002` to `SC-008`, or note the SC-001 manual observation exception. |
| F2 | Inconsistency | LOW | `spec.md:L24-76`; `plan.md:L14`, `L48-49`, `L133-136`, `L146`; `tasks.md:L23-26` | Terminology drift remains in `plan.md` prose. The spec uses "sign in", "sign out", and "renewal", and the tasks terminology note says prose prefers those words. The plan still says "logout", "session login", "concurrent refresh race", "refresh route, logout", and "login and renewal rate classes". | Add the same terminology note to `plan.md` or align its prose. No execution impact. |

No near-duplicate requirements were found. The FR-004/FR-005, FR-012, and FR-021 overlaps are
recorded as deliberate in `checklists/requirements.md`. No unresolved placeholders, TODOs, or
`[NEEDS CLARIFICATION]` markers exist. "Short lifetime" and "basic per-client-IP throttling"
are quantified by 900 seconds, 2592000 seconds, 10/min, and 30/min. No requirement or success
criterion requiring buildable work has zero task coverage.

**Coverage Summary Table:**

SC-001 is excluded as a user outcome metric needing no buildable work. `plan.md` says it is
design intent only, and T023 records a manual observation.

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T005, T007, T009 | Sign in returns profile plus pair |
| FR-002 | Yes | T005, T009 | Identical refusal message |
| FR-003 | Yes | T005, T010, T012, T013 | Deactivated account refused |
| FR-004 | Yes | T005, T008 | Bearer `Authorization` header |
| FR-005 | Yes | T005, T008, T017, T019 | Missing, malformed, expired token refused; see C1 |
| FR-006 | Yes | T008, T009, T019, T020 | No session cookie on JSON API; see C1 |
| FR-007 | Yes | T005, T007, T008 | Live user state on every request |
| FR-007A | Yes | T005, T007, T010, T011 | Credential change cut-off and reactivation |
| FR-007B | Yes | T005, T010, T011 | Self change pair, admin change no pair |
| FR-008 | Yes | T005, T019, T020, T022 | Existing role and store rules unchanged |
| FR-009 | Yes | T005, T012, T014 | Leakage assertions; see B1 |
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
| SC-001 | N/A (excluded) | T023 (manual observation) | User outcome metric; see F1 |
| SC-002 | Yes | T005, T017, T019, T022 | Zero authorization regressions via full suite |
| SC-003 | Yes | T012, T013 | Spent token family revocation |
| SC-004 | Yes | T005, T012, T013 | Absolute deadline never moves |
| SC-005 | Yes | T017, T018 | Allowlist and no credentials header |
| SC-006 | Yes | T005, T012, T014, T022 | Session-scoped `logging.Handler` from T005; see B1 |
| SC-007 | Yes | T019, T020 | Admin and public shop boundary; see C1 |
| SC-008 | Yes | T003, T006, T012, T023 | Configurable rates, throttled IP, second IP unaffected |

**Constitution Alignment Issues:** None. No constitution MUST is diluted or contradicted.

- Principle 3 review gate: `tasks.md` is complete (23 tasks), the working tree is clean before
  this report file was added, and no feature code exists. `src/core/cors.py`,
  `src/apps/identity/throttles.py`, migration `0004_tokens_and_token_version.py`, and the four
  new test files are all absent. Phase order holds, and this analyze run is the required gate
  before production code.
- Principle 3 reviewer separation: `plan.md` records builder `deepseek-v4.1-flash`; this run is
  `hy4` (`PI_MODEL=hy4`) in a fresh session, so the separation is checkable and holds.
- Principle 3 report record: `docs/WORKFLOW.md` requires the report saved as
  `specs/NNN-slug/reviews/analyze-YYYY-MM-DD.md`. Today's base filename is taken, so this
  rerun uses `analyze-2026-12-15-rerun4.md`, matching the earlier rerun naming. The Kyaor
  still needs to commit it, since analyze does not commit.
- Principle 4: the plan gate and T021 agree on "every new or changed code file declares basic
  type hints", with T021 checking by reading each named file. No dilution of the MUST.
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
- Ambiguity Count: 1
- Duplication Count: 0
- Critical Issues Count: 0
- High Issues Count: 1
- Total Findings: 5 (1 HIGH, 2 MEDIUM, 2 LOW)

## Next Actions

One HIGH issue exists, so resolve it before `/speckit.implement`. Constitution Principle 3 says
an unresolved CRITICAL or HIGH finding blocks the next phase.

- B1: `Run /speckit.tasks with refinement` to correct the T012 leak assertion so it does not
  forbid the renewal success body that FR-009 and T014 require.
- C1, F1: `Run /speckit.tasks with refinement` to name the protected route sweep in T019 and
  to correct the SC-001 header line.
- C2: Manually edit `specs/007-staff-token-auth/quickstart.md` step 5 to define `REFRESH_NEW`,
  or have T023 record the exact reason that step cannot run.
- F2: `Run /speckit.plan` to carry the terminology note into `plan.md`, or align its prose.
- Kyaor: `git add specs/007-staff-token-auth/reviews/analyze-2026-12-15-rerun4.md` and
  `git commit -m "docs(007): save analyze report for 2026-12-15 rerun 4"` for the feature
  record.
- After any artifact fix, rerun `/speckit.analyze` on a reviewer model in a fresh session, as
  `docs/WORKFLOW.md` requires.

## Remediation Offer

Would you like me to suggest concrete remediation edits for the top 3 issues? No edits are
applied automatically by the analyze command.
