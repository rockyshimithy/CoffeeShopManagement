"""US3: the site shell, the landing page, and the locations page.

The shell is the one thing every page shares, so it is asserted on every page
rather than on one. The locations page exposes three store fields and nothing
else: no stock number, no staff field (FR-042 to FR-044).
"""

from decimal import Decimal

import pytest

from apps.identity.models import User

pytestmark = pytest.mark.django_db

STORES = "/api/public/stores/"

PAGES = ("/", "/shop/", "/cart/", "/checkout/", "/locations/")


def test_the_landing_page_is_public(client):
    response = client.get("/")

    assert response.status_code == 200
    assert 'href="/shop/"' in response.content.decode()


def test_every_shop_page_carries_the_navigation_and_the_footer(
    client, make_shop_product
):
    product = make_shop_product()

    for path in (*PAGES, f"/shop/{product.pk}/"):
        response = client.get(path)

        assert response.status_code == 200, path
        body = response.content.decode()
        assert '<a href="/shop/">Shop</a>' in body, path
        assert '<a href="/locations/">Locations</a>' in body, path
        assert "<footer" in body, path
        assert "shop/cart.js" in body, path


def test_the_locations_page_lists_every_store_alphabetically(client, make_store):
    make_store(name="Zebra", address="1 Last Street", postal_code="ZZ1")
    make_store(name="Alpha", address="2 First Street", postal_code="AA1")

    body = client.get("/locations/").content.decode()

    assert body.index("Alpha") < body.index("Zebra")
    assert "2 First Street" in body
    assert "AA1" in body


def test_the_locations_page_shows_no_stock_and_no_staff(
    client, make_store, make_product, make_stock, make_user
):
    store = make_store(name="Camden", address="12 Parkway", postal_code="NW1")
    user = make_user(role=User.Role.MANAGER, stores=[store])
    make_stock(product=make_product(), store=store, current_stock=Decimal(4242))

    body = client.get("/locations/").content.decode()

    assert "4242" not in body
    assert user.email not in body
    assert "current_stock" not in body


def test_the_item_page_falls_back_to_the_placeholder(client, make_shop_product):
    product = make_shop_product(name="Ethiopia Guji", image="")

    body = client.get(f"/shop/{product.pk}/").content.decode()

    assert "shop/img/placeholder.png" in body
    assert 'alt="Ethiopia Guji"' in body


def test_an_unknown_reference_is_404(client):
    assert client.get("/order/V1StGXR8Z5jd/").status_code == 404


def test_the_public_store_route_is_paged_and_alphabetical(client, make_store):
    make_store(name="Zebra")
    make_store(name="Alpha")

    response = client.get(STORES)

    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2
    assert [row["name"] for row in body["results"]] == ["Alpha", "Zebra"]
    assert set(body["results"][0]) == {"id", "name", "address", "postal_code"}


def test_the_locations_page_serves_one_page_of_stores(client, make_store):
    """Query Rules: the page read is bounded, at 20 rows per page."""
    for number in range(21):
        make_store(name=f"Store {number:02d}")

    first = client.get("/locations/").content.decode()
    second = client.get("/locations/?page=2").content.decode()

    assert "Store 00" in first
    assert "Store 20" not in first
    assert "Page 1 of 2" in first
    assert "Store 20" in second
