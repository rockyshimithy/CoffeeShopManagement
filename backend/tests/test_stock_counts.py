"""US4: a count sets the number, resets the baseline, and the gap is derived."""

from decimal import Decimal

import pytest
from rest_framework import serializers

from apps.identity.models import User
from apps.inventory.models import EventKind, Stock, StockEvent
from apps.inventory.services import derived_discrepancy
from apps.inventory.validators import (
    BACKDATED_ERROR,
    COUNTED_ERROR,
    FUTURE_ERROR,
    validate_quantity,
)

pytestmark = pytest.mark.django_db

MOVEMENTS = "/api/stock/movements/"
COUNTS = "/api/stock/counts/"


def record(client, product, store, **overrides):
    payload = {
        "product": str(product.pk),
        "pool": "BRANCH",
        "store": str(store.pk),
    }
    payload.update(overrides)
    return client.post(COUNTS, payload, format="json")


def move(client, product, store, **overrides):
    payload = {
        "product": str(product.pk),
        "pool": "BRANCH",
        "store": str(store.pk),
        "type": "RECEIVED",
        "quantity": "1",
    }
    payload.update(overrides)
    return client.post(MOVEMENTS, payload, format="json")


@pytest.fixture
def shelf(as_user, make_store, make_product, make_user):
    store = make_store(name="Downtown")
    product = make_product(name="Milk", unit="L")
    manager = make_user(role=User.Role.MANAGER, stores=[store])
    return as_user(manager), store, product


def test_a_count_sets_the_number(shelf, make_stock):
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(8))

    response = record(client, product, store, counted="6")

    assert response.status_code == 201, response.content
    assert response.json()["stock"]["current_stock"] == "6"
    assert response.json()["stock"]["last_count"] == "6"
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(6)
    assert stock.last_count == Decimal(6)
    assert stock.last_count_at is not None


def test_a_count_above_the_number_raises_it(shelf, make_stock):
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(8))

    response = record(client, product, store, counted="11")

    assert response.status_code == 201, response.content
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(11)


def test_a_count_equal_to_the_number_is_stored(shelf, make_stock):
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(8))

    response = record(client, product, store, counted="8")

    assert response.status_code == 201, response.content
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(8)
    assert StockEvent.objects.filter(kind=EventKind.COUNT).count() == 1


def test_an_empty_shelf_is_a_real_observation(shelf, make_stock):
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(4))

    response = record(client, product, store, counted="0")

    assert response.status_code == 201, response.content
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(0)


def test_a_negative_count_is_refused(shelf, make_stock):
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(4))

    response = record(client, product, store, counted="-1")

    assert response.status_code == 400
    assert response.json()["counted"] == [COUNTED_ERROR]
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(4)
    assert StockEvent.objects.count() == 0


def test_an_over_precise_count_is_refused(shelf, make_stock):
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(4))

    response = record(client, product, store, counted="2.7515")

    assert response.status_code == 400
    assert response.json()["counted"] == [COUNTED_ERROR]
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(4)
    assert StockEvent.objects.count() == 0


@pytest.mark.parametrize("counted", ["NaN", "Infinity", "-Infinity"])
def test_a_non_finite_count_is_refused(shelf, make_stock, counted):
    """The serializer refuses the literal; ``validate_quantity`` guards services."""
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(4))

    response = record(client, product, store, counted=counted)

    assert response.status_code == 400
    assert "counted" in response.json()
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(4)
    assert StockEvent.objects.count() == 0


@pytest.mark.parametrize("value", ["NaN", "Infinity", "-Infinity"])
def test_the_count_rule_refuses_a_non_finite_number(value):
    """The guard names ``counted``, because that is the field a client sent (FR-010)."""
    with pytest.raises(serializers.ValidationError) as raised:
        validate_quantity(Decimal(value), allow_zero=True, field="counted")

    assert raised.value.detail == {"counted": [COUNTED_ERROR]}


@pytest.mark.parametrize(("field", "value"), [("type", "RECEIVED"), ("quantity", "3")])
def test_a_count_carries_no_direction(shelf, make_stock, field, value):
    client, store, product = shelf
    make_stock(product=product, store=store, current_stock=Decimal(4))

    response = record(client, product, store, counted="4", **{field: value})

    assert response.status_code == 400
    assert field in response.json()


def test_a_delivery_applies_on_top_of_a_count(shelf, make_stock):
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(8))

    record(client, product, store, counted="6", at="2026-11-26T10:00:00Z")
    response = move(client, product, store, quantity="4", at="2026-11-26T11:00:00Z")

    assert response.status_code == 201, response.content
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(10)


def test_a_movement_before_the_newest_count_is_refused(shelf, make_stock):
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(8))
    record(client, product, store, counted="6", at="2026-11-26T10:00:00Z")

    response = move(client, product, store, quantity="1", at="2026-11-26T09:30:00Z")

    assert response.status_code == 400
    assert response.json()["at"] == [BACKDATED_ERROR]
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(6)


def test_a_future_count_instant_is_refused(shelf, make_stock):
    """FR-014: an observation cannot be dated after now, on either write shape."""
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(4))

    response = record(client, product, store, counted="9", at="2999-01-01T00:00:00Z")

    assert response.status_code == 400
    assert response.json()["at"] == [FUTURE_ERROR]
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(4)
    assert StockEvent.objects.count() == 0


def test_a_movement_after_the_newest_count_is_accepted(shelf, make_stock):
    client, store, product = shelf
    stock = make_stock(product=product, store=store, current_stock=Decimal(8))
    record(client, product, store, counted="6", at="2026-11-26T10:00:00Z")

    response = move(client, product, store, quantity="1", at="2026-11-26T10:00:01Z")

    assert response.status_code == 201, response.content
    stock.refresh_from_db()
    assert stock.current_stock == Decimal(7)


def test_the_discrepancy_is_derived_from_events(shelf):
    client, store, product = shelf
    move(client, product, store, quantity="12.5", at="2026-11-26T08:00:00Z")
    move(
        client,
        product,
        store,
        type="WASTE",
        quantity="2",
        note="expired",
        at="2026-11-26T09:00:00Z",
    )
    record(client, product, store, counted="9", at="2026-11-26T10:00:00Z")

    stock = Stock.objects.get()

    assert stock.current_stock == Decimal(9)
    assert derived_discrepancy(stock) == Decimal("1.500")


def test_the_first_count_uses_a_zero_baseline(shelf):
    client, store, product = shelf
    move(client, product, store, quantity="5", at="2026-11-26T08:00:00Z")
    record(client, product, store, counted="4", at="2026-11-26T10:00:00Z")

    stock = Stock.objects.get()

    assert derived_discrepancy(stock) == Decimal("1.000")


def test_no_count_means_no_discrepancy(shelf):
    client, store, product = shelf
    move(client, product, store, quantity="5", at="2026-11-26T08:00:00Z")

    assert derived_discrepancy(Stock.objects.get()) is None


def test_a_second_count_measures_only_its_own_window(shelf):
    client, store, product = shelf
    move(client, product, store, quantity="10", at="2026-11-26T08:00:00Z")
    record(client, product, store, counted="9", at="2026-11-26T10:00:00Z")
    move(client, product, store, quantity="5", at="2026-11-26T11:00:00Z")
    record(client, product, store, counted="13", at="2026-11-26T12:00:00Z")

    stock = Stock.objects.get()

    assert stock.current_stock == Decimal(13)
    assert derived_discrepancy(stock) == Decimal("1.000")


def test_a_movement_at_the_previous_count_instant_counts_in_the_new_window(shelf):
    """Same instant, later record: the movement belongs to the new window (FR-019)."""
    client, store, product = shelf
    record(client, product, store, counted="10", at="2026-11-26T10:00:00Z")
    move(client, product, store, quantity="2", at="2026-11-26T10:00:00Z")
    record(client, product, store, counted="11", at="2026-11-26T11:00:00Z")

    stock = Stock.objects.get()

    assert stock.current_stock == Decimal(11)
    assert derived_discrepancy(stock) == Decimal("1.000")


def test_the_newest_of_two_counts_at_one_instant_is_the_later_record(shelf):
    """Equal instants are resolved by recording order, so the newest count is clear."""
    client, store, product = shelf
    record(client, product, store, counted="10", at="2026-11-26T10:00:00Z")
    move(client, product, store, quantity="2", at="2026-11-26T10:00:00Z")
    record(client, product, store, counted="11", at="2026-11-26T10:00:00Z")

    stock = Stock.objects.get()

    assert stock.current_stock == Decimal(11)
    assert derived_discrepancy(stock) == Decimal("1.000")


def test_a_movement_after_the_newest_count_does_not_change_the_gap(shelf):
    """FR-019, US4/AC4: the gap closed at the count, so a later delivery is outside."""
    client, store, product = shelf
    move(client, product, store, quantity="6", at="2026-11-26T08:00:00Z")
    record(client, product, store, counted="5", at="2026-11-26T10:00:00Z")
    stock = Stock.objects.get()
    gap = derived_discrepancy(stock)
    assert gap == Decimal("1.000")

    response = move(client, product, store, quantity="7", at="2026-11-26T11:00:00Z")

    assert response.status_code == 201, response.content
    stock.refresh_from_db()
    assert stock.current_stock == Decimal("12.000")
    assert derived_discrepancy(stock) == gap


def test_a_movement_recorded_after_the_count_at_the_same_instant_is_outside_the_gap(
    shelf,
):
    """Equal instants use recording order, so a later-recorded movement is next."""
    client, store, product = shelf
    move(client, product, store, quantity="6", at="2026-11-26T08:00:00Z")
    record(client, product, store, counted="5", at="2026-11-26T10:00:00Z")
    stock = Stock.objects.get()
    gap = derived_discrepancy(stock)
    assert gap == Decimal("1.000")

    response = move(client, product, store, quantity="7", at="2026-11-26T10:00:00Z")

    assert response.status_code == 201, response.content
    stock.refresh_from_db()
    assert stock.current_stock == Decimal("12.000")
    assert derived_discrepancy(stock) == gap
