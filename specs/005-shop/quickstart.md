# Quickstart: M4 Shop

A runnable proof that the milestone works. Run every command from the repository root. This
guide validates the contract in `contracts/api.md`; it does not repeat the field rules, which
live there. Implementation detail belongs in `tasks.md`, not here.

M4 adds one migration, so step 2 reports work to apply, unlike M3.

## Prerequisites

- Docker and Docker Compose
- `uv` installed
- Port 8000 free for the API, port 27017 free for MongoDB
- A clean database, which is the current state

## 1. Start MongoDB

```bash
docker compose up -d mongo
docker compose ps mongo
```

Expected: the `mongo` service is `healthy`. The checkout transaction needs the replica set, so do
not start a standalone `mongod`.

## 2. Apply the migrations

```bash
uv run python src/manage.py migrate
```

Expected: `catalog` applies `0003_sellable_image`, and `commerce` applies `0001_initial`. No
other app reports work.

## 3. Create the staff actor

The command writes stock through the real write path, and the online pool is reachable only by an
actor whose assignments cover every store, so an admin is required.

```bash
make admin EMAIL=owner@example.com PASSWORD=change-me-now
```

## 4. Populate the demo database

```bash
uv run python src/manage.py populate_shop --email owner@example.com
```

Expected: it reports the number of items created and the online quantity it recorded for each.
Run it twice and it reports the same catalogue without duplicating items.

## 5. Start the server

```bash
make run-dev
```

## 6. Walk the shop as a visitor

Open these in a browser with no session:

| Step | Address | Expected |
|---|---|---|
| Landing | `http://localhost:8000/` | Landing page with navigation and footer |
| List | `http://localhost:8000/shop/` | Items alphabetical, 20 per page, each labelled in stock or sold out, never a number |
| Search | `http://localhost:8000/shop/?q=guji` | Only items whose name or description holds "guji" |
| Empty search | `http://localhost:8000/shop/?q=zzzz` | An empty list, not an error |
| Item | `http://localhost:8000/shop/<id>/` | Name, price, unit, image; "Only 5 left" when the online number is under 99 |
| Add | The add control | The cart badge changes; reload and the cart is still there |
| Cart | `http://localhost:8000/cart/` | Lines with unit and unit price, editable quantities, line totals, order total, all from the server |
| Checkout | The checkout control | The same lines read only, an Edit cart link, and Place order; confirmation with a 12 character reference and the total |
| Confirmation | `http://localhost:8000/order/<reference>/` | The same order; reload still works |
| Locations | `http://localhost:8000/locations/` | Every store with address and postal code |

## 7. Check the stock change as staff

Log in and keep the session in the gitignored `.cache/` folder.

```bash
mkdir -p .cache
curl -s -c .cache/session.txt -X POST http://localhost:8000/api/auth/login/ \
  -H 'Content-Type: application/json' \
  -d '{"email":"owner@example.com","password":"change-me-now"}'
curl -s -b .cache/session.txt 'http://localhost:8000/api/stock/?pool=ONLINE'
```

Expected: the online quantity for every item in the order fell by exactly the quantity bought.
No branch row changed.

## 8. Check the order is visible to staff

```bash
curl -s -b .cache/session.txt 'http://localhost:8000/api/orders/'
```

Expected: the order appears, newest first, with its lines and total. A barista account answers
403, and the same call with no cookie answers 401.

## 9. Check the link between the order and the movement

```bash
curl -s -b .cache/session.txt 'http://localhost:8000/api/stock/activity/'
```

Expected: a `SOLD` event per line, whose note reads `Order <reference>`, which is R10.

## 10. Check all or nothing

Take an item id and a quantity above its online stock but inside the allowed range.

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:8000/api/public/orders/ \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"product_id":"<id>","quantity":99}]}'
```

Expected: `409`, with a `Retry-After: 1` header. Then repeat steps 7 and 8: the online quantity
is unchanged and the order count did not grow.

## 11. Check the public surface refuses nothing internal

```bash
curl -s 'http://localhost:8000/api/public/products/' | grep -c low_stock_threshold
curl -s 'http://localhost:8000/api/public/products/<id>/' | grep -c branch
```

Expected: `0` from both. A hidden item, meaning not sellable or unpriced, answers 404 at its own
address.

## 12. Check CI

Push the branch with human approval, then open the repository's Actions tab.

Expected: `lint` finishes in about a minute on `ubuntu-slim`, and `tests` runs ruff-free pytest
against the Mongo service with the replica set initiated. Both green.

## Full check

```bash
uv run pytest
uv run ruff check . && uv run ruff format --check .
```

Expected: the 285 tests that existed before this milestone still pass, plus the new shop tests.
Any failure here is a plan failure, not a quickstart failure.
