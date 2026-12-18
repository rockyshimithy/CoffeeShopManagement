"""US2: the checkout, its refusals, and the all or nothing promise.

SC-002 is the heart of this file: every refused checkout leaves the order count,
every online number, and every sale event exactly as they were. SC-003 is the
success side: one order per press, one sale record per line.
"""

import json
from decimal import Decimal

import pytest
from django.db import DatabaseError

from apps.commerce.models import Order
from apps.commerce.services import (
    BAD_QUANTITY,
    CHECKOUT_CONFLICT,
    DUPLICATE_ITEM,
    NOT_ON_SALE,
)
from apps.inventory.models import Movement, Pool, Stock, StockEvent

pytestmark = pytest.mark.django_db

ORDERS = "/api/public/orders/"


def _line(product, quantity):
    return {"product_id": str(product.pk), "quantity": quantity}


def _online(product):
    return Stock.objects.get(product_id=product.pk, pool_type=Pool.ONLINE).current_stock


def test_a_checkout_places_one_order_and_moves_the_online_stock(
    api_client, make_shop_product, make_online_stock
):
    first = make_shop_product(name="Ethiopia Guji", price=Decimal("12.50"), unit="bag")
    second = make_shop_product(name="House Blend", price=Decimal("12.50"), unit="bag")
    make_online_stock(first, 5)
    make_online_stock(second, 3)

    response = api_client.post(
        ORDERS, {"items": [_line(first, 2), _line(second, 1)]}, format="json"
    )

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"reference", "total", "placed_at"}
    assert len(body["reference"]) == 12
    assert body["total"] == "37.50"
    assert body["placed_at"].endswith("Z")

    order = Order.objects.get()
    assert order.reference == body["reference"]
    assert order.status == "PLACED"
    assert order.total == Decimal("37.50")
    assert [
        (item.name, item.unit, item.quantity, item.unit_price) for item in order.items
    ] == [
        ("Ethiopia Guji", "bag", 2, Decimal("12.50")),
        ("House Blend", "bag", 1, Decimal("12.50")),
    ]
    assert _online(first) == Decimal(3)
    assert _online(second) == Decimal(2)

    events = list(StockEvent.objects.filter(type=Movement.SOLD))
    assert len(events) == 2
    assert {event.note for event in events} == {f"Order {order.reference}"}
    assert {event.by_name for event in events} == {"Online shop"}
    assert {event.pool_type for event in events} == {Pool.ONLINE}


def test_an_empty_cart_is_refused(api_client, make_shop_product, make_online_stock):
    product = make_shop_product()
    make_online_stock(product, 5)

    response = api_client.post(ORDERS, {"items": []}, format="json")

    assert response.status_code == 400
    assert Order.objects.count() == 0
    assert _online(product) == Decimal(5)


def test_more_than_twenty_lines_is_refused(
    api_client, make_shop_product, make_online_stock
):
    products = [make_shop_product() for _ in range(21)]
    for product in products:
        make_online_stock(product, 5)

    response = api_client.post(
        ORDERS, {"items": [_line(product, 1) for product in products]}, format="json"
    )

    assert response.status_code == 400
    assert Order.objects.count() == 0


def test_a_duplicate_item_is_refused(api_client, make_shop_product, make_online_stock):
    product = make_shop_product()
    make_online_stock(product, 5)

    response = api_client.post(
        ORDERS, {"items": [_line(product, 1), _line(product, 2)]}, format="json"
    )

    assert response.status_code == 400
    assert response.json() == {"items": [f"Line 2: {DUPLICATE_ITEM}"]}
    assert _online(product) == Decimal(5)


@pytest.mark.parametrize("quantity", [0, 100])
def test_a_quantity_outside_the_whole_number_range_is_refused(
    api_client, make_shop_product, make_online_stock, quantity
):
    product = make_shop_product()
    make_online_stock(product, 5)

    response = api_client.post(
        ORDERS, {"items": [_line(product, quantity)]}, format="json"
    )

    assert response.status_code == 400
    assert response.json() == {"items": [f"Line 1: {BAD_QUANTITY}"]}
    assert Order.objects.count() == 0


def test_a_fractional_quantity_is_refused(
    api_client, make_shop_product, make_online_stock
):
    product = make_shop_product()
    make_online_stock(product, 5)

    response = api_client.post(ORDERS, {"items": [_line(product, 2.5)]}, format="json")

    assert response.status_code == 400
    assert "quantity" in response.json()["items"]["0"]
    assert Order.objects.count() == 0


def test_a_malformed_id_is_refused(api_client):
    response = api_client.post(
        ORDERS, {"items": [{"product_id": "nope", "quantity": 1}]}, format="json"
    )

    assert response.status_code == 400
    assert Order.objects.count() == 0


def test_an_unknown_item_is_refused(api_client, make_shop_product, make_online_stock):
    product = make_shop_product()
    make_online_stock(product, 5)
    unknown = make_shop_product()
    unknown_id = str(unknown.pk)
    unknown.delete()

    response = api_client.post(
        ORDERS, {"items": [{"product_id": unknown_id, "quantity": 1}]}, format="json"
    )

    assert response.status_code == 400
    assert _online(product) == Decimal(5)


def test_an_unsellable_item_is_refused(
    api_client, make_shop_product, make_online_stock
):
    product = make_shop_product(sellable=False)
    make_online_stock(product, 5)

    response = api_client.post(ORDERS, {"items": [_line(product, 1)]}, format="json")

    assert response.status_code == 400
    assert response.json() == {"items": [f"Line 1: {NOT_ON_SALE}"]}
    assert _online(product) == Decimal(5)


def test_an_unpriced_item_is_refused(api_client, make_shop_product, make_online_stock):
    product = make_shop_product(price=None)
    make_online_stock(product, 5)

    response = api_client.post(ORDERS, {"items": [_line(product, 1)]}, format="json")

    assert response.status_code == 400
    assert response.json() == {"items": [f"Line 1: {NOT_ON_SALE}"]}
    assert _online(product) == Decimal(5)


def test_one_line_over_stock_leaves_nothing_behind(
    api_client, make_shop_product, make_online_stock
):
    plenty = make_shop_product(name="plenty")
    scarce = make_shop_product(name="scarce")
    make_online_stock(plenty, 5)
    make_online_stock(scarce, 1)

    response = api_client.post(
        ORDERS, {"items": [_line(plenty, 2), _line(scarce, 3)]}, format="json"
    )

    assert response.status_code == 409
    assert response["Retry-After"] == "1"
    assert response.json() == {"detail": "scarce: only 1 left."}
    assert Order.objects.count() == 0
    assert _online(plenty) == Decimal(5)
    assert _online(scarce) == Decimal(1)
    assert StockEvent.objects.count() == 0


def test_two_identical_checkouts_with_stock_place_two_orders(
    api_client, make_shop_product, make_online_stock
):
    product = make_shop_product()
    make_online_stock(product, 4)

    first = api_client.post(ORDERS, {"items": [_line(product, 2)]}, format="json")
    second = api_client.post(ORDERS, {"items": [_line(product, 2)]}, format="json")

    assert (first.status_code, second.status_code) == (201, 201)
    assert Order.objects.count() == 2
    assert first.json()["reference"] != second.json()["reference"]
    assert _online(product) == Decimal(0)


def _always_conflict(operation):
    """Stand in for the retry wrapper once every attempt has been lost."""
    raise DatabaseError("WriteConflict")


def test_an_exhausted_write_conflict_answers_409_as_a_race(
    api_client, make_shop_product, make_online_stock, monkeypatch
):
    product = make_shop_product(name="Ethiopia Guji")
    make_online_stock(product, 5)
    monkeypatch.setattr("apps.commerce.services.retry_on_conflict", _always_conflict)

    response = api_client.post(ORDERS, {"items": [_line(product, 1)]}, format="json")

    assert response.status_code == 409
    assert response["Retry-After"] == "1"
    assert response.json() == {"detail": CHECKOUT_CONFLICT}
    assert Order.objects.count() == 0
    assert _online(product) == Decimal(5)
    assert StockEvent.objects.count() == 0


def test_the_checkout_page_names_a_shortage(
    client, make_shop_product, make_online_stock
):
    scarce = make_shop_product(name="scarce")
    make_online_stock(scarce, 1)

    response = client.post("/checkout/", {"items": json.dumps([_line(scarce, 3)])})

    assert response.status_code == 409
    assert response["Retry-After"] == "1"
    assert "scarce: only 1 left." in response.content.decode()
    assert Order.objects.count() == 0


def test_the_checkout_page_answers_an_exhausted_conflict(
    client, make_shop_product, make_online_stock, monkeypatch
):
    product = make_shop_product()
    make_online_stock(product, 5)
    monkeypatch.setattr("apps.commerce.services.retry_on_conflict", _always_conflict)

    response = client.post("/checkout/", {"items": json.dumps([_line(product, 1)])})

    assert response.status_code == 409
    assert response["Retry-After"] == "1"
    assert CHECKOUT_CONFLICT in response.content.decode()
    assert Order.objects.count() == 0
