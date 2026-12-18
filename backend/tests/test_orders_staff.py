"""US4: the staff order list. Read only, newest first, every store or nothing.

An online order belongs to no store, so the gate is ``reaches_every_store``, the
same rule the online pool already uses. The line is the sale's own copy, so a
later rename or reprice cannot rewrite it.
"""

from datetime import UTC, datetime
from decimal import Decimal

import pytest
from bson import ObjectId

from apps.catalog.models import Product
from apps.commerce.models import Order, OrderItem
from apps.identity.models import User

pytestmark = pytest.mark.django_db

ORDERS = "/api/orders/"
PUBLIC_ORDERS = "/api/public/orders/"

OLDER = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)
NEWER = datetime(2026, 12, 1, 10, 0, tzinfo=UTC)


def _order(reference, placed_at, product=None, quantity=1):
    price = Decimal("12.50")
    return Order.objects.create(
        reference=reference,
        placed_at=placed_at,
        total=price * quantity,
        items=[
            OrderItem(
                product_id=product.pk if product else ObjectId(),
                name="Ethiopia Guji",
                unit="bag",
                quantity=quantity,
                unit_price=price,
            )
        ],
    )


@pytest.fixture
def admin(as_user, make_user):
    return as_user(make_user(role=User.Role.ADMIN))


def test_an_admin_reads_both_orders_newest_first(admin):
    _order("OLDER0000001", OLDER)
    _order("NEWER0000001", NEWER)

    response = admin.get(ORDERS)

    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2
    assert [row["reference"] for row in body["results"]] == [
        "NEWER0000001",
        "OLDER0000001",
    ]
    order = body["results"][0]
    assert set(order) == {"reference", "status", "placed_at", "total", "items"}
    assert order["status"] == "PLACED"
    assert order["total"] == "12.50"
    assert order["placed_at"].endswith("Z")
    assert set(order["items"][0]) == {
        "product_id",
        "name",
        "unit",
        "quantity",
        "unit_price",
    }
    assert order["items"][0]["name"] == "Ethiopia Guji"


def test_a_barista_is_forbidden(as_user, make_user, make_store):
    store = make_store()
    make_store(name="Not mine")
    client = as_user(make_user(role=User.Role.BARISTA, stores=[store]))

    assert client.get(ORDERS).status_code == 403


def test_an_anonymous_caller_is_refused(api_client):
    assert api_client.get(ORDERS).status_code == 401


def test_a_regional_manager_who_reaches_every_store_may_read(
    as_user, make_user, make_store
):
    stores = [make_store(name="One"), make_store(name="Two")]
    client = as_user(make_user(role=User.Role.REGIONAL_MANAGER, stores=stores))

    assert client.get(ORDERS).status_code == 200


def test_a_regional_manager_missing_a_store_is_forbidden(
    as_user, make_user, make_store
):
    store = make_store()
    make_store(name="Not mine")
    client = as_user(make_user(role=User.Role.REGIONAL_MANAGER, stores=[store]))

    assert client.get(ORDERS).status_code == 403


def test_the_list_pages_twenty_at_a_time(admin):
    for index in range(21):
        _order(f"ORDER{index:07d}", OLDER)

    first = admin.get(ORDERS).json()
    second = admin.get(ORDERS, {"page": 2}).json()

    assert first["count"] == 21
    assert len(first["results"]) == 20
    assert first["next"] is not None
    assert len(second["results"]) == 1


def test_a_line_keeps_its_snapshot_after_the_item_is_renamed(
    admin, api_client, make_shop_product, make_online_stock
):
    product = make_shop_product(
        name="Ethiopia Guji", price=Decimal("12.50"), unit="bag"
    )
    make_online_stock(product, 5)
    placed = api_client.post(
        PUBLIC_ORDERS,
        {"items": [{"product_id": str(product.pk), "quantity": 1}]},
        format="json",
    )
    assert placed.status_code == 201

    Product.objects.filter(pk=product.pk).update(
        name="Renamed", unit="kg", price=Decimal("99.00")
    )

    line = admin.get(ORDERS).json()["results"][0]["items"][0]

    assert line["name"] == "Ethiopia Guji"
    assert line["unit"] == "bag"
    assert line["unit_price"] == "12.50"


def test_no_shop_page_links_to_the_staff_route(admin, make_shop_product):
    product = make_shop_product()

    for path in ("/", "/shop/", f"/shop/{product.pk}/", "/cart/", "/locations/"):
        body = admin.get(path).content.decode()

        assert "/api/orders/" not in body, path
