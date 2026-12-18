"""US2: the cart answer, its limits, and the order it keeps.

One request resolves the whole cart (R7). An id that cannot be resolved is
omitted rather than failing the cart, and the answer is never cached.
"""

from decimal import Decimal

import pytest
from bson import ObjectId

pytestmark = pytest.mark.django_db

CART = "/api/public/cart/"

CART_LINE_FIELDS = {
    "id",
    "name",
    "price",
    "unit",
    "image",
    "available",
    "max_quantity",
    "in_stock",
}


def _ids(*products):
    return ",".join(str(product.pk) for product in products)


def test_twenty_ids_are_accepted_and_answered_in_the_given_order(
    api_client, make_shop_product, make_online_stock
):
    products = []
    for index in range(20):
        product = make_shop_product(name=f"item {index:02d}")
        make_online_stock(product, 5)
        products.append(product)

    response = api_client.get(CART, {"ids": _ids(*reversed(products))})

    assert response.status_code == 200
    ids = [row["id"] for row in response.json()["results"]]
    assert ids == [str(product.pk) for product in reversed(products)]


def test_twenty_one_ids_are_refused(api_client, make_shop_product):
    products = [make_shop_product() for _ in range(21)]

    response = api_client.get(CART, {"ids": _ids(*products)})

    assert response.status_code == 400
    assert "ids" in response.json()


def test_a_malformed_id_is_refused(api_client, make_shop_product):
    product = make_shop_product()

    response = api_client.get(CART, {"ids": f"{product.pk},not-an-id"})

    assert response.status_code == 400
    assert "ids" in response.json()


def test_missing_ids_is_refused(api_client):
    response = api_client.get(CART)

    assert response.status_code == 400
    assert "ids" in response.json()


def test_empty_ids_is_refused(api_client):
    response = api_client.get(CART, {"ids": ""})

    assert response.status_code == 400


def test_an_unknown_id_is_omitted_not_an_error(
    api_client, make_shop_product, make_online_stock
):
    first = make_shop_product(name="first")
    second = make_shop_product(name="second")
    make_online_stock(first, 5)
    make_online_stock(second, 5)

    response = api_client.get(CART, {"ids": f"{first.pk},{ObjectId()},{second.pk}"})

    assert response.status_code == 200
    assert [row["id"] for row in response.json()["results"]] == [
        str(first.pk),
        str(second.pk),
    ]


def test_the_cart_answer_is_never_stored(
    api_client, make_shop_product, make_online_stock
):
    product = make_shop_product()
    make_online_stock(product, 5)

    response = api_client.get(CART, {"ids": str(product.pk)})

    assert response["Cache-Control"] == "no-store"


def test_the_maximum_is_ninety_nine_or_the_online_number(
    api_client, make_shop_product, make_online_stock
):
    plenty = make_shop_product(name="plenty")
    few = make_shop_product(name="few")
    none = make_shop_product(name="none")
    make_online_stock(plenty, 150)
    make_online_stock(few, 4)

    body = api_client.get(CART, {"ids": _ids(plenty, few, none)}).json()

    rows = {row["id"]: row for row in body["results"]}
    assert rows[str(plenty.pk)]["available"] == 150
    assert rows[str(plenty.pk)]["max_quantity"] == 99
    assert rows[str(few.pk)]["available"] == 4
    assert rows[str(few.pk)]["max_quantity"] == 4
    assert rows[str(none.pk)]["in_stock"] is False


def test_a_cart_line_carries_no_description_and_no_staff_field(
    api_client, make_shop_product, make_online_stock
):
    product = make_shop_product(
        name="Ethiopia Guji", description="Washed, floral.", price=Decimal("12.50")
    )
    make_online_stock(product, 5)

    body = api_client.get(CART, {"ids": str(product.pk)}).json()

    row = body["results"][0]
    assert set(row) == CART_LINE_FIELDS
    assert row["price"] == "12.50"
    assert "threshold" not in str(body)


def test_a_hidden_item_is_omitted_from_the_cart(api_client, make_shop_product):
    product = make_shop_product(sellable=False)
    make_shop_product(name="priced")

    body = api_client.get(CART, {"ids": str(product.pk)}).json()

    assert body["results"] == []
