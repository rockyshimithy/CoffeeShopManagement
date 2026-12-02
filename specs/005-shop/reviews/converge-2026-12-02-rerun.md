# Convergence Review: 005-shop (M4 Shop), rerun after Phase 8

**Date**: 2026-12-02 | **Gate**: `/speckit.converge`, rerun after the Phase 8 fixes | **Outcome**: tasks_appended (1)

Reviewer ran in a fresh session with the repository as the only context, on `qwen4-max`
(provider `opencode-go`). The Kyaor attests the reviewer model differs from the builder model,
as Principle 3 requires. Precondition checked: working tree on `feature/m4-shop`, clean apart
from the untracked `specs/006-deployment/` directory, which is outside this feature's scope.
Intent sources: `spec.md`, `plan.md`, `tasks.md`, `research.md` (R1 to R12), `data-model.md`,
`contracts/api.md`, MACRO decisions 31 to 38, and the constitution (v0.2.0).

## Phase 8 fixes verified

- **T041** (FR-020, US2/AC6): `fillCartTable` in `src/apps/shop/static/shop/cart.js` adds a line
  total to the order total only when the line is not blocked. Every blocked row keeps its own
  line total and status label. Verified by reading the code path.
- **T042** (FR-024): `_clean_lines` names the 1 based line position for duplicate and bad
  quantity refusals; `_snapshot` names the position for an unresolvable item; `Overdraw` carries
  the product id; `create_order` reads the rolled back online quantity and raises
  `StockShortage("<name>: only <n> left.")`. The POST refusal rows in `contracts/api.md` give the
  exact shapes, and `tests/test_shop_checkout.py` asserts each message.
- **T043** (contracts/api.md POST refusals): `CheckoutConflict` (409, `wait = 1`, race sentence)
  wraps the exhausted `DatabaseError` in `_place`. DRF renders it on `/api/public/orders/`, and
  `checkout_page` forwards the same `Retry-After` header. Both entry points are covered by tests.
- **T044** (spec Assumptions, MACRO 35): `wireCheckoutForm` disables `[data-checkout-submit]` on
  submit, and the button starts `disabled` in `checkout.html` until `fillCartTable` enables it.

## Convergence Findings

| ID | Gap Type | Severity | Source | Evidence | Remaining Work |
|----|----------|----------|--------|----------|----------------|
| F1 | partial | HIGH | FR-018 | `src/apps/shop/static/shop/cart.js` `buildRow` renders name, price, quantity, availability, line total, and remove. No cell shows `product.unit`, and the `cart.html` / `checkout.html` headers have no unit column. The cart payload carries `unit` (`CartLineSerializer`), but the page never displays it. FR-018 requires name, unit, unit price, line total, and order total on every cart line. | Render the unit beside the unit price in `buildRow`, and confirm in the quickstart step 6 browser walk. |

## Summary metrics

- Requirements / acceptance criteria checked: 44 FR, 8 SC, 25 acceptance scenarios (US1: 8,
  US2: 11, US3: 3, US4: 3).
- Plan decisions checked: R1 to R12, MACRO 31 to 38, 13 contracted routes, data-model validation
  rules.
- Constitution principles checked: 4 principles, 4 invariants, data-layer rules (filled, not a
  template). No MUST violation found: no cross context model imports in `shop` or `commerce`,
  `apply_online_sale` writes only the online pool through the shared conditional update helper,
  order lines snapshot name/unit/price per the documented I3 exception, every JSON list
  paginates, and the order admin is read only.
- Findings by gap type: missing 0, partial 1, contradicts 0, unrequested 0.
- Findings by severity: CRITICAL 0, HIGH 1, MEDIUM 0, LOW 0.

## Tasks appended

`## Phase 9: Convergence` in `tasks.md`, id T045, HIGH first. No existing task was modified,
renumbered, or ticked.

## Verification run (approved by the Kyaor this session)

```text
docker compose up -d mongo   -> container already running, healthy
uv run pytest                -> 346 passed in 321.22s
uv run ruff check .          -> All checks passed!
uv run ruff format --check . -> 129 files already formatted
```

The count grew from T038's recorded 343 to 346, matching the three tests the Phase 8 fixes added
(the exhausted conflict case on both entry points, and the checkout page shortage case). The
285 pre existing tests remain part of the passing suite (SC-005).

## Notes (not findings)

1. The browser checks remain owed by the Kyaor: T041's total exclusion, T044's button disable,
   and T045's unit display once implemented (quickstart step 6, MACRO decision 38's manual
   checklist). No JavaScript test runner exists by design.
2. Carried from the first review: no analyze report exists under `specs/005-shop/reviews/`,
   although `docs/WORKFLOW.md` names one. Process note, not a buildable gap.
3. Rate limiting on the anonymous order POST is still a deployment decision for the Kyaor, not
   a buildable gap in this feature's tasks.
4. The cart persisting after a successful checkout is by design: no artifact requires clearing,
   and FR-022 forbids removal without an explicit visitor action.
5. The locations page reads `public_stores()` without pagination, deliberate per SC-008 and the
   20 store scale. Revisit if the store count grows.
6. Two module docstrings are stale after M4: `src/apps/inventory/services.py` still says
   `record` is the only function that writes stock, and `src/apps/catalog/services.py` says
   "these three functions" though the surface now has eight. Cosmetic only, no behavior gap.
7. T010's text says `token_urlsafe(8)` "(12 characters)"; the code uses `token_urlsafe(9)` per
   R5, which is correct. Carried note, no code change.

## Next actions

Run `/speckit.implement` on T045, then `/speckit.converge` again. The remaining item is one
small client side fix; the follow-up run should report Converged. The Kyaor reviews and commits.