"""US1: the anonymous catalogue, its search, and its two refusals.

Every rule here comes from decision 36. An item reaches the shop only when it is
sellable and priced, a hidden item answers 404 at its own address, and no public
answer carries a staff field.
"""

from decimal import Decimal

import pytest

from apps.catalog.models import Product

pytestmark = pytest.mark.django_db

PRODUCTS = "/api/public/products/"


def test_the_list_serves_only_sellable_priced_items_anonymously(
    api_client, make_product
):
    make_product(name="alpha", price=Decimal("2.50"), sellable=True)
    make_product(name="beta", price=Decimal("3.00"), sellable=True)
    make_product(name="gamma", sellable=True)
    make_product(name="delta", price=Decimal("4.00"))

    response = api_client.get(PRODUCTS)

    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2
    assert [row["name"] for row in body["results"]] == ["alpha", "beta"]
    assert body["results"][0]["price"] == "2.50"
    assert body["results"][0]["unit"] == "pcs"


def test_search_matches_name_and_description_case_insensitively(
    api_client, make_shop_product
):
    make_shop_product(name="Ethiopia Guji", description="Washed, floral, 250 g.")
    make_shop_product(name="House Blend", description="Chocolate and nuts.")
    make_shop_product(name="Kenya Nyeri", description="Blackcurrant.")

    by_name = api_client.get(PRODUCTS, {"q": "GUJI"}).json()
    by_description = api_client.get(PRODUCTS, {"q": "floral"}).json()
    by_partial = api_client.get(PRODUCTS, {"q": "er"})

    assert [row["name"] for row in by_name["results"]] == ["Ethiopia Guji"]
    assert [row["name"] for row in by_description["results"]] == ["Ethiopia Guji"]
    assert by_partial.status_code == 200
    names = [row["name"] for row in by_partial.json()["results"]]
    assert names == ["Kenya Nyeri"]


def test_an_empty_search_is_an_empty_page(api_client, make_shop_product):
    make_shop_product(name="Ethiopia Guji")

    response = api_client.get(PRODUCTS, {"q": "zzzz"})

    assert response.status_code == 200
    assert response.json()["results"] == []
    assert response.json()["count"] == 0


def test_a_search_longer_than_the_cap_is_refused(api_client, make_shop_product):
    make_shop_product()

    response = api_client.get(PRODUCTS, {"q": "x" * 101})

    assert response.status_code == 400
    assert "q" in response.json()


def test_the_page_size_stops_at_one_hundred(api_client):
    Product.objects.bulk_create(
        [
            Product(name=f"item {index:03d}", price=Decimal("1.00"), sellable=True)
            for index in range(101)
        ]
    )

    default = api_client.get(PRODUCTS).json()
    full = api_client.get(PRODUCTS, {"page_size": 100}).json()
    over = api_client.get(PRODUCTS, {"page_size": 101}).json()

    assert len(default["results"]) == 20
    assert len(full["results"]) == 100
    assert full["next"] is not None
    assert len(over["results"]) == 100


def test_equal_names_keep_one_stable_order(api_client, make_shop_product):
    first = make_shop_product(name="Same name")
    second = make_shop_product(name="Same name")

    first_read = api_client.get(PRODUCTS, {"page_size": 1, "page": 1}).json()
    second_read = api_client.get(PRODUCTS, {"page_size": 1, "page": 2}).json()

    expected = sorted([str(first.pk), str(second.pk)])
    assert [first_read["results"][0]["id"], second_read["results"][0]["id"]] == expected
    assert api_client.get(PRODUCTS).json()["results"] == [
        first_read["results"][0],
        second_read["results"][0],
    ]


def test_hidden_items_are_absent_and_answer_404_by_id(
    api_client, make_product, make_shop_product
):
    hidden_by_flag = make_product(name="not sellable", price=Decimal("2.00"))
    hidden_by_price = make_product(name="no price", sellable=True)
    visible = make_shop_product(name="visible")

    list_body = api_client.get(PRODUCTS).json()
    assert [row["id"] for row in list_body["results"]] == [str(visible.pk)]
    assert api_client.get(f"{PRODUCTS}{hidden_by_flag.pk}/").status_code == 404
    assert api_client.get(f"{PRODUCTS}{hidden_by_price.pk}/").status_code == 404


def test_an_unknown_or_malformed_id_answers_404(api_client):
    assert api_client.get(f"{PRODUCTS}65f1c0a2b3d4e5f6a7b8c9d2/").status_code == 404
    assert api_client.get(f"{PRODUCTS}not-an-id/").status_code == 404


def test_a_sold_out_item_is_still_served(api_client, make_shop_product):
    product = make_shop_product()

    body = api_client.get(f"{PRODUCTS}{product.pk}/").json()

    assert body["available"] == 0
    assert body["max_quantity"] == 0
    assert body["in_stock"] is False


def test_an_item_with_no_online_row_reads_as_zero(api_client, make_shop_product):
    product = make_shop_product()

    body = api_client.get(f"{PRODUCTS}{product.pk}/").json()

    assert body["available"] == 0


def test_availability_and_the_quantity_cap_come_from_the_online_pool(
    api_client, make_shop_product, make_online_stock
):
    stocked = make_shop_product(name="stocked")
    plenty = make_shop_product(name="plenty")
    make_online_stock(stocked, 5)
    make_online_stock(plenty, 150)

    stocked_body = api_client.get(f"{PRODUCTS}{stocked.pk}/").json()
    plenty_body = api_client.get(f"{PRODUCTS}{plenty.pk}/").json()

    assert stocked_body["available"] == 5
    assert stocked_body["max_quantity"] == 5
    assert stocked_body["in_stock"] is True
    assert plenty_body["available"] == 150
    assert plenty_body["max_quantity"] == 99


def test_no_public_answer_carries_a_staff_field(
    api_client, make_shop_product, make_online_stock
):
    product = make_shop_product(threshold=Decimal(5))
    make_online_stock(product, 5)

    for body in (
        api_client.get(PRODUCTS).content,
        api_client.get(f"{PRODUCTS}{product.pk}/").content,
    ):
        text = body.decode()
        assert "low_stock_threshold" not in text
        assert "threshold" not in text


def test_the_item_payload_has_exactly_the_public_shape(
    api_client, make_shop_product, make_online_stock
):
    product = make_shop_product(name="Ethiopia Guji", description="Washed, floral.")
    make_online_stock(product, 7)

    body = api_client.get(f"{PRODUCTS}{product.pk}/").json()

    assert set(body) == {
        "id",
        "name",
        "description",
        "price",
        "unit",
        "image",
        "available",
        "max_quantity",
        "in_stock",
    }
    assert body["id"] == str(product.pk)
    assert body["image"] == "shop/img/placeholder.png"
    assert body["description"] == "Washed, floral."
