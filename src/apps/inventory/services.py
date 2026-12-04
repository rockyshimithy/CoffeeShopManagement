"""The single write path for stock, plus the reads the endpoints need.

``record`` is the only function in the project that writes ``Stock`` or
``StockEvent``. It opens one transaction, applies the number with a targeted
update, and appends the event, so the two can never disagree (FR-024, I4).
"""

from decimal import Decimal

from django.db import DatabaseError, connection
from django.db.models import Count, F, Q, Sum
from django.utils import timezone
from django_mongodb_backend.transaction import atomic
from rest_framework import serializers
from rest_framework.exceptions import APIException

from apps.catalog.services import product_exists, product_labels, product_thresholds
from apps.identity.permissions import (
    reaches_every_store,
    require_action,
    require_stock_access,
    scope_store_ids,
)
from apps.stores.services import store_exists, store_names
from core.transactions import retry_on_conflict

from .models import EventKind, Movement, Pool, Stock, StockEvent
from .serializers import CountWriteSerializer, MovementWriteSerializer
from .validators import (
    validate_instant,
    validate_movement_type,
    validate_note,
    validate_pool,
    validate_quantity,
)

STOCK_ATTEMPTS = 3
SUBTRACTING = frozenset({Movement.SOLD, Movement.WASTE})

NOT_FOUND_PRODUCT = "No product exists with this id."
NOT_FOUND_STORE = "No store exists with this id."
OVERDRAW = "There is not enough stock for this movement. Record a count first."
CONFLICT = (
    "The stock changed while this write was being applied. "
    "Nothing was saved. Try again."
)


class StockConflict(APIException):
    """Three lost write conflicts in a row. Nothing was applied, so resending is safe.

    The server stops after three rounds. ``wait`` becomes ``Retry-After: 1``, which
    hands the next round to the client without spending a connection here. One
    second is the header's smallest unit, not a measurement: the conflict clears in
    milliseconds, and a client that resends sooner is also safe.
    """

    status_code = 409
    wait = 1  # DRF's exception handler renders this as Retry-After
    default_detail = CONFLICT
    default_code = "stock_conflict"


class Overdraw(Exception):
    """A line asked for more than the pool holds.

    Carries the id of the product whose line could not be applied, so the caller
    can name it. Each entry point answers in its own terms: a staff movement
    becomes a field error, and a checkout becomes a 409 the visitor can retry.
    """

    def __init__(self, product_id=None):
        super().__init__(str(product_id))
        self.product_id = product_id


class StockShortage(APIException):
    """The shop could not take one line. The order leaves no trace."""

    status_code = 409
    wait = 1  # DRF's exception handler renders this as Retry-After
    default_detail = OVERDRAW
    default_code = "stock_shortage"


def stock_scope(queryset, actor, store_id=None):
    """Limit a stock queryset to what the actor may see.

    A branch pool is a store, so the store assignment decides it. The online pool
    has no store, so it is reachable only by an actor whose assignments already
    cover every store. Both answers come from ``identity.permissions``, so no role
    comparison exists here (SC-006).
    """
    store_ids = scope_store_ids(actor, store_id)
    if store_id is None and reaches_every_store(actor):
        return queryset.filter(Q(store_id__in=store_ids) | Q(store_id__isnull=True))
    return queryset.filter(store_id__in=store_ids)


def enrich(rows) -> dict:
    """The lookups one page of stock rows needs, batched after pagination.

    Two queries per page instead of two per row, which is the rule that replaces
    ``prefetch_related()`` on this backend.
    """
    rows = list(rows)
    product_ids = [row.product_id for row in rows]
    return {
        "labels": product_labels(product_ids),
        "thresholds": product_thresholds(product_ids),
        "store_names": store_names([row.store_id for row in rows]),
    }


def event_scope(actor, store_id=None, product_id=None):
    """Every event the actor may see, newest first, optionally for one item.

    The store rule is the stock list's, reused rather than repeated (R5). The
    queryset is returned unsliced so a report can aggregate and page on it.
    """
    queryset = stock_scope(StockEvent.objects.all(), actor, store_id)
    if product_id is not None:
        queryset = queryset.filter(product_id=product_id)
    return queryset.order_by("-at", "-id")


def enrich_events(events, more_product_ids=()) -> dict:
    """The lookups one page of events needs, batched after pagination.

    ``more_product_ids`` lets the report resolve the totals table in the same
    batch as the page rows. Thresholds are never fetched (R9).
    """
    rows = list(events)
    product_ids = {row.product_id for row in rows}
    product_ids.update(more_product_ids)
    return {
        "labels": product_labels(product_ids),
        "store_names": store_names([row.store_id for row in rows]),
    }


def waste_totals(queryset) -> list:
    """One row per item: exact total wasted and how many events.

    The queryset is already filtered by scope, kind, type, range, and item, and
    is unsliced, so the answer covers the whole window rather than one page (R1).
    """
    return list(
        queryset.values("product_id")
        .annotate(total=Sum("quantity"), events=Count("id"))
        .order_by("-total", "product_id")
    )


def record_movement(actor, data: dict) -> StockEvent:
    """Record a delivery, a sale, or waste."""
    serializer = MovementWriteSerializer(data=data)
    serializer.is_valid(raise_exception=True)
    return _record(actor, kind=EventKind.MOVEMENT, **serializer.validated_data)


def record_count(actor, data: dict) -> StockEvent:
    """Record an observation of the shelf."""
    serializer = CountWriteSerializer(data=data)
    serializer.is_valid(raise_exception=True)
    return _record(actor, kind=EventKind.COUNT, **serializer.validated_data)


def apply_online_sale(lines, at, actor_id, actor_name, note) -> list:
    """Write one SOLD movement per line, inside the caller's transaction.

    ``lines`` is a sequence of ``(product_id, quantity)`` pairs. The caller owns
    the transaction, so a refusal here aborts the order too. A missing row, or a
    row that no longer holds the number, raises ``Overdraw`` carrying the product
    id, and the checkout answers 409 (R4). A sale never creates a row: absence
    means zero (R6).
    """
    if not connection.in_atomic_block_mongo:
        raise RuntimeError("apply_online_sale must run inside a transaction.")

    instant = at or timezone.now()
    events = []
    for product_id, quantity in lines:
        row = _row_for(product_id, Pool.ONLINE, None, create_if_missing=False)
        events.append(
            _apply_line(
                row,
                movement_type=Movement.SOLD,
                quantity=Decimal(quantity),
                instant=instant,
                actor_id=actor_id,
                actor_name=actor_name,
                note=note,
            )
        )
    return events


def online_quantities(product_ids) -> dict:
    """``{product_id_hex: current_stock}`` for the online pool, in one query.

    A product with no online row is absent from the answer, and every caller
    reads absence as zero (R6).
    """
    ids = [product_id for product_id in product_ids if product_id is not None]
    if not ids:
        return {}
    rows = Stock.objects.filter(
        product_id__in=ids, pool_type=Pool.ONLINE, store_id=None
    ).values_list("product_id", "current_stock")
    return {str(product_id): quantity for product_id, quantity in rows}


def _record(
    actor,
    *,
    kind,
    product_id,
    pool_type,
    store_id,
    movement_type=None,
    quantity=None,
    counted=None,
    note="",
    at=None,
) -> StockEvent:
    """The one write. Every branch below ends in one update and one event."""
    require_action(actor, "stock.record")
    require_stock_access(actor, store_id)
    validate_pool(pool_type, store_id)
    if kind == EventKind.MOVEMENT:
        validate_movement_type(movement_type, pool_type)
        validate_quantity(quantity)
        validate_note(movement_type, note)
    else:
        validate_quantity(counted, allow_zero=True, field="counted")

    instant = at or timezone.now()
    by_name = _display_name(actor)

    if not product_exists(product_id):
        raise serializers.ValidationError({"product": [NOT_FOUND_PRODUCT]})
    if store_id is not None and not store_exists(store_id):
        raise serializers.ValidationError({"store": [NOT_FOUND_STORE]})

    def operation():
        with atomic():
            row = _row_for(product_id, pool_type, store_id, create_if_missing=True)
            if kind == EventKind.COUNT:
                validate_instant(instant, row.last_count_at)
                Stock.objects.filter(pk=row.pk).update(
                    current_stock=counted,
                    last_count=counted,
                    last_count_at=instant,
                )
                _touch_last_event(row, instant)
                return _event(
                    row,
                    kind=kind,
                    counted=counted,
                    instant=instant,
                    actor_id=actor.pk,
                    actor_name=by_name,
                    note=note,
                )
            return _apply_line(
                row,
                movement_type=movement_type,
                quantity=quantity,
                instant=instant,
                actor_id=actor.pk,
                actor_name=by_name,
                note=note,
            )

    try:
        return retry_on_conflict(operation, attempts=STOCK_ATTEMPTS)
    except Overdraw as exc:
        raise serializers.ValidationError({"quantity": [OVERDRAW]}) from exc
    except DatabaseError as exc:
        raise StockConflict() from exc


def _row_for(product_id, pool_type, store_id, *, create_if_missing) -> Stock:
    """The row for one pool, created only where a delivery or a count may.

    A sale never creates a row, because a zero row would then look stocked to
    every later read (R4).
    """
    row = Stock.objects.filter(
        product_id=product_id, pool_type=pool_type, store_id=store_id
    ).first()
    if row is not None:
        return row
    if not create_if_missing:
        raise Overdraw(product_id)
    return Stock.objects.create(
        product_id=product_id, pool_type=pool_type, store_id=store_id
    )


def _apply_line(
    row, *, movement_type, quantity, instant, actor_id, actor_name, note
) -> StockEvent:
    """One movement on one row: the conditional update, then its event.

    The subtraction is conditional on the row still holding the number, so two
    writers cannot both spend it. Nothing is read into Python and saved.
    """
    validate_instant(instant, row.last_count_at)
    if movement_type in SUBTRACTING:
        updated = Stock.objects.filter(pk=row.pk, current_stock__gte=quantity).update(
            current_stock=F("current_stock") - quantity
        )
        if not updated:
            raise Overdraw(row.product_id)
    else:
        Stock.objects.filter(pk=row.pk).update(
            current_stock=F("current_stock") + quantity
        )
    _touch_last_event(row, instant)
    return _event(
        row,
        kind=EventKind.MOVEMENT,
        movement_type=movement_type,
        quantity=quantity,
        instant=instant,
        actor_id=actor_id,
        actor_name=actor_name,
        note=note,
    )


def _touch_last_event(row, instant) -> None:
    """Move ``last_event_at`` forward only, never back (FR-004).

    A backdated movement is allowed before any count exists, and it must not
    make an older instant look like the newest event. The condition lives in
    the match, so two writers cannot rewind each other either.
    """
    Stock.objects.filter(pk=row.pk).filter(
        Q(last_event_at__isnull=True) | Q(last_event_at__lt=instant)
    ).update(last_event_at=instant)


def _event(
    row,
    *,
    kind,
    movement_type=None,
    quantity=None,
    counted=None,
    instant,
    actor_id,
    actor_name,
    note,
) -> StockEvent:
    """One appended event for the row that a movement or a count just changed."""
    return StockEvent.objects.create(
        stock_id=row.pk,
        product_id=row.product_id,
        pool_type=row.pool_type,
        store_id=row.store_id,
        kind=kind,
        type=movement_type,
        quantity=quantity,
        counted=counted,
        by_id=actor_id,
        by_name=actor_name,
        at=instant,
        note=note,
    )


def _display_name(actor) -> str:
    name = f"{actor.first_name} {actor.last_name}".strip()
    return (name or actor.email)[:120]


def stock_after(event: StockEvent) -> Stock:
    """The row an event belongs to, read after the write inside the same request."""
    return Stock.objects.get(pk=event.stock_id)


def list_events(stock_id, page: int, page_size: int):
    """One record's history, newest first, with a stable order for equal instants."""
    queryset = StockEvent.objects.filter(stock_id=stock_id).order_by("-at", "-id")
    total = queryset.count()
    offset = (page - 1) * page_size
    return total, list(queryset[offset : offset + page_size])


def low_stock(actor, store_id, page: int, page_size: int):
    """Rows strictly below their product's threshold, worst first.

    The shortage spans two collections, so the order and the page happen here.
    A Mongo ``$lookup`` would move the sort into the database and bypass the ORM
    for one endpoint; the working set is the actor's stores times the catalog.
    """
    rows = list(stock_scope(Stock.objects.all(), actor, store_id))
    thresholds = product_thresholds([row.product_id for row in rows])
    low = []
    for row in rows:
        threshold = thresholds.get(str(row.product_id))
        if threshold is None or row.current_stock >= threshold:
            continue
        low.append((threshold - row.current_stock, row))
    low.sort(key=lambda pair: (-pair[0], str(pair[1].product_id)))
    total = len(low)
    offset = (page - 1) * page_size
    return total, [row for _, row in low[offset : offset + page_size]]


def derived_discrepancy(stock: Stock):
    """The gap the newest count closed, derived from events only (FR-019).

    ``None`` when the row has no count yet. The result is ``predicted - counted``,
    so a positive number is stock that went missing and a negative one is stock
    that was never recorded. The previous baseline is the older of the two newest
    COUNT events, and everything between them is the number the movements
    predicted. The window closes at the newest count, so a movement accepted
    after it cannot change this gap; that movement belongs to the next window
    (FR-019, US4/AC4).

    Equal instants are resolved by recording order, which the ObjectId carries.
    A movement recorded after the previous count at the same instant belongs to
    the new window; a movement recorded after the newest count at the same
    instant belongs to the next one. Both ends use one rule.
    """
    counts = list(
        StockEvent.objects.filter(stock_id=stock.pk, kind=EventKind.COUNT).order_by(
            "-at", "-id"
        )[:2]
    )
    if not counts:
        return None
    newest = counts[0]
    movements = StockEvent.objects.filter(
        stock_id=stock.pk, kind=EventKind.MOVEMENT
    ).filter(Q(at__lt=newest.at) | Q(at=newest.at, id__lt=newest.pk))
    if len(counts) == 1:
        expected = 0
    else:
        previous = counts[1]
        expected = previous.counted
        movements = movements.filter(
            Q(at__gt=previous.at) | Q(at=previous.at, id__gt=previous.pk)
        )

    for movement_type, quantity in movements.values_list("type", "quantity"):
        if movement_type in SUBTRACTING:
            expected -= quantity
        else:
            expected += quantity
    return expected - newest.counted


def pool_is_visible(actor, pool_type) -> bool:
    """Whether the online pool is reachable, used by the list filter."""
    return pool_type != Pool.ONLINE or reaches_every_store(actor)
