# Convergence Review: 005-shop (M4 Shop), third run after Phases 9 to 11

**Date**: 2026-12-02 | **Gate**: `/speckit.converge`, third run | **Outcome**: tasks_appended (1)

Reviewer ran in a fresh session with the repository as the only context, on `qwen4-max`
(provider `opencode-go`). The Kyaor attests the reviewer model differs from the builder model,
as Principle 3 requires. Intent sources: `spec.md`, `plan.md`, `tasks.md`, `research.md`
(R1 to R12), `data-model.md`, `contracts/api.md`, MACRO decisions 31 to 38, and the
constitution (v0.2.0). Working tree on `feature/m4-shop`; the uncommitted diff matches the
T046 and T047 changes plus the Makefile note below.

## Phases 9 to 11 verified

- **T045** (FR-018): `buildRow` in `src/apps/shop/static/shop/cart.js` renders the Price cell
  as `<unit price> per <unit>` whenever the cart line carries a `unit`. `CartLineSerializer`
  delivers `unit` and `tests/test_shop_cart.py` asserts it on every line.
- **T046** (FR-018, FR-020): `buildRow` takes an `editable` flag; `fillCartTable` reads
  `[data-cart-readonly]`. `checkout.html` carries the attribute and an Edit cart link to
  `/cart/`. The `/checkout/` contract row and the quickstart cart and checkout rows describe
  the read only step.
- **T047** (FR-020, FR-021): `fillCartTable` hides `[data-checkout-link]` before its first
  await, and `wireTable` hides it on every `input` keystroke; only a full re-resolve on
  `change` can show it again.
- The browser walk record at the end of `tasks.md` closes the manual checks the first two
  runs owed (T041 total exclusion, T044 button disable, T045 unit display, T046 read only
  checkout, T047 link hiding). `node --check` passes on `cart.js`.

## Convergence Findings

| ID | Gap Type | Severity | Source | Evidence | Remaining Work |
|----|----------|----------|--------|----------|----------------|
| F1 | partial | LOW | SC-004 | `tests/test_shop_checkout.py` `test_a_checkout_places_one_order_and_moves_the_online_stock` asserts `reference`, `total`, and `placed_at` by value, but no test asserts the absence of other keys on `POST /api/public/orders/`. Every other public route has an exact shape or staff field grep check: catalog list and detail, cart lines, stores JSON, and the locations page. `OrderConfirmationSerializer` is explicit and clean, so this is a verification gap, not a leak. | Add `assert set(body) == {"reference", "total", "placed_at"}` to the success test. |

## Summary metrics

- Requirements and acceptance criteria checked: 44 FR, 8 SC, 25 acceptance scenarios
  (US1: 8, US2: 11, US3: 3, US4: 3), and all 11 edge cases.
- Plan decisions checked: R1 to R12, MACRO 31 to 38, all 13 contracted routes, and the
  data-model validation rules.
- Constitution principles checked: 4 principles, 4 invariants, data-layer rules (filled,
  not a template). No MUST violation found: no cross context model imports in `shop` or
  `commerce`, `apply_online_sale` writes only the online pool through the shared conditional
  update helper, order lines snapshot name/unit/price per the documented I3 exception, every
  JSON list paginates, and the order admin is read only.
- Findings by gap type: missing 0, partial 1, contradicts 0, unrequested 0.
- Findings by severity: CRITICAL 0, HIGH 0, MEDIUM 0, LOW 1.

## Notes (not findings)

1. The uncommitted Makefile rename (`run` to `run-dev`) is justified: the committed
   `README.md` and `quickstart.md` already say `make run-dev`, so the rename repairs an
   inconsistency T037 introduced. Keep.
2. Carried from prior reviews: no analyze report exists under `specs/005-shop/reviews/`,
   although `docs/WORKFLOW.md` names one. Process note, not a buildable gap.
3. Rate limiting on the anonymous order POST remains a deployment decision for the Kyaor,
   not a buildable gap in this feature's tasks.
4. The cart persisting after a successful checkout is by design: no artifact requires
   clearing, and FR-022 forbids removal without an explicit visitor action.
5. The locations page reads `public_stores()` without pagination, deliberate per SC-008
   and the 20 store scale. Revisit if the store count grows.
6. Two module docstrings are stale after M4: `src/apps/inventory/services.py` still says
   `record` is the only function that writes stock, and `src/apps/catalog/services.py` says
   "these three functions" though the surface now has eight. Cosmetic only, no behavior gap.
7. T010's text says `token_urlsafe(8)` "(12 characters)"; the code uses `token_urlsafe(9)`
   per R5, which is correct. Carried note, no code change.

## Tasks appended

`## Phase 12: Convergence` in `tasks.md`, id T048, LOW. No existing task was modified,
renumbered, or ticked.

## Verification run (approved by the Kyaor this session)

```text
docker compose up -d mongo   -> container already running
uv run pytest                -> 346 passed in 313.65s
uv run ruff check .          -> All checks passed!
uv run ruff format --check . -> 129 files already formatted
```

The 285 pre existing tests remain part of the passing suite (SC-005). The count matches the
T046 and T047 records; T048 adds an assertion to an existing test, so the count should stay
346 after implementation.

## Next actions

Run `/speckit.implement` on T048 in the implementation session, then `/speckit.converge`
again. The remaining item is one test assertion; the follow-up run should report Converged.
The Kyaor reviews and commits.