# Data Model: M4 Shop

M4 adds **one collection**, `commerce_order`, **one migration** on `catalog_product`, and **no
new index on an existing collection**. The cart is never stored on the server.

## New collection, `commerce_order`

### `Order`

| Field | Type | Note |
|---|---|---|
| `_id` | ObjectId | `ObjectIdAutoField`, as everywhere in this project |
| `reference` | string, 12, unique | Random, generated before the retry (R5) |
| `status` | string, 8 | One value today: `PLACED` |
| `placed_at` | datetime | Set inside the checkout transaction |
| `total` | decimal, 12 places, 2 decimals | Sum of the line totals, snapshotted |
| `items` | embedded array of `OrderItem` | At least 1, at most 20 |

Indexes:

| Index | Purpose |
|---|---|
| `reference`, unique | The confirmation page looks up by it, and it must not repeat |
| `placed_at` descending, `_id` descending | The staff list, newest first, with a stable tiebreak |

### `OrderItem`, embedded and unmanaged

Subclasses `django_mongodb_backend.models.EmbeddedModel`, which is abstract and unmanaged, so it
creates no collection and no migration of its own. It is stored through
`EmbeddedModelArrayField` on `Order` (R2).

| Field | Type | Note |
|---|---|---|
| `product_id` | ObjectId | A copy, not a foreign key, so deleting an item cannot rewrite history |
| `name` | string, 120 | Snapshot from the moment of the sale |
| `unit` | string, 8 | Snapshot |
| `quantity` | integer | Whole units, 1 to 99 |
| `unit_price` | decimal, 10 places, 2 decimals | Snapshot, never re-read from the catalogue |

The line total is derived as `quantity * unit_price` and is never stored. One number cannot
disagree with itself.

### State changes

One state exists, `PLACED`, written once at creation and never changed. There is no transition
table because there is no transition. A later milestone that adds fulfilment adds values, not
columns.

## Changes to `catalog_product`

| Field | Type | Default | Note |
|---|---|---|---|
| `sellable` | boolean | `False` | An item must be marked sellable to reach the shop |
| `image` | string, 300, blank allowed | `""` | A location, either relative to static or an absolute URL |

Migration `0003_sellable_image`. Both fields have a default, and the database is empty, so the
migration needs no backfill.

## Validation rules

| Rule | Enforced in | Refusal |
|---|---|---|
| `sellable` requires a price | `catalog` serializer | 400 |
| `image` is blank, a relative path without a leading slash or `..`, or an `http(s)` URL | `catalog` serializer | 400 |
| The cart holds 1 to 20 lines | `commerce.services.create_order` | 400 |
| No duplicate item in the cart | `commerce.services.create_order` | 400 |
| Quantity is a whole number from 1 to 99 | `commerce.services.create_order` | 400 |
| Every item is sellable and priced | `commerce.services.create_order` | 400 |
| The online quantity covers the line | `inventory` private write helper | 409 |
| The reference is unique | MongoDB unique index | Regenerated once |

## Derived read shapes, not storage

These shapes are computed per request and stored nowhere.

### Public item

| Field | Source |
|---|---|
| `id`, `name`, `description`, `price`, `unit`, `image` | The catalogue item |
| `available` | The online row's `current_stock`, or 0 when no row exists (R6) |
| `max_quantity` | `min(99, available)` |
| `in_stock` | `available > 0` |

The grid uses `in_stock` only. The item page uses `available` to say "Only N left" when
`0 < available < 99`, and "In stock" otherwise. The number travels in every payload because the
same serializer serves the list and the item page; the display rule lives in the template.

### Cart line

The same fields as a public item, without `description`. An id that cannot be resolved is simply
absent from the answer, and the page marks that line unavailable.

### Store

`id`, `name`, `address`, `postal_code`. Nothing else is exposed to the shop.

### Order, as staff read it

The stored fields, with `items` as an array of the five line fields, plus the standard paged
envelope.

## What is deliberately not stored

- No cart on the server. The browser holds it.
- No reservation and no hold. The conditional update is the only protection.
- No customer, no address, no email.
- No price or name in the cart.
- No line total on the order.
- No second collection for order lines.
- No reference link on the stock event. The event's `note` carries the reference as text (R10).
