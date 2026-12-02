# Tasks: M4 Shop

**Input**: Design documents from `/specs/005-shop/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: Included. The constitution requires tests before a feature is called complete, the
plan names six test files, and SC-001 to SC-008 are criteria only a suite can prove.

**Organization**: Tasks are grouped by user story so each story is independently testable. The
two P1 stories are the MVP. The staff order list depends on the order existing, not on the shop
pages, so it can be built any time after the foundational phase.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: Which user story this task serves (US1 to US4)
- Every task names the exact file it touches

## Path Conventions

Single project, backend plus server rendered templates. `src/apps/<context>/` and `tests/` at the
repository root. Django commands run as `uv run python src/manage.py ...`, tests as
`uv run pytest`.

---

## Phase 1: Setup

**Purpose**: Confirm the ground is solid, and put the check in place before the first line of
shop code.

- [x] T001 Confirm the baseline from the repository root: `git branch --show-current` (expected `feature/m4-shop`), `docker compose ps mongo` (expected healthy), `uv run pytest` (expected 285 passing), `uv run ruff check . && uv run ruff format --check .` (expected clean). Record the test count in this file, so a later regression is visible. Do not proceed while the baseline is red.
  **Recorded 2026-12-01:** branch `feature/m4-shop`, mongo healthy, `285 passed in 294.63s`,
  `uv run ruff check . && uv run ruff format --check .` clean on 100 files.
- [x] T002 Create `.github/workflows/ci.yml` with two jobs, per decision 38 and R12. `lint` runs on `ubuntu-slim`: checkout, `astral-sh/setup-uv` with `enable-cache: true`, `uv run ruff check .`, `uv run ruff format --check .`. `tests` runs on `ubuntu-24.04` with a `mongo:8.0` service started with `--replSet rs0` and port 27017 published, a step that runs `mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'` and waits for `isWritablePrimary`, then `uv run pytest` with `MONGO_URI=mongodb://127.0.0.1:27017/?directConnection=true`. Add `concurrency` with `cancel-in-progress: true` and `paths-ignore` for `docs/**` and `**.md`. Do not use `ubuntu-latest`.

**Checkpoint**: the existing 285 tests run on every push. Nothing else exists yet.

---

## Phase 2: Foundational (blocks every story)

**Purpose**: the two new apps, the catalogue fields, the shared stock write helper, and the
fixtures. No story can be built or tested before this phase lands.

- [x] T003 [P] Add `sellable = models.BooleanField(default=False)` and `image = models.CharField(max_length=300, blank=True, default="")` to `Product` in `src/apps/catalog/models.py`, then create `src/apps/catalog/migrations/0003_sellable_image.py` with `uv run python src/manage.py makemigrations catalog`. Both fields carry a default, so the migration needs no backfill (R9).
- [x] T004 [P] In `src/apps/catalog/serializers.py`, add `sellable` and `image` to `ProductSerializer.Meta.fields` and add a `validate` method with two rules: `sellable=True` with `price is None` is refused with a message naming the price; and `image` must be blank, a relative path with no leading `/` and no `..`, or an `http`/`https` URL. Do not make `price` required (R9).
- [x] T005 In `src/apps/catalog/services.py`, add three functions with docstrings in the house style: `public_reads(q=None)` returning the sellable, priced queryset ordered by `("name", "id")` and filtered by `Q(name__icontains=q) | Q(description__icontains=q)` when `q` is given; `products_for_sale(product_ids)` returning `{str(pk): product}` for sellable, priced items; and `create_product(...)` for the populate command. Nothing here may import from another context (decision 31, R8).
- [x] T006 Refactor `src/apps/inventory/services.py`: extract the body of `_record`'s `operation()` into a private helper that takes the row, movement type, quantity, instant, actor id, actor name, and note, and a `create_if_missing` flag. `_record` passes `True`. Keep the conditional update `current_stock__gte=quantity` inside the helper, and keep `validate_instant`. The existing suite must pass unchanged after this task, because it changes no behaviour (R4).
- [x] T007 In `src/apps/inventory/services.py`, add `apply_online_sale(lines, at, actor_id, actor_name, note)` and `online_quantities(product_ids)`. `apply_online_sale` raises if `connection.in_atomic_block_mongo` is false, opens no transaction, and calls the private helper with `create_if_missing=False` and `pool_type=ONLINE`, `store_id=None`. A missing row or a conditional update that matches nothing raises the overdraw error, which the view reports as 409, so a failed checkout leaves no row, no event, and no order. `online_quantities` returns `{product_id_hex: current_stock}` from `Stock` filtered to `pool_type=ONLINE`, `store_id=None`, in one query; an absent item is left out and callers read it as zero (R6).
- [x] T008 [P] In `src/apps/stores/services.py`, add `public_stores()` returning every store ordered by `name`, for the locations page. Nothing else is exposed (FR-044).
- [x] T009 Create the `src/apps/commerce/` app: `__init__.py`, `apps.py` with `name = "apps.commerce"`, `models.py`, `admin.py`, and `migrations/__init__.py`. In `models.py`, define `OrderItem(django_mongodb_backend.models.EmbeddedModel)` with `product_id` (`ObjectIdField`), `name` (`CharField(max_length=120)`), `unit` (`CharField(max_length=8)`), `quantity` (`IntegerField`), and `unit_price` (`DecimalField(max_digits=10, decimal_places=2)`); and `Order` with `reference` (`CharField(max_length=12, unique=True)`), `status` (`CharField(max_length=8, choices=Status, default=Status.PLACED)`), `placed_at`, `total` (`DecimalField(max_digits=12, decimal_places=2)`), and `items = EmbeddedModelArrayField(OrderItem)`. Add `Meta.indexes` with `placed_at` descending plus `_id` descending. Register `Order` read only in `admin.py`. Generate `0001_initial` (R2).
- [x] T010 In `src/apps/commerce/services.py`, add `new_reference()` returning `secrets.token_urlsafe(8)` (12 characters), `create_order(lines)`, and `list_orders()`. `create_order` validates 1 to 20 lines, no duplicate item, whole quantity 1 to 99 (400 otherwise), builds the reference once before the retry, then runs `retry_on_conflict` around one `atomic()` block that reads prices through `catalog.services.products_for_sale` (400 for an unknown, unsellable, or unpriced item), calls `inventory.services.apply_online_sale` with the note `f"Order {reference}"`, and creates the order with its embedded lines and stored total. A duplicate reference regenerates once. It returns the order (R3, R5, R10).
- [x] T011 Create the `src/apps/shop/` app: `__init__.py`, `apps.py`, `urls.py`, `views.py`, `api.py`, `services.py`, `serializers.py`, `templates/shop/base.html`, `static/shop/site.css`, and `static/shop/img/placeholder.png`. Add both new apps to `INSTALLED_APPS` in `src/core/settings.py`, and mount `path("api/public/", include("apps.shop.public_urls"))` and the page routes in `src/core/urls.py`. `base.html` carries the navigation and footer that every page extends (FR-042).
- [x] T012 In `tests/conftest.py`, add `make_shop_product(**fields)` creating a sellable, priced product with an image path, and `make_online_stock(product, amount)` creating one `Stock` row for the online pool with `current_stock=amount`. Use the existing `make_product` and `db` fixtures rather than duplicating them.

**Checkpoint**: both apps exist and import, the catalogue can express sellable and priced items,
and no route answers yet. `uv run pytest` is still green at 285.

---

## Phase 3: User Story 1, a visitor finds an item and opens it (P1) MVP

**Goal**: `GET /api/public/products/` and `GET /api/public/products/<id>/` serve the catalogue
anonymously, plus the list and item pages that use them.

**Independent Test**: Populate five items, two sold out, one unpriced, one not sellable. Read the
list, search a word from one description, and open one item. The two hidden items never appear
and answer 404 at their own address.

### Tests for User Story 1

- [x] T013 [US1] Write `tests/test_shop_catalog.py` and confirm every case fails first. Cover: an anonymous list answers 200 with sellable priced items only, alphabetical; `q` matches name and description by substring, case insensitive; an empty result is 200 with `results: []`; `q` over 100 characters is 400; `page_size` 100 is honoured and 101 is capped; equal names keep a stable order; a not sellable item and an unpriced item are absent and answer 404 by id; a sold out item answers 200 with `in_stock: false`; an item with no online row answers `available: 0`; and no answer contains `low_stock_threshold` (FR-003, FR-004 to FR-014).

### Implementation for User Story 1

- [x] T014 [P] [US1] Create `PublicProductSerializer` in `src/apps/shop/serializers.py` with `id`, `name`, `description`, `price`, `unit`, `image`, `available`, `max_quantity`, and `in_stock`, the last three as `SerializerMethodField` reading batched context (R8). It must not subclass `ProductSerializer` and must never expose `low_stock_threshold`.
- [x] T015 [US1] In `src/apps/shop/services.py`, add `public_products(q)` and `public_product(pk)` that call `catalog.services.public_reads` and raise `Http404` for a hidden or unknown id, plus `attach_availability(items)` that merges `inventory.services.online_quantities` into the serializer context, treating an absent item as zero and computing `max_quantity = min(99, available)` and `in_stock = available > 0` (FR-012, FR-013, R6).
- [x] T016 [US1] In `src/apps/shop/api.py`, add the two read views with `permission_classes = [AllowAny]` and `authentication_classes = []`, using the shared pager for the list (FR-001).
- [x] T017 [US1] In `src/apps/shop/views.py`, add the list page and the item page as Django template views, passing the same data the JSON routes return. The item page shows "Only N left" when `0 < available < 99`, "In stock" otherwise, and the add control is limited to `max_quantity` (FR-009 to FR-011).
- [x] T018 [US1] Add `src/apps/shop/templates/shop/list.html` and `item.html`, extending `base.html`. The grid shows only "In stock" or "Sold out", never a number. The image renders `{% static product.image %}` for a relative value, uses an absolute value as is, and falls back to the placeholder for a blank value, with the item name as alt text (FR-009, FR-039 to FR-041).
- [x] T019 [US1] Wire the routes in `src/apps/shop/public_urls.py` and `src/apps/shop/urls.py`, and include them from `src/core/urls.py`. The list answers `/shop/`, the item `/shop/<id>/`, and the JSON `/api/public/products/` and `/api/public/products/<id>/`.

**Checkpoint**: a visitor can browse, search, and open an item with no session. US1 is demonstrable alone.

---

## Phase 4: User Story 2, a visitor fills a cart and checks out (P1) MVP

**Goal**: the cart answer, the cart page, the checkout, the confirmation page, and the one write
path that moves stock and creates the order together.

**Independent Test**: Populate one item with 5 online and one with 2. Check out 2 of the first and 3
of the second: 409, cart unchanged, stock still 5 and 2, zero orders, zero sale events. Reduce to
2 and 2: one order, stock 3 and 0, one sale event per line.

### Tests for User Story 2

- [x] T020 [P] [US2] Write `tests/test_shop_cart.py` and confirm it fails first. Cover: 20 ids accepted, 21 is 400, a malformed id is 400, `ids` missing is 400, an unknown id is omitted rather than failing, the order of the answer follows the ids, `Cache-Control: no-store`, and `max_quantity` is the smaller of 99 and available (FR-019).
- [x] T021 [US2] Write `tests/test_shop_checkout.py` and confirm it fails first. Cover the success shape (201 with reference, total, `placed_at`, a 12 character reference, one order, embedded name, unit, and price), the refusals (empty cart, 21 lines, duplicate id, quantity 0, quantity 100, malformed id, unknown item, unsellable item, unpriced item), the all or nothing case (one over stock line leaves the order count, every online number, and every event count unchanged), and the sale event note reading `Order <reference>` (FR-023 to FR-035).
- [x] T022 [P] [US2] Write `tests/test_shop_concurrency.py` modelled on `tests/test_stock_concurrency.py`, with `pytest.mark.django_db(transaction=True)`, two threads released by a `Barrier`, one item with online stock 1, expecting exactly one 201 and one 409, final stock 0, one order, one sale event (FR-023, SC-003).

### Implementation for User Story 2

- [x] T023 [P] [US2] Add `CartQuerySerializer` in `src/apps/shop/serializers.py` accepting a comma separated `ids` of 1 to 20 ObjectIds, refusing a bad value with a field error, and a `CartLineSerializer` reusing the public item fields without `description` (contracts/api.md).
- [x] T024 [US2] In `src/apps/shop/api.py`, add the cart view: `GET /api/public/cart/`, `AllowAny`, no session, parsed through `CartQuerySerializer`, answering `{"results": [...]}` in the given order, omitting unresolved ids, with `Cache-Control: no-store` (FR-019, R7).
- [x] T025 [US2] In `src/apps/shop/api.py`, add the order view: `POST /api/public/orders/`, `AllowAny`, no session, validating the body, calling `commerce.services.create_order` with the parsed lines, and answering 201 with `{reference, total, placed_at}`. A `ValidationError` is 400 and the overdraw is 409 with `Retry-After: 1`; no translation of the status codes (contracts/api.md, FR-027).
- [x] T026 [US2] Add `src/apps/shop/static/shop/cart.js`. It reads and writes the versioned local storage key, holds item identifiers and whole quantities only, enforces the 1 to 20 lines and 1 to 99 per line limits, resolves all lines with one call to the cart route, marks a line "no longer available", "Sold out", or "Only N left", blocks checkout while any line is marked, and never changes a quantity on its own (FR-015 to FR-022).
- [x] T027 [US2] Add `src/apps/shop/templates/shop/cart.html`, `checkout.html`, and `order.html`, extending `base.html`. The cart page is a shell that `cart.js` fills; the confirmation page renders the reference, the instant, the lines with their snapshotted name, unit, quantity, and price, and the total, with no lookup form and no email address anywhere (FR-030 to FR-035).
- [x] T028 [US2] In `src/apps/shop/views.py`, add the cart page, the checkout page, and the order page `GET /order/<reference>/` answering `Http404` for an unknown reference and `Cache-Control: no-store`. A successful POST on the checkout page redirects to the confirmation page (FR-033, FR-034).

**Checkpoint**: US1 and US2 together satisfy the M4 exit criterion. Stop and validate here.

---

## Phase 5: User Story 3, a visitor reads the site shell and the locations page (P2)

**Goal**: the landing page, the shared shell, and the locations page reading the public store
list.

**Independent Test**: Open the landing page, follow the navigation to the shop and to the
locations page, and confirm the footer on all three and every store on the locations page.

### Tests for User Story 3

- [x] T029 [US3] Write `tests/test_shop_pages.py` and confirm it fails first. Cover: the landing page answers 200 without a session; navigation and footer appear on every shop page; the locations page lists every store alphabetically with name, address, and postal code; it contains no stock number and no staff field; the item page renders the placeholder when `image` is blank; and the confirmation page answers 404 for an unknown reference (FR-042 to FR-044).

### Implementation for User Story 3

- [x] T030 [P] [US3] Create `src/apps/shop/templates/shop/landing.html` and the landing view in `src/apps/shop/views.py`.
- [x] T031 [P] [US3] Add `PublicStoreSerializer` to `src/apps/shop/serializers.py`, the store list view to `src/apps/shop/api.py` at `GET /api/public/stores/` using the shared pager, and `src/apps/shop/templates/shop/locations.html` with its view calling `stores.services.public_stores`.
- [x] T032 [US3] Finish the shell: navigation links to the shop and the locations page, the footer on every page, `src/apps/shop/static/shop/site.css` for the grid, the item page, the cart, and the placeholder, and the cart badge reading the local storage key on load.

**Checkpoint**: the shop reads as one site. All three visitor stories work.

---

## Phase 6: User Story 4, staff read the order list (P2)

**Goal**: a read only order list for a person who can reach every store.

**Independent Test**: Place two orders, then read the list as an admin, a barista, and with no
session. Admin sees both newest first, barista is 403, anonymous is 401.

### Tests for User Story 4

- [x] T033 [US4] Write `tests/test_orders_staff.py` and confirm it fails first. Cover: an admin reads both orders newest first with their lines and totals; a barista is 403; no session is 401; pagination 20 per page; an order line carries its snapshotted name, unit, and price even after the item is renamed; and the shop pages never link to the staff route (FR-036 to FR-038).

### Implementation for User Story 4

- [x] T034 [P] [US4] Add `OrderReadSerializer` to `src/apps/commerce/serializers.py` with the order fields and the embedded line fields.
- [x] T035 [US4] Add `OrderList` to `src/apps/commerce/views.py` as a `ListAPIView` over `commerce.services.list_orders()` ordered newest first with `("-_id",)` as the tiebreak, gated by `reaches_every_store(request.user)` imported from `apps.identity.permissions`, and wire `path("orders/", ...)` in `src/apps/commerce/urls.py` included from `src/core/urls.py` (FR-036 to FR-038).

**Checkpoint**: the order is visible in the management platform, which completes the exit criterion.

---

## Phase 7: Polish and cross cutting concerns

- [x] T036 Add `src/apps/shop/management/commands/populate_shop.py` taking `--email`, creating the two demo stores through `stores.services.create_store`, products through `catalog.services.create_product`, and stock through `inventory.services.record_movement` with that admin account, idempotent on a second run, reporting what it created (R11, quickstart step 4).
- [x] T037 Update `README.md` with the shop address, the populate command, and the note that images are locations supplied by staff.
- [x] T038 Run `uv run pytest` and confirm the pre existing count plus the new tests pass, then `uv run ruff check . && uv run ruff format --check .` and fix anything it reports. **Observed 2026-12-02: `343 passed in 317.18s`, exit 0, against a healthy `mongo:8.0` replica set. Ruff reported `All checks passed!` and `127 files already formatted`.**
- [x] T039 Run `quickstart.md` end to end, including the all or nothing check and the two leak checks, and record the observed answers in this file. **Observed 2026-12-01 against a local server on the populated dev database:**
  - Pages `/`, `/shop/`, `/shop/?q=guji`, `/shop/?q=zzzz`, `/cart/`, `/checkout/`, `/locations/`: all 200.
  - Catalogue: Ceramic Mug, Decaf Colombia, Ethiopia Guji, House Blend, Kenya Nyeri, Paper Filters. Guji available 12, Decaf 0.
  - Item page reads `Only 12 left`. Cart answers Guji `12.50` at max 12 and Filters `4.50` at max 2, with `Cache-Control: no-store`.
  - Order `gXg_XvdhryGL` (12 characters), total `29.50`. Confirmation page 200 showing the reference and the total. Unknown reference 404.
  - Online stock after: Guji 10, Filters 1. Staff order list: one order, total `29.50`, lines `2x Ethiopia Guji @ 12.50` and `1x Paper Filters @ 4.50`. Two `SOLD` events, both noted `Order gXg_XvdhryGL`.
  - Quantity 99 against Filters: 409 with `Retry-After: 1`. Stock unchanged (Filters 1), order count still 1.
  - Leak greps: `low_stock_threshold` 0, `branch` 0.
  - Locations page: 200. The first run showed the empty state because the command created no stores; after the command was widened it lists Camden and Shoreditch with their addresses and postal codes. The populated case is also covered by `tests/test_shop_pages.py`.
- [x] T040 Push with human approval and confirm both CI jobs are green. If `tests` fails on the replica set init, fix the workflow rather than the suite. **Done 2026-12-02:** pushed as three commits, `lint` and `tests` both green. The `tests` job needed two workflow fixes: a service container cannot pass `--replSet` to `docker create`, and `docker exec` had to wait for the published port before running `mongosh`, or the entrypoint's `chown` raced it and killed the container.

---

## Dependencies and execution order

### Phase dependencies

- **Setup (Phase 1)**: no dependency.
- **Foundational (Phase 2)**: depends on Setup, blocks every story.
- **User stories (Phases 3 to 6)**: depend on Foundational. US1 and US2 are P1 and form the MVP. US3 and US4 are P2 and independent of each other.
- **Polish (Phase 7)**: depends on the stories you intend to deliver. T036 needs Phase 2 only.

### Story dependencies

- **US1**: no dependency beyond Foundational.
- **US2**: needs `commerce.services.create_order` and `inventory.services.apply_online_sale` from Foundational, and reuses the public item shape from US1's serializer. It can be built before US1's pages, but not before T014.
- **US3**: needs `stores.services.public_stores` from Foundational, and the shell from T011.
- **US4**: needs `commerce.services.list_orders` from Foundational. It does not need the shop at all.

### Within each story

Tests first and failing, then serializers, then services, then routes, then templates.

### Parallel opportunities

- T003 and T004 touch different files and can run together.
- T008 is independent of T006 and T007.
- T020 and T022 are separate test files and can be written together.
- T030 and T031 are separate templates and can run together.
- T034 and T035 are sequential, because the view imports the serializer.
- US3 and US4 can be built in parallel by two people after Phase 2.

---

## Parallel example: US2 tests

```bash
# Different files, same phase, no shared state:
Task: "Write tests/test_shop_cart.py (cart query rules)"
Task: "Write tests/test_shop_concurrency.py (two visitors, last unit)"
```

---

## Implementation strategy

### MVP first (US1 and US2)

1. Phase 1, including CI, so every later push is checked.
2. Phase 2, because nothing works without the two apps and the stock helper.
3. US1, then US2. Stop and run the US2 independent test. That is the M4 exit criterion.
4. US3 and US4 next, in either order.
5. Polish, then the quickstart run.

### What "done" looks like

- A visitor with no session browses, searches, adds two items, and reaches a confirmation page.
- The online numbers fell by exactly what was bought, and each sale event names its order.
- A failed checkout left no order, no stock change, and no event.
- No public answer contains a threshold or a branch number.
- The 285 pre existing tests pass unchanged.
- Both CI jobs are green.

---

## Notes

- [P] tasks touch different files and depend on no incomplete task.
- Every task names its file. A task that cannot be finished without asking a question is a task
  that was written too vaguely, and should be sent back to this file.
- Do not commit or push from the agent. The Kyaor reviews and commits.
- The baseline count recorded in T001 is the regression line for T038.

---

## Phase 8: Convergence

Appended by `/speckit.converge` on 2026-12-02. Evidence and severity: `reviews/converge-2026-12-02.md`. HIGH first; no constitution violation found.

- [x] T041 Exclude sold out and over quantity lines from the cart order total in `src/apps/shop/static/shop/cart.js` (`buildRow` line 154, `fillCartTable` line 203), keeping each blocked line visible with its own line total, and verify in a browser that a sold out line leaves the order total unchanged, per FR-020 and US2/AC6 (partial) **Done 2026-12-02:** `fillCartTable` adds a line total to the order total only when the line is not blocked; every blocked row keeps its own line total and status label. The arithmetic is verified by reading the path and by the suite. The browser check was not run here and is still owed by the Kyaor.
- [x] T042 Name the subject of every checkout refusal, contract first. Update `specs/005-shop/contracts/api.md` POST refusal rows to the named forms: line position for the structural and unknown item cases, item name plus remaining count for a shortage, and a race sentence for the exhausted retry. Then in `src/apps/commerce/services.py`, name the line by its position in `_clean_lines` (duplicate and bad quantity only; empty and over 20 stay cart level) and in `_snapshot` (no catalogue name exists for an unresolvable item); catch `Overdraw` around the atomic block, read the online quantity for that product, and raise `StockShortage(f"{name}: only {available} left.")` so the 409 and `Retry-After: 1` are unchanged, and add a test asserting each message, per FR-024 and contracts/api.md POST refusals (partial) **Done 2026-12-02:** `_clean_lines` and `_snapshot` prefix the 1 based position (`Line 2: this item appears more than once.`), `Overdraw` carries the product id and `apply_online_sale` passes it through, and `create_order` reads the rolled back online quantity and raises `StockShortage("<name>: only <n> left.")`. The contract rows now give the exact shapes. `tests/test_shop_checkout.py` asserts each message.
- [x] T043 Answer 409 with `Retry-After: 1` when a checkout exhausts its three write conflict attempts, translating the raised `DatabaseError` in `src/apps/commerce/services.py` the way `inventory.services._record` does, answering the race sentence the contract names rather than a stock shortage, on both `src/apps/shop/api.py` and `src/apps/shop/views.py`, and add a test for the exhausted path, per contracts/api.md POST refusals (partial) **Done 2026-12-02:** `CheckoutConflict` (409, `wait = 1`, race sentence) wraps the exhausted `DatabaseError` in `_place`. DRF renders it on `/api/public/orders/` with no change in `api.py`, and `checkout_page` forwards the same `Retry-After` header on its re-render. Both entry points are covered by tests.
- [x] T044 Disable the checkout submit control after the first press in `src/apps/shop/static/shop/cart.js` (submit listener on `[data-checkout-form]`), per spec Assumptions (duplicate press) and MACRO decision 35 (missing) **Done 2026-12-02:** `wireCheckoutForm` disables `[data-checkout-submit]` on submit. After a reload, `fillCartTable` re-enables it only when no line is blocked.

---

## Phase 9: Convergence

Appended by the `/speckit.converge` rerun on 2026-12-02, after the Phase 8 fixes. HIGH first;
no constitution violation found. The Phase 8 fixes (T041 to T044) are verified present in the
code and, for T042 and T043, in the suite.

- [x] T045 Show the unit on every cart line: in `src/apps/shop/static/shop/cart.js` (`buildRow`), render the unit beside the unit price (for example `<price> per <unit>`, reading the `unit` the cart route already delivers), so the cart page shows the name, unit, unit price, line total, and order total that FR-018 requires. The same builder fills `checkout.html`. Confirm in the quickstart step 6 browser walk that each line shows its unit, per FR-018 (partial) **Done 2026-12-02:** `buildRow` now renders the Price cell as `<unit price> per <unit>` whenever the cart line carries a `unit`, and as the bare price otherwise; the same builder fills `checkout.html`. `CartLineSerializer` already delivers `unit`, `tests/test_shop_cart.py` asserts it on every line, `node --check` passes on the file, and the suite is 346 passed with Ruff clean. The browser check is still owed by the Kyaor.

---

## Phase 10: Cart and checkout split

Appended on 2026-12-02 after the Kyaor chose option B from the browser walk: quantities and
removal live only on the cart page, and the checkout step reads the lines. No FR changes, so
`spec.md` is untouched.

- [x] T046 Make the checkout table read only in `src/apps/shop/static/shop/cart.js` (`buildRow`
  takes an `editable` flag; `fillCartTable` reads `[data-cart-readonly]`), add the attribute and
  an Edit cart link to `src/apps/shop/templates/shop/checkout.html`, and update the `/checkout/`
  row in `specs/005-shop/contracts/api.md` and the cart and checkout rows in
  `specs/005-shop/quickstart.md`, per FR-018 and FR-020 **Done 2026-12-02:** `buildRow` renders
  the quantity input and the Remove button only when `editable` is true, and shows the quantity as
  text otherwise; `fillCartTable` treats `[data-cart-readonly]` as read only. `checkout.html`
  carries the attribute plus an Edit cart link to `/cart/`, so editing and removal exist on one
  page only. No server change. `node --check` passes, the suite is 346 passed, and Ruff is clean.
  The browser check is owed by the Kyaor.

---

## Phase 11: Browser walk fixes

Appended on 2026-12-02 from the Kyaor's browser walk. A quantity commits on `change`, so the
Checkout link stayed live while the visitor was still typing a quantity.

- [x] T047 Hide the Checkout link the moment a quantity is edited, and again while
  `fillCartTable` re-resolves, in `src/apps/shop/static/shop/cart.js`, so a stale cart never
  offers checkout, per FR-020 and FR-021 **Done 2026-12-02:** `fillCartTable` hides
  `[data-checkout-link]` before its first await, and `wireTable` gained an `input` listener that
  hides the link on every keystroke, so the full re-resolve on `change` is the only path that can
  show it again. Verified in a real headless Chromium against the running server: typing 8 for an
  item with 7 online hides the link at once, blurring leaves it hidden with the order total at
  16.00 and the blocked line at 100.00, and a valid edit from 2 to 3 hides it while typing and
  brings it back after blur with the total at 36.50. `node --check` passes, the suite is 346
  passed, and Ruff is clean.

---

## Browser walk record

Recorded on 2026-12-02. Every item passed, in the Kyaor's browser plus a headless Chromium run
against the running server.

- T041: an over quantity line kept its own line total of 100.00 and a sold out line kept 4.50,
  both were excluded from the order total, and `/checkout/` refused both with Place order
  disabled.
- T044: the Kyaor's three presses under Slow 4G produced one order. Headless Chromium, two clicks
  in the same tick: the button was disabled after the first click and one order exists. A second
  run with three real mouse presses also produced one order. The count moved from 5 to 8 across
  three checkouts, one per checkout.
- T045: every line showed the unit beside the unit price on `/cart/` and `/checkout/`.
- T046: `/checkout/` rendered the quantities as text with no inputs and no Remove buttons, with an
  Edit cart link back to `/cart/`.
- T047: the Checkout link disappeared on the first keystroke and returned only after a valid
  re-resolve.

---

## Phase 12: Convergence

Appended by `/speckit.converge` on 2026-12-02, third run, after Phases 9 to 11. LOW only;
no constitution violation found. Evidence: `reviews/converge-2026-12-02-third.md`.

- [x] T048 Pin the exact 201 response shape in `tests/test_shop_checkout.py`
  (`test_a_checkout_places_one_order_and_moves_the_online_stock`): add
  `assert set(body) == {"reference", "total", "placed_at"}` so the order POST route carries
  the same staff field exclusion check as every other public route, per SC-004 (partial)
  **Done 2026-12-02:** the assertion sits directly under `body = response.json()`, so the 201
  body shape is pinned before any value is read. No server change; the route already answered
  exactly those three fields. `uv run pytest tests/test_shop_checkout.py` is 16 passed, the full
  suite is 346 passed, and Ruff is clean.
