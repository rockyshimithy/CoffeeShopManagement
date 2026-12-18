"""Placing and reading orders.

The checkout is the only write in the project that spans two collections: the
online stock and the order must agree, so one transaction covers both and
``commerce`` owns it (R3). The dependency arrow is one way, ``shop`` calls here.
"""

import secrets
from decimal import Decimal

from bson import ObjectId
from django.db import DatabaseError, IntegrityError
from django.http import Http404
from django.utils import timezone
from django_mongodb_backend.transaction import atomic
from rest_framework import serializers
from rest_framework.exceptions import APIException

from apps.catalog.services import products_for_sale
from apps.inventory.services import (
    Overdraw,
    StockShortage,
    apply_online_sale,
    online_quantities,
)
from core.transactions import retry_on_conflict

from .models import Order, OrderItem

SHOP_EVENT_ACTOR_ID = ObjectId("000000000000000000000000")
SHOP_EVENT_ACTOR_NAME = "Online shop"

CART_LIMIT = 20
QUANTITY_MIN = 1
QUANTITY_MAX = 99

EMPTY_CART = "Send at least one item."
TOO_MANY_LINES = f"Send at most {CART_LIMIT} items."
DUPLICATE_ITEM = "this item appears more than once."
BAD_QUANTITY = f"send a whole number from {QUANTITY_MIN} to {QUANTITY_MAX}."
NOT_ON_SALE = "this item is no longer on sale."
CHECKOUT_CONFLICT = (
    "The shop could not place the order while stock was changing. Try again."
)


class ReferenceTaken(Exception):
    """The generated reference was already stored. One fresh value is tried."""


class CheckoutConflict(APIException):
    """Three lost write conflicts in a row. Nothing was placed, so a retry is safe.

    The service stops after three rounds. ``wait`` becomes ``Retry-After: 1`` on
    the answer, which hands the next round to the client instead of spending a
    connection here (contracts/api.md).
    """

    status_code = 409
    wait = 1  # DRF's exception handler renders this as Retry-After
    default_detail = CHECKOUT_CONFLICT
    default_code = "checkout_conflict"


def new_reference() -> str:
    """A 12 character reference. Random, so it cannot be guessed or walked."""
    return secrets.token_urlsafe(9)


def create_order(lines) -> Order:
    """Place one order, or leave nothing behind at all.

    The cart rules are checked first. Then one transaction re-prices every line
    from the catalogue, moves the online stock, and stores the order with its
    snapshotted lines, so a line without enough stock aborts all of it (R3).
    """
    lines = _clean_lines(lines)
    reference = new_reference()
    try:
        return _place(lines, reference)
    except ReferenceTaken:
        return _place(lines, new_reference())


def _place(lines, reference) -> Order:
    """One attempt: price, sell, and store, inside one caller owned transaction."""
    product_ids = [line["product_id"] for line in lines]

    def operation():
        names = {}
        try:
            with atomic():
                placed_at = timezone.now()
                items = _snapshot(lines, products_for_sale(product_ids))
                names = {str(item.product_id): item.name for item in items}
                total = sum(
                    (item.unit_price * item.quantity for item in items), Decimal(0)
                )
                apply_online_sale(
                    [(item.product_id, item.quantity) for item in items],
                    at=placed_at,
                    actor_id=SHOP_EVENT_ACTOR_ID,
                    actor_name=SHOP_EVENT_ACTOR_NAME,
                    note=f"Order {reference}",
                )
                try:
                    return Order.objects.create(
                        reference=reference,
                        placed_at=placed_at,
                        total=total,
                        items=items,
                    )
                except IntegrityError as exc:
                    raise ReferenceTaken from exc
        except Overdraw as exc:
            # The transaction has rolled back, so this read is the pre sale number.
            key = str(exc.product_id)
            available = online_quantities([exc.product_id]).get(key, 0)
            name = names.get(key, "This item")
            raise StockShortage(f"{name}: only {available} left.") from exc

    try:
        return retry_on_conflict(operation)
    except DatabaseError as exc:
        raise CheckoutConflict() from exc


def _clean_lines(lines) -> list:
    """The cart rules from the data model, refusals included."""
    if not lines:
        raise serializers.ValidationError({"items": [EMPTY_CART]})
    if len(lines) > CART_LIMIT:
        raise serializers.ValidationError({"items": [TOO_MANY_LINES]})
    seen = set()
    clean = []
    for position, line in enumerate(lines, start=1):
        product_id = line["product_id"]
        if product_id in seen:
            raise serializers.ValidationError(
                {"items": [f"Line {position}: {DUPLICATE_ITEM}"]}
            )
        seen.add(product_id)
        quantity = line["quantity"]
        whole = isinstance(quantity, int) and not isinstance(quantity, bool)
        if not whole or not QUANTITY_MIN <= quantity <= QUANTITY_MAX:
            raise serializers.ValidationError(
                {"items": [f"Line {position}: {BAD_QUANTITY}"]}
            )
        clean.append({"product_id": product_id, "quantity": quantity})
    return clean


def _snapshot(lines, products) -> list:
    """The stored line per cart line, priced from the catalogue, not the cart."""
    items = []
    for position, line in enumerate(lines, start=1):
        product = products.get(str(line["product_id"]))
        if product is None:
            raise serializers.ValidationError(
                {"items": [f"Line {position}: {NOT_ON_SALE}"]}
            )
        items.append(
            OrderItem(
                product_id=line["product_id"],
                name=product.name,
                unit=product.unit,
                quantity=line["quantity"],
                unit_price=product.price,
            )
        )
    return items


def list_orders():
    """Every order, newest first, with a stable tiebreak for equal instants."""
    return Order.objects.order_by("-placed_at", "-id")


def order_by_reference(reference):
    """One order for the confirmation page, or 404 for an unknown reference."""
    order = Order.objects.filter(reference=reference).first()
    if order is None:
        raise Http404("No order exists with this reference.")
    return order
