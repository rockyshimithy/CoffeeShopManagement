# API Contract: M4 Shop

Public JSON lives under `/api/public/`. Pages live at the site root. The staff API keeps its
current base path, its current answers, and its current permissions. Identifiers are 24
character ObjectId hex strings.

## Common rules

- Every `/api/public/` route allows an anonymous caller and never resolves a session, so no CSRF
  token is involved. There is no session state to forge, and rate limiting is the only abuse
  control.
- Pages are served to anyone. The staff API is unchanged: a missing session is still 401 and a
  role refusal is still 403.
- Prices and totals travel as decimal strings with two places: `"12.50"`, `"25.00"`.
- Quantities on an order line are whole numbers. Stock quantities elsewhere keep the M2 rules.
- Instants travel as ISO 8601 with `Z`.
- Every list uses the shared pager: `page`, `page_size` up to 100, and a
  `{count, next, previous, results}` envelope.
- An unknown item id, a hidden item, or an unknown reference is 404. A hidden item is one that is
  not sellable or has no price.

## Objects

### Public item

```json
{
  "id": "65f1c0a2b3d4e5f6a7b8c9d2",
  "name": "Ethiopia Guji",
  "description": "Washed, floral, 250 g.",
  "price": "12.50",
  "unit": "bag",
  "image": "shop/img/ethiopia-guji.jpg",
  "available": 5,
  "max_quantity": 5,
  "in_stock": true
}
```

`available` is the online quantity, or 0 when the item has no online stock row. `max_quantity` is
`min(99, available)`. `image` may be an empty string.

### Cart line

The public item without `description`, and without an item that could not be resolved.

### Store

```json
{
  "id": "65f1c0a2b3d4e5f6a7b8c9d1",
  "name": "Camden",
  "address": "12 Parkway",
  "postal_code": "NW1 7AB"
}
```

### Order, staff read

```json
{
  "reference": "V1StGXR8Z5jd",
  "status": "PLACED",
  "placed_at": "2026-12-01T13:35:22Z",
  "total": "25.00",
  "items": [
    {
      "product_id": "65f1c0a2b3d4e5f6a7b8c9d2",
      "name": "Ethiopia Guji",
      "unit": "bag",
      "quantity": 2,
      "unit_price": "12.50"
    }
  ]
}
```

## Routes

### `GET /api/public/products/`

Query: `q` optional, at most 100 characters. `page`, `page_size` optional.

Answers a paged envelope of public items, alphabetical by name with `id` as the tiebreaker.
`q` matches the name or the description, case insensitive, by substring. An empty result is 200
with `results: []`. A `q` longer than 100 characters is 400.

### `GET /api/public/products/<id>/`

Answers one public item. 404 for an unknown id, a non sellable item, or an item with no price.

### `GET /api/public/cart/?ids=<id,id,...>`

Query: `ids` required, 1 to 20 comma separated ids.

Answers `{"results": [cart line, ...]}` in the order the ids were given, skipping ids that cannot
be resolved. Never fails because one id is unknown. Answers `Cache-Control: no-store`.

Refusals:

| Case | Answer |
|---|---|
| `ids` missing or empty | 400 |
| More than 20 ids | 400 |
| A value that is not a 24 character hex id | 400 |

### `GET /api/public/stores/`

Answers a paged envelope of stores, alphabetical by name.

### `POST /api/public/orders/`

Request:

```json
{
  "items": [
    {"product_id": "65f1c0a2b3d4e5f6a7b8c9d2", "quantity": 2},
    {"product_id": "65f1c0a2b3d4e5f6a7b8c9d7", "quantity": 1}
  ]
}
```

Answers 201 with the order reference, total, and placed instant:

```json
{
  "reference": "V1StGXR8Z5jd",
  "total": "37.50",
  "placed_at": "2026-12-01T13:35:22Z"
}
```

Refusals:

| Case | Answer | Body |
|---|---|---|
| Empty list, or more than 20 lines | 400 | `{"items": ["<cart level message>"]}`, naming no line |
| Duplicate id, or a whole quantity outside 1 to 99 | 400 | `{"items": ["Line <n>: <reason>"]}` |
| A malformed id, or a fractional quantity | 400 | `{"items": [{"<field>": ["<reason>"]}]}`, keyed by the line's index in the list |
| An item is unknown, not sellable, or has no price | 400 | `{"items": ["Line <n>: this item is no longer on sale."]}` |
| A line has less online stock than requested | 409 | `{"detail": "<item name>: only <n> left."}` plus `Retry-After: 1` |
| The same attempt keeps losing a write conflict three times | 409 | `{"detail": "The shop could not place the order while stock was changing. Try again."}` plus `Retry-After: 1` |

The checkout page re-renders the same messages and forwards the same `Retry-After` header.

The 409 names the item and the remaining count because FR-024 requires the refusal to name the
item. This differs on purpose from the staff stock wording in
`specs/003-inventory-stock/contracts/api.md`, which addresses a stock keeper recording a
movement and is not shown to a visitor.

The order is all or nothing. Any 400 or 409 leaves the order count, every online quantity, and
every stock event exactly as they were.

### `GET /api/orders/`

Staff only. The actor must reach every store, which is the rule the online pool already uses.
Answers a paged envelope of orders, newest first, with a stable tiebreak.

| Caller | Answer |
|---|---|
| No session | 401 |
| A role whose assignments do not cover every store | 403 |
| ADMIN, or a regional manager assigned to every store | 200 |

## Pages

| Path | Purpose | Notes |
|---|---|---|
| `/` | Landing | Static content plus one entry point to the shop |
| `/shop/` | Item list and search | Rendered server side; search reads `q` from the query string |
| `/shop/<id>/` | Item page | 404 for a hidden item; shows the online number when it constrains |
| `/cart/` | Cart | A shell; the browser holds the lines and resolves them with the cart route |
| `/checkout/` | Checkout step | Submits the order and redirects to the confirmation page. The lines are read only here; quantity and removal live on `/cart/` |
| `/order/<reference>/` | Confirmation | 404 for an unknown reference, `Cache-Control: no-store` |
| `/locations/` | Store list | Reads the public store route server side |

Navigation and footer appear on every page above. No page requires a session, and no page links
to the staff API.
