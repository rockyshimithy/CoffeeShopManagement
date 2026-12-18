"""The populate_shop command: two stores, six items, five online rows, and no rerun.

The command enters through the same services the staff API uses, so these tests
assert the data and the ledger it leaves behind, not the text it prints (R11).
"""

from decimal import Decimal
from io import StringIO

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from apps.catalog.models import Product
from apps.identity.models import User
from apps.inventory.models import Pool, Stock
from apps.stores.models import Store

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin(make_user):
    return make_user(role=User.Role.ADMIN, email="owner@example.com")


def _populate(admin):
    out = StringIO()
    call_command("populate_shop", email=admin.email, stdout=out)
    return out.getvalue()


def test_the_command_creates_the_catalogue_and_its_online_stock(admin):
    output = _populate(admin)

    assert Product.objects.count() == 6
    assert Product.objects.filter(sellable=True).count() == 6
    assert Product.objects.filter(price__isnull=True).count() == 0
    guji = Product.objects.get(name="Ethiopia Guji")
    assert guji.price == Decimal("12.50")
    assert guji.image == "shop/img/ethiopia-guji.png"
    online = Stock.objects.filter(pool_type=Pool.ONLINE, store=None)
    assert online.count() == 5
    assert online.get(product__name="Ethiopia Guji").current_stock == Decimal(12)
    assert online.get(product__name="Paper Filters").current_stock == Decimal(2)
    assert "5 online numbers recorded" in output


def test_the_command_creates_the_two_demo_stores(admin):
    _populate(admin)

    assert [store.name for store in Store.objects.order_by("name")] == [
        "Camden",
        "Shoreditch",
    ]
    assert Store.objects.get(name="Camden").postal_code == "NW1 7AB"


def test_the_sold_out_demo_item_has_no_row(admin):
    _populate(admin)

    decaf = Product.objects.get(name="Decaf Colombia")

    assert not Stock.objects.filter(product=decaf).exists()


def test_a_second_run_adds_nothing(admin):
    _populate(admin)

    output = _populate(admin)

    assert Product.objects.count() == 6
    assert Store.objects.count() == 2
    assert Stock.objects.filter(pool_type=Pool.ONLINE).count() == 5
    assert Stock.objects.get(product__name="Ethiopia Guji").current_stock == Decimal(12)
    assert "0 stores, 0 items created, 0 online numbers recorded" in output
    assert "already stocked" in output


def test_an_unknown_email_is_refused():
    with pytest.raises(CommandError):
        call_command("populate_shop", email="nobody@example.com", stdout=StringIO())

    assert Product.objects.count() == 0


def test_an_account_that_may_not_record_stock_is_refused(make_user):
    barista = make_user(role=User.Role.BARISTA)

    with pytest.raises(CommandError):
        call_command("populate_shop", email=barista.email, stdout=StringIO())

    assert Product.objects.count() == 0
    assert Store.objects.count() == 0
