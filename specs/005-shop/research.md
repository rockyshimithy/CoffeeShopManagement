# Research: M4 Shop

Phase 0 decisions. Each entry states the decision, why it wins here, and what was rejected.
Where a claim rests on something in this repository or in the installed backend, the evidence is
named so it can be checked rather than believed.

Sources carried in and not repeated here: `specs/003-inventory-stock/research.md` R1 (decimals,
never floats), R5 (the actor name is a snapshot with no foreign key), R8 (pool visibility follows
store reach), R19 (retry budget), and `specs/004-inventory-insight/research.md` R4 (a sort with an
`id` tiebreak is a blocking sort on this backend, accepted only on bounded sets).

## R1. Two apps, and where each responsibility lands

**Decision**: `apps.commerce` holds `Order`, `OrderItem`, `create_order`, `list_orders`, and the
staff order list route. `apps.shop` holds the pages, the public JSON, the serializers, templates,
static files, and the populate command.

**Rationale**: MACRO decision 32. `commerce` is a context, so it owns models and services and
exposes its own routes. `shop` is the Shop surface, so it owns presentation and the anonymous
entry points. The dependency arrow points one way: `shop` calls `commerce.services`, never the
reverse.

**Alternatives considered**: one app holding both (rejected in decision 31 and 32); a `web` app
for pages plus `commerce` for orders (two apps either way, and `shop` names the surface MACRO
already defines).

## R2. Order lines are embedded models, not a list of dictionaries

**Decision**: `OrderItem` subclasses `django_mongodb_backend.models.EmbeddedModel` and is stored
through `EmbeddedModelArrayField(OrderItem)` on `Order`.

**Rationale**: MACRO's data shape says the lines are embedded, and decision 7 gives the reason.
The installed backend provides both classes (`django_mongodb_backend/fields/embedded_model.py`
and `embedded_model_array.py`), and `EmbeddedModel` is abstract and unmanaged
(`django_mongodb_backend/models.py:7`), so it needs no table, no migration of its own, and no
primary key. Each line carries `product_id`, `name`, `unit`, `quantity`, `unit_price`, per
decision 35.

**Alternatives considered**: a list of plain dicts on an `ArrayField` (no validation, no typed
access); a separate collection with a foreign key (contradicts decision 7 and costs a join per
line, which this backend handles badly).

## R3. The transaction belongs to `commerce`, and `inventory` refuses to run outside one

**Decision**: `commerce.services.create_order` opens one
`django_mongodb_backend.transaction.atomic` block, calls
`inventory.services.apply_online_sale`, and creates the order inside the same block. The whole
operation is wrapped in `core.transactions.retry_on_conflict`. `apply_online_sale` raises if
`connection.in_atomic_block_mongo` is false.

**Rationale**: decision 33. Two collections must agree, so one transaction must cover both. The
order write belongs to `commerce`, so `commerce` is the only place that can own the boundary
without `inventory` learning about orders. The guard turns the contract into something that
fails loudly instead of a comment: I ran the flag against the running database and confirmed it
is `False` outside the block, `True` inside, and `False` again after, with
`django_mongodb_backend.transaction.atomic`. Nesting is counted by the backend, so an accidental
inner block would still commit once, but the guard keeps the design honest.

**Alternatives considered**: `inventory` owns the transaction and takes a callback for the order
write (the callback crosses the boundary and teaches `inventory` about orders); two transactions
with compensation (contradicts decision 33 and the reproducibility promise in the spec).

## R4. One private per-line write helper, two public entry points

**Decision**: extract the body of `_record`'s `operation()` into a private helper that takes the
row, the movement type, the quantity, the instant, the actor snapshot, and a
`create_if_missing` flag. `_record` calls it with `create_if_missing=True` for deliveries and
counts. `apply_online_sale` calls it with `create_if_missing=False`, because a sale must never
create a stock row.

**Rationale**: decision 19, as amended, says one helper keeps the number and the event in
agreement. The flag is the only real difference between the two callers, and it matters: creating
a zero row on a sale would turn "no stock" into "a row that exists with zero", which would then
look like a stocked item to every later read. Keeping the conditional update
`current_stock__gte=quantity` inside the helper is what makes an overdraw impossible under
concurrency.

The refusal is explicit. A sale with no row, or with a row below the requested quantity, raises
the overdraw error, which the view reports as 409, so a failed checkout leaves no row, no event,
and no order. Only a delivery and a count may bring a pool into existence, and the flag is stated
at each call site rather than defaulted.

**Alternatives considered**: `apply_online_sale` writing its own update (two implementations of
the only rule that matters); the populate command and the staff path sharing a flag on the public function
(widens the staff surface for a shop concern).

## R5. The reference is random, generated once, and unique by index

**Decision**: `secrets.token_urlsafe(9)`, which gives 12 characters and 72 bits, generated before
`retry_on_conflict` and stored on a unique index. A duplicate key raises, and the create is
retried once with a fresh value.

**Rationale**: decision 35 makes the reference the only access control on a public confirmation
page, and an ObjectId is timestamp prefixed, so its range can be walked. Generating it before the
retry means all three attempts of one checkout carry the same value, which the response and the
logs then agree on. At 72 bits, a collision is far less likely than the duplicate key check
costs.

**Alternatives considered**: the ObjectId (guessable); a sequential number (enumerable, and it
leaks order volume); a UUID4 hex (32 characters, unreadable, and no more secure here).

## R6. Availability is one batched read, and a missing row is zero

**Decision**: `inventory.services.online_quantities(product_ids)` returns
`{product_id_hex: current_stock}` from `Stock` filtered to `pool_type=ONLINE` and
`store_id=None`. A product with no row is absent from the dict, and every caller treats absence
as zero.

**Rationale**: decision 20 forbids per row reads, and decision 36 says a missing online row counts
as zero. A sellable item may have no online row yet, and reading that as "in stock" would let a
checkout fail on an item that never had stock. This is the same manual batch pattern as
`inventory.enrich`.

**Alternatives considered**: a per item query (N+1); defaulting to a positive number (wrong by
construction); storing an availability flag on the product (a second source of truth that the
stock write would have to maintain).

## R7. The cart answer is one GET of bounded size

**Decision**: `GET /api/public/cart/?ids=<comma separated ObjectIds>`, at most 20 ids, answering JSON with
`Cache-Control: no-store`. Unknown ids are omitted, not an error. Malformed
ids and more than 20 are 400.

**Rationale**: decision 34. One request, two queries, no request body, and a GET that behaves
like a read. Twenty ids cost about 510 characters, against the usual 2000 character URL limit.
`no-store` prevents a reload from showing a price that the page no longer stands behind.

**Alternatives considered**: one request per line (up to 20 requests per cart view); a POST that
only reads (works, but expresses a safe operation as unsafe and needs a body serializer); the
cart in a cookie so the page renders server side (saves the request, adds cookie encoding,
expiry, and a second place the cart can disagree at checkout).

## R8. Public payloads have their own serializers

**Decision**: `shop` defines `PublicProductSerializer`, `PublicStoreSerializer`, and
`CartQuerySerializer`. It imports no serializer, filter, or view from `catalog` or `stores`.

**Rationale**: decision 31. `ProductSerializer` includes `low_stock_threshold`, and
`ProductFilter` exposes an exact price match, which decision 36 replaces with one `q` parameter.
Sharing them would mean overriding most of the class anyway, and would let a staff change alter
the shop silently.

**Alternatives considered**: subclassing the staff viewsets (rejected in decision 31); reusing
`ProductSerializer` and removing the threshold in the view (a payload rule living in the wrong
place).

## R9. `sellable` and `image` on the product, with one write rule

**Decision**: `sellable = BooleanField(default=False)` and
`image = CharField(max_length=300, blank=True, default="")`. `ProductSerializer.validate` refuses
`sellable=True` with no price, and refuses an image that is neither blank, a relative path
without a leading slash or `..`, nor an `http`/`https` URL.

**Rationale**: decision 34 records "a product that is on sale has a price", and decision 37
records the image as a location. Both are additive fields with a default, so the migration on an
empty database changes nothing and needs no backfill. Defaulting `sellable` to `False` means no
item becomes sellable by omission.

**Alternatives considered**: making `price` required (a supply item would need a fake price);
`ImageField` (a new dependency, media settings, and a deployment decision that open decision 4
already owns).

## R10. The sale event carries the order reference in its note

**Decision**: `apply_online_sale` writes `note = "Order <reference>"` on each `SOLD` event.

**Rationale**: the M4 exit criterion says the order and the online stock change are visible.
`StockEvent.note` is already a free text field of 200 characters, and `validate_note` only
requires a note for waste, so a sale may carry one. With the reference in the note, the M3
activity feed links a movement to the order that caused it without a new field, a new index, or a
join. `StockEvent` stays append only and unchanged.

**Alternatives considered**: an `order_id` field on the event (a schema change for one lookup,
and M3's feed would still need a join to show anything); no link at all (the exit criterion's
"visible" would be satisfied only by coincidence of timing).

## R11. The demo data is populated through services, from one command

**Decision**: `shop/management/commands/populate_shop.py` creates the two demo stores through
`stores.services.create_store`, products through a new
`catalog.services.create_product`, and records stock through the existing
`inventory.services.record_movement` with an ADMIN actor named on the command line.

**Rationale**: the database is empty, so the shop shows nothing until a catalogue exists. Writing
`Stock` directly would break decision 19, and `record_movement` already enforces the pool rules,
creates the online row, and writes the matching event. Calling both from `shop` keeps the
command in one place while every write still belongs to the context that owns it. An ADMIN actor
is needed because the online pool is reachable only by an actor whose assignments cover every
store.

**Alternatives considered**: a fixture file (bypasses the write path and the validators); two
commands, one per context (honest, but the demo is one action for the person running it); direct
model writes (forbidden).

## R12. CI runs two jobs, and the tests job needs Docker

**Decision**: `.github/workflows/ci.yml` with a `lint` job on `ubuntu-slim` running ruff check and
ruff format check, and a `tests` job on `ubuntu-24.04` with a `mongo:8.0` service container
started with `--replSet rs0`, a `mongosh` step that runs `rs.initiate()` and waits for primary,
then `uv run pytest`. Both jobs use `astral-sh/setup-uv` with caching, `concurrency` cancels an
in-progress run on a new push, and `paths-ignore` skips documentation only changes.

**Rationale**: decision 38, and the handoff's note that nothing runs the suite on push. The tests
job cannot use `ubuntu-slim`: that runner is an unprivileged container without Docker, so service
containers are unavailable, and its 15 minute limit is close to the suite's runtime once the shop
tests join. The repository is public, so standard runners cost nothing.

**Alternatives considered**: one job (lint would wait six minutes to report); `ubuntu-latest`
(moves when GitHub promotes an image); installing `mongod` inside a slim runner (no privileges,
and a hand rolled replica set).
