# M0 Scope Justification

This file answers two findings from `reviews/converge-2026-12-03.md` that were
closed by a recorded decision instead of a rollback. It is part of the feature
record, so a later reviewer can see why the code differs from `plan.md`'s tree
and from the public endpoints M0's FR-019 and FR-023 name.

## 1. T065: the public store reads stay anonymous

**Decision**: `/api/public/stores/` and `/locations/` stay public. The staff
store endpoints stay authenticated and store scoped. The locations page is
paginated at 20 rows.

**Finding**: F3 said `src/apps/shop/api.py`, `src/apps/shop/views.py`,
`src/apps/stores/services.py`, and `src/core/urls.py` serve unscoped store data.

**Why the finding does not apply to M0**

| Source | Text |
|---|---|
| `docs/MACRO.md` decision 31 | "The Shop reads through its own public code, not the staff API. Public views live in `shop`, each setting `AllowAny` and an empty `authentication_classes`, and public JSON sits under `/api/public/`." |
| `specs/005-shop/spec.md` FR-043 | "The shop MUST provide a locations page that lists every store's name, address, and postal code to an anonymous visitor." |
| `specs/005-shop/spec.md` SC-008 | "The locations page lists every store in one page load for a catalogue of up to 20 stores." |
| `specs/005-shop/contracts/api.md` | `GET /api/public/stores/` answers a paged envelope, alphabetical by name. |
| `specs/005-shop/reviews/converge-2026-12-02-fourth.md`, note 4 | "The locations page reads `public_stores()` without pagination, deliberate per SC-008 and the 20 store scale." |

M0's FR-018, FR-019, and FR-023 govern store-owned staff data and the staff API.
`specs/001-foundation/spec.md` (Out of Scope) defers the customer surface to a
later milestone, so the M0 invariant never governed the shop. The shop was
built afterwards by `specs/005-shop`, whose converge gate reported zero
findings on this exact behaviour.

**What was changed anyway**: `src/apps/shop/views.py` now reads one page of 20
through `Paginator(public_stores(), PAGE_SIZE)`, and
`src/apps/shop/templates/shop/locations.html` renders the shared pager block.
That satisfies the Constitution Query Rule ("No list endpoint returns an
unbounded result set") without weakening FR-043, and 20 rows per page still
means one page load at the SC-008 ceiling.

**What is exposed, stated plainly**: any anonymous caller can read every
store's id, name, address, and postal code. No stock number and no staff field
is reachable, per 005 FR-044.

**What stays untouched**: `specs/005-shop/**` and `docs/MACRO.md`. Amending a
converged feature's spec, contract, and tests to satisfy an M0 task would make
that feature's review record describe code that no longer exists.

## 2. T069: the later milestone surfaces are retained

**Decision**: keep every later milestone surface. Nothing is removed.

**Finding**: F7 called `workforce`, `inventory`, `commerce`, `shop`, their
routes, and the catalog additions work outside the M0 scope.

**Why they are here**: M0 is the first milestone, not the only one.
`docs/MACRO.md` section 6 defines M1 to M6, and each surface below was added by
its own approved spec chain after M0 finished. M0's Out of Scope defers these
surfaces to those milestones; it does not forbid them. T012 and T018 removed
the legacy workforce code and its route for M0 only, and features 002 to 005
legitimately re-added what their own specs require.

| Surface | Owner | Introduced by |
|---|---|---|
| `src/apps/workforce/` | `specs/002-workforce-shifts` | 002 tasks, MACRO decisions 24 to 27 |
| `src/apps/inventory/` | `specs/003-inventory-stock` | 003 tasks, MACRO decisions 18 to 20 |
| `src/apps/inventory/` reports and feed | `specs/004-inventory-insight` | 004 tasks, MACRO decision 18 |
| `src/apps/commerce/` | `specs/005-shop` | 005 tasks, MACRO decisions 32 and 35 |
| `src/apps/shop/` | `specs/005-shop` | 005 tasks, MACRO decisions 31 to 36 |
| Catalog `sellable`, `image`, `low_stock_threshold` | `specs/003-inventory-stock`, `specs/005-shop` | their own migrations and tasks |
| Routes in `src/core/urls.py` | re-added by 002, 003, 004, 005 | 001 T018 removed them for M0 only |

**What stays untouched**: every file under `src/` and `tests/` for these
surfaces, and `specs/002-*` to `specs/005-*`.

**What a later reviewer should do**: apply M0's invariants to staff data inside
each milestone's own scope, and send a shop or inventory question to the
feature folder that owns it. Removing a surface requires its own feature
change and its own converge pass, not a rollback under M0.
