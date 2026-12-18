# Coffee Shop Management

A modular monolith for a small coffee shop chain: staff accounts with store scope, a shift
schedule, a stock ledger with movements and counts, a waste report and an activity feed, and a
public shop that sells from the online pool.

## Stack

- Python 3.12, Django 6.1.3, `django-mongodb-backend` 6.1.0, MongoDB 8.0
- Django REST Framework for the JSON API, `django-filter`, `django-cors-headers`
- Server rendered pages with plain JavaScript. No SPA framework and no build step
- `pytest` with `pytest-django` against the Compose MongoDB, `ruff` for lint and format

## Layout

```text
backend/apps/identity      accounts, roles, store assignments
backend/apps/stores        stores
backend/apps/workforce     employees and shifts
backend/apps/catalog       products
backend/apps/inventory     stock rows and the stock ledger
backend/apps/commerce      orders
backend/apps/shop          the public shop, its pages, and /api/public/
backend/core               settings, urls, pager, transactions, shared fields
backend/tests/             the suite
frontends/3d-cafe/         the static Three.js cafe scene
frontends/management/      the staff management frontend
design-tokens/             the canonical six colour palette
specs/                     the spec chain, 001-foundation to 008-management-frontend
docs/MACRO.md              cross milestone decisions
docs/GLOSSARY.md           the words this project uses in one sense
```

A context never imports another context's models. Reads and writes cross through the owning
context's `services.py`, so the dependency arrow points one way.

## Requirements

- Docker and Docker Compose
- `uv`, see https://docs.astral.sh/uv/

## Setup

```bash
docker compose up -d mongo
uv sync
uv run python backend/manage.py migrate
```

MongoDB runs from `docker-compose.yml` as a single node replica set. The checkout needs a
transaction, so a standalone `mongod` will not do.

## Run

For development, with debug details and automatic reload:

```bash
make run-dev
```

For a production settings smoke test, with debug turned off:

```bash
make run-prod
```

Both serve on `http://127.0.0.1:8000`. `make dev` and `make prod` are short aliases for the
same two targets.

`make run-prod` passes `--insecure` to `runserver`, which keeps the static files served while
`DEBUG` is off. The flag is for testing only. `runserver` is not a production server: a real
deployment needs a WSGI server and a static file strategy, which is tracked as its own feature
in `specs/006-deployment/`.

## Create the first admin

The command records stock through the real write path, and the online pool is reachable only by
an account whose store assignments cover every store, so an admin is required.

```bash
make admin EMAIL=owner@example.com PASSWORD=change-me-now
```

If `make` is not installed on the host, the same target is:

```bash
uv run python backend/manage.py create_admin --email owner@example.com --password change-me-now
```

## The shop

The public shop is server rendered and needs no account.

| Path | What it is |
|---|---|
| `/` | Landing page |
| `/shop/` | Catalogue and search, `?q=` |
| `/shop/<id>/` | One item |
| `/cart/` | Cart, held in the browser |
| `/checkout/` | The order form |
| `/order/<reference>/` | Confirmation |
| `/locations/` | Stores, addresses, and postal codes |

The cart lives in the browser under the versioned key `shop.cart.v1` and holds item ids and
whole quantities only. Prices and availability always come from the server through
`/api/public/cart/`. An order changes only the online stock pool, never a branch pool, and each
sale event's note carries its order reference.

## Populate the demo database

The command writes through the same services the staff API uses, so a second run reports the same
catalogue and adds nothing.

```bash
uv run python backend/manage.py populate_shop --email owner@example.com
```

## Images

An item's image is a location supplied by staff, never an upload: either a path relative to the
app static files, such as `shop/img/ethiopia-guji.png`, or an absolute `http(s)` URL. A blank
value renders the bundled placeholder.

## Staff API

The base path is `/api/`. A missing session is 401, a role refusal is 403, and a store refusal is
403. Every list is paged with `page` and `page_size` up to 100.

| Route | What it does |
|---|---|
| `/api/auth/login/` | Start a session |
| `/api/auth/logout/` | End the session |
| `/api/auth/me/` | The signed in account |
| `/api/accounts/` | Accounts, scoped by role and store |
| `/api/employees/` | Employee profiles |
| `/api/stores/` | Stores |
| `/api/products/` | Catalogue |
| `/api/shifts/` | The schedule |
| `/api/stock/` | Stock rows, scoped by store and pool |
| `/api/stock/movements/` | Record a delivery, a sale, or waste |
| `/api/stock/counts/` | Record a count |
| `/api/stock/low/` | Rows below their product's threshold |
| `/api/stock/activity/` | Every change in scope, newest first |
| `/api/stock/waste/` | Waste report with per item totals |
| `/api/orders/` | The staff order list, newest first |

The public JSON sits under `/api/public/`: products, cart, orders, and stores. Every public view
allows an anonymous caller and carries no session.

## Checks

```bash
uv run pytest
make lint
```

CI runs from `.github/workflows/ci.yml`: `lint` on `ubuntu-slim`, and `tests` on `ubuntu-24.04`
with a `mongo:8.0` service started as a replica set and initiated before the suite runs.
