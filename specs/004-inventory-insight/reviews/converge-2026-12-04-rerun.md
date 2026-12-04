# Convergence Review: 004-inventory-insight (M3 Inventory Insight)

**Date**: 2026-12-04 | **Gate**: `/speckit.converge`, second run, after the Phase 8 fix | **Outcome**: converged (0 findings)

**✅ Converged, the implementation satisfies the spec, plan, and tasks.**

## Reviewer separation and shared context

This session runs on `hy4` through `opencode-go`, session id
`01a242dc-6db5-753e-a817-6966cc6654ef`. It is fresh relative to the first 004 converge
session `01a242ab-91b4-77bd-8c0c-3b8616778aa7`. The Kyaor confirmed in a later message
that the model which built 004 differed from this reviewer model, so the Principle 3
separation is attested for this run. The repository is the only shared context. The reviewer
read the saved first converge report and `git status` for process context only. The assessment
compares the present bytes under `src/` and `tests/` with the feature artifacts. No diff,
branch comparison, or history informed any finding.

## Precondition

`.specify/scripts/bash/check-prerequisites.sh --json --require-spec --require-tasks
--include-tasks` returned FEATURE_DIR
`/home/kyaor.guest/Documents/Projects/CoffeeShopManagement/specs/004-inventory-insight`
and AVAILABLE_DOCS `research.md`, `data-model.md`, `contracts/`, `quickstart.md`,
`tasks.md`. `spec.md`, `plan.md`, and `tasks.md` are present. The constitution is filled at
v0.2.0, so its checks were not skipped as a template. `.specify/extensions.yml` is absent,
so no before or after converge hooks were checked.

Working tree at the start of the run was clean (`git status --short` empty).
`md5sum .specify/feature.json` returned `2d45575f1e95ca6e7340c423f192d0ba` before and
after the prerequisite check, so `.specify/feature.json` is unchanged.
`md5sum specs/004-inventory-insight/tasks.md` returned
`cfd717e20a544e158f93e3abc1e38698` before and after this run, so `tasks.md` is byte for byte
unchanged, per the append contract.

## Convergence Findings

None. No task was appended. `tasks.md` is byte for byte unchanged, per the append contract.

| ID | Gap Type | Severity | Source | Evidence | Remaining Work |
|----|----------|----------|--------|----------|----------------|
| (none) | (none) | (none) | (none) | No gap found in the code in scope | (none) |

## Summary metrics

- Requirements and acceptance criteria checked: 87 keys. 33 functional requirements
  (FR-001 to FR-033), 10 success criteria (SC-001 to SC-010), 35 acceptance scenarios
  (US1 15, US2 13, US3 7), 9 edge cases.
- Plan decisions checked: 11 numbered decisions, 12 research decisions (R1 to R12),
  14 Constitution Check gates, the named touch points in Project Structure, and the 3
  recorded complexity costs.
- Constitution principles checked: 13 normative checks. Four core principles, four domain
  invariants (I1 to I4), three Data Layer rule groups, Development Constraints, Governance.
- Findings by gap type: missing 0, partial 0, contradicts 0, unrequested 0.
- Findings by severity: CRITICAL 0, HIGH 0, MEDIUM 0, LOW 0.

## Scope assessed

Code scope came from the file paths named in `plan.md` and `tasks.md`:

- `src/apps/inventory/`: services, serializers, views, urls, models, validators, admin.
- `src/apps/identity/permissions.py`, `src/apps/catalog/services.py`,
  `src/apps/stores/services.py`, `src/core/` (fields, pagination, settings, transactions).
- `tests/`: `test_waste_report.py`, `test_activity_feed.py`, `test_insight_scope.py`,
  `conftest.py`, `test_single_write_path.py`.

Observed: `WasteReport.get` and `ActivityFeed.get_queryset` both call
`require_action(request.user, "stock.read")` before `event_scope`. `event_scope` reuses
`stock_scope`, which derives every read from `scope_store_ids`. Product labels and store names
load in two batched queries after pagination. `waste_totals` runs one aggregation over the
unsliced queryset, and `grand_total` sums those `Decimal` values before serialization.
Neither read writes. No cross context model import exists in scope. No `prefetch_related()`,
`select_for_update()`, or `django.db.transaction` import was added. The M3 code adds no model,
field, index, or migration.

T028 is closed on the present bytes. `tests/test_waste_report.py:293` to `:319` now seeds
3,000 waste and 7,000 received events with `step=timedelta(minutes=4)` from `EVENT_START`
(2026-11-24 08:00Z), queries `START` to `START + 30 days`, asserts
`StockEvent.objects.filter(at__gte=START, at__lte=end).count() == 10000` before the timed
GET, then times only the GET and asserts it is under one second. All 10,000 instants fall
inside the 30 day window, which closes the MEDIUM finding from the first run.

## Verification evidence

Observed on 2026-12-04 against the healthy `mongo:8.0` replica set:

| Command | Result |
|---|---|
| `docker compose ps mongo` | `mongo:8.0`, healthy |
| `uv run pytest` | `384 passed in 354.51s (0:05:54)` |
| `uv run --no-sync ruff check --no-cache .` | `All checks passed!` |
| `uv run --no-sync ruff format --check --no-cache .` | `129 files already formatted` |
| `git status --short` | empty before the report was written |
| `md5sum specs/004-inventory-insight/tasks.md` | `cfd717e20a544e158f93e3abc1e38698` before and after |

The first 004 converge report recorded that `uv run pytest` was not re-run in that session.
The Kyaor approved it for this run, and the result is in the table above.

## Notes, not findings

1. No `analyze-*.md` report exists under `specs/004-inventory-insight/reviews/`. This matches
   the process note in the first 004 converge report and in
   `specs/003-inventory-stock/reviews/converge-2026-12-04.md`. Not a buildable code gap.
2. The `Delivered` section of `tasks.md` still quotes `0.064s` from the original seeding.
   T028 reseeded the test and remeasures at run time, but the new elapsed value was not
   written back into that section. Process note, not a buildable code gap.

## Disposition

Converged. No further implement pass is needed for this feature's specified scope. Proceed to
final review or a PR once CI is green. The Kyaor reviews and commits all changes.

## Write record

- Report: `/home/kyaor.guest/Documents/Projects/CoffeeShopManagement/specs/004-inventory-insight/reviews/converge-2026-12-04-rerun.md`
- Backup: `/home/kyaor.guest/Documents/Projects/CoffeeShopManagement/specs/004-inventory-insight/reviews/converge-2026-12-04-rerun.md.BKP.20261204-150836`
- `specs/004-inventory-insight/tasks.md`, `spec.md`, `plan.md`, and all application code were
  left unchanged.
