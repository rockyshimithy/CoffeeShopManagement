# Implementation Plan: M4 Shop

**Branch**: `feature/m4-shop` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-shop/spec.md`

**Note**: `setup-plan.sh` copied the plan template into this file on 2026-12-01 and reported
`BRANCH` as `005-shop`, which is the spec directory number, not the git branch. The git branch
is `feature/m4-shop`. `.specify/extensions.yml` does not exist, so no hooks run before or after
this phase.

## Summary

Two new apps. `apps.commerce` is the context: `Order` with embedded `OrderItem` records, the
checkout service, and a read only staff order list. `apps.shop` is the Shop surface: server
rendered pages, the public JSON under `/api/public/`, templates, static files, and one populate
command.

No staff endpoint changes shape. The edits to existing apps are additive:

1. `catalog.Product` gains `sellable` and `image`, with one migration and one write rule.
2. `inventory` gains one public function that writes sale lines through the same private per
   line helper that `_record` already uses, and refuses to run outside a transaction.
3. `stores` gains one read function for the locations page.
4. `tests/conftest.py` gains cart and order fixtures.

The checkout is one Mongo transaction owned by `commerce.services.create_order`. It validates
the cart, re-prices every line from the catalogue, writes the sale lines through
`inventory.services.apply_online_sale`, and creates the order with its embedded lines inside the
same block. A line without stock aborts everything. The reference is generated once, before the
retry wrapper, so every attempt of one checkout carries the same value.

Decisions 31 to 38 in `docs/MACRO.md` settle the product questions and are not reopened here.
The decisions this plan adds are technical, numbered R1 to R12 in [research.md](./research.md).

## Technical Context

**Language/Version**: Python 3.12 or newer

**Primary Dependencies**: unchanged. Django 6.1.3, django-mongodb-backend 6.1.0,
djangorestframework 3.18.x, django-filter 26.2. No new runtime dependency: images are locations,
not uploads, so Pillow is not needed and no install is requested.

**Storage**: MongoDB 8.0 on the existing single node replica set, which the checkout transaction
requires. One new collection, `commerce_order`, which holds its lines embedded. One migration
adds `sellable` and `image` to `catalog_product`.

**Testing**: pytest 8 with pytest-django against the Compose MongoDB, plus the Django test
client. Six new test files, new fixtures in `tests/conftest.py`, and one concurrent checkout test
modelled on `tests/test_stock_concurrency.py`. The 285 tests that exist today must pass unchanged.

**Target Platform**: Linux containers through Docker Compose, development on Ubuntu 24.04, CI on
GitHub Actions with `ubuntu-slim` for lint and `ubuntu-24.04` for tests.

**Project Type**: Web service with server rendered pages and plain JavaScript. No SPA framework,
no build step, no JavaScript test runner.

**Performance Goals**: the list answers one page of 20 with two queries after pagination; the
cart answer resolves 20 lines in one request with two queries; the item page costs one product
read plus one batched stock read.

**Constraints**: `prefetch_related()` is unsupported, so names, units, and availability load by
manual batch. Pagination is mandatory on every list. The public order POST carries no session, so
no CSRF token is involved and rate limiting is the only abuse control. A write conflict aborts
the whole checkout, so the retry wraps the whole order, not one line. A sale must never create a
stock row: a missing online row means zero available.

**Scale/Scope**: a demo catalogue of tens of items, carts of at most 20 lines, one node of Mongo.
Two new apps, one migration, 13 new routes (7 pages, 5 public JSON, 1 staff JSON), six new test
files, one CI workflow.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Status | Evidence |
|---|---|---|
| Modular monolith, module under `src/apps/` | PASS | `apps.commerce` and `apps.shop` join the existing five. Both are registered in `INSTALLED_APPS` and mounted from `core/urls.py`. |
| Domain boundary rule | PASS | `shop` reads through `catalog.services`, `inventory.services`, `stores.services`, and `commerce.services`. `commerce` reads through `catalog.services` and `inventory.services`. No model import crosses a context. This is decision 31, and R8 records how the serializers stay separate. |
| Ponytail, no unneeded patterns | PASS | No new dependency, no repository layer, no event bus, no cache, no reservation state, no JavaScript framework, no browser test tool. Two apps are required by decision 32, not chosen here. Every rejected abstraction is in `research.md`. |
| Strict SDD | PASS | Spec written 2026-12-01, plan here, tasks next, then code. Decisions 31 to 38 were recorded in `docs/MACRO.md` before the spec. |
| Code quality, type hints, tests | PASS | Ruff and pytest are already wired, and CI is the first task. Six new test files, and every FR has a home in the traceability table at the end of this plan. |
| I1 store scoped access | PASS | The shop has no store scope, because it sells from the online pool, which belongs to no store. The staff order list uses `reaches_every_store`, the same helper the online pool already uses, so no role comparison appears in the new code. |
| I2 pool isolation | PASS | `apply_online_sale` writes `pool_type=ONLINE` with no store, and only ever subtracts. `validate_movement_type` still refuses a `SOLD` movement on a branch pool, so the shop cannot reach a store's numbers. |
| I3 one product identity | PASS | The order line copies name, unit, and price, which is the documented exception: an order records the past. Stock rows still copy nothing. R2 records the snapshotted fields. |
| I4 stock is never read then saved | PASS | The sale uses the same conditional update `current_stock__gte=quantity` that `_record` uses, and one private helper serves both. A failed conditional update aborts the transaction. R4 records the shared helper. |
| Data layer, engine version match | PASS | No dependency change. `django-mongodb-backend` 6.1.0 already matches Django 6.1.3. |
| Data layer, ObjectId handling | PASS | `ObjectIdField` on every id that travels, `object_id_or_404` on item paths, and parsed ObjectIds in the cart query. |
| Data layer, query rules | PASS | Every list paginates. No `prefetch_related`, no `select_for_update`. The checkout is one transaction, and no `count()` runs inside it. Availability and labels load by manual batch. |
| Scheduled endpoint is cached | N/A | Only the schedule is cached. The shop has no scheduled read. |
| Complexity justification | PASS | No new dependency and no new abstraction. The two apps are decision 32. See Complexity Tracking. |

**Post-design re-check**: PASS. `research.md` and `data-model.md` keep the staff API untouched,
keep one stock write helper, and place the only transaction in `commerce`. The 409 on a stock
race and the 400 on a malformed cart are recorded in `contracts/api.md` as designed behaviour,
not gate failures.

## Complexity Tracking

| Decision | Why it is not simpler |
|---|---|
| A second app, `shop` | Decision 32. One app holding `Order` and the whole web layer would make `commerce` a context plus presentation, which MACRO's two taxonomies separate. |
| A new inventory write entry point | The staff path requires an actor with `stock.record`, and the shop has none. The alternative, a synthetic `User`, would write a lie into an append only audit trail. |
| A stored total on the order | The spec's FR-031. Deriving it on every read would sum embedded lines in Python for every request. |

## Project Structure

### Documentation (this feature)

```text
specs/005-shop/
├── spec.md              # Feature specification, written 2026-12-01
├── plan.md              # This file
├── research.md          # Phase 0 decisions, R1 to R12
├── data-model.md        # Phase 1 collections, fields, indexes, derived reads
├── quickstart.md        # Phase 1 end to end validation guide
├── contracts/
│   └── api.md           # Phase 1 HTTP contract for every new route
├── checklists/
│   └── requirements.md  # Spec quality checklist, all items pass
└── tasks.md             # Phase 2 output, created by /speckit.tasks
```

### Source Code (repository root)

```text
src/apps/commerce/
├── __init__.py          # NEW
├── apps.py              # NEW
├── models.py            # NEW: Order, OrderItem embedded model
├── services.py          # NEW: create_order, list_orders, new_reference
├── serializers.py       # NEW: OrderReadSerializer for the staff list
├── views.py             # NEW: OrderList, staff only
├── urls.py              # NEW: orders/
├── admin.py             # NEW: read only registration
└── migrations/          # NEW: 0001_initial

src/apps/shop/
├── __init__.py          # NEW
├── apps.py              # NEW
├── services.py          # NEW: resolve_cart, available_quantity, public_products
├── serializers.py       # NEW: PublicProduct, PublicStore, CartQuery, OrderWrite
├── api.py               # NEW: the five public JSON views
├── views.py             # NEW: the seven pages
├── urls.py              # NEW: pages at the root, JSON under api/public/
├── management/commands/
│   └── populate_shop.py # NEW: demo stores, catalogue, and online stock
├── templates/shop/      # NEW: base.html, landing, list, item, cart, checkout, order, locations
└── static/shop/         # NEW: site.css, cart.js, img/placeholder.png

src/apps/catalog/
├── models.py            # CHANGED: sellable, image
├── serializers.py       # CHANGED: the two fields, and the sellable requires price rule
├── services.py          # CHANGED: public_reads, products_for_sale, create_product
└── migrations/          # CHANGED: 0003_sellable_image

src/apps/inventory/
└── services.py          # CHANGED: apply_online_sale, online_quantities,
                         #   and the extracted private per line helper

src/apps/stores/
└── services.py          # CHANGED: public_stores

src/core/
├── settings.py          # CHANGED: two apps in INSTALLED_APPS
└── urls.py              # CHANGED: shop pages at the root, api/public/, api/

tests/
├── conftest.py              # CHANGED: cart and order fixtures
├── test_shop_catalog.py     # NEW: list, search, ordering, 404 rules, no leaks
├── test_shop_cart.py        # NEW: ids cap, unknown ids, no-store, maximum
├── test_shop_checkout.py    # NEW: success shape, all or nothing, refusals
├── test_shop_concurrency.py # NEW: two visitors, last unit
├── test_shop_pages.py       # NEW: shell, pages, confirmation, images
└── test_orders_staff.py     # NEW: permissions, ordering, pagination

.github/workflows/
└── ci.yml               # NEW: lint on ubuntu-slim, tests on ubuntu-24.04 with Mongo
```

## Traceability

| Requirement | Home |
|---|---|
| FR-001 to FR-003 | `shop/api.py`, `shop/views.py`, `core/settings.py` |
| FR-004 to FR-008 | `catalog.services.public_reads`, `shop/api.py` |
| FR-009 to FR-013 | `inventory.services.online_quantities`, `shop/services.py`, templates |
| FR-014 | `catalog.services.public_reads` |
| FR-015 to FR-022 | `shop/static/shop/cart.js`, `shop/services.py`, `shop/api.py` |
| FR-023 to FR-028 | `commerce.services.create_order`, `inventory.services.apply_online_sale` |
| FR-029 to FR-032 | `commerce/models.py`, `commerce/services.py` |
| FR-033 to FR-035 | `shop/views.py` order page, `commerce/services.py` |
| FR-036 to FR-038 | `commerce/views.py`, `commerce/services.py` |
| FR-039 to FR-041 | `catalog/models.py`, templates, `shop/services.py` |
| FR-042 to FR-044 | `shop/views.py`, `shop/templates`, `stores.services.public_stores` |
