"""SC-003: two visitors press checkout for the last unit at the same instant.

The conditional update is the only protection, so exactly one checkout wins and
exactly one unit leaves the pool. The loser answers 409 and leaves no trace.
"""

import threading
from decimal import Decimal

import pytest
from django.db import connection
from rest_framework.test import APIClient

from apps.commerce.models import Order
from apps.inventory.models import Movement, Pool, Stock, StockEvent

pytestmark = pytest.mark.django_db(transaction=True)

ORDERS = "/api/public/orders/"


def test_two_checkouts_for_the_last_unit(make_shop_product, make_online_stock):
    product = make_shop_product()
    make_online_stock(product, 1)
    barrier = threading.Barrier(2)
    outcomes = []
    guard = threading.Lock()

    def worker():
        client = APIClient()
        barrier.wait()
        try:
            response = client.post(
                ORDERS,
                {"items": [{"product_id": str(product.pk), "quantity": 1}]},
                format="json",
            )
            outcome = response.status_code
        except Exception as exc:  # noqa: BLE001 - recorded, then asserted to be none
            outcome = type(exc).__name__
        finally:
            connection.close()
        with guard:
            outcomes.append(outcome)

    threads = [threading.Thread(target=worker) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert sorted(outcomes) == [201, 409]
    stock = Stock.objects.get(product_id=product.pk, pool_type=Pool.ONLINE)
    assert stock.current_stock == Decimal(0)
    assert Order.objects.count() == 1
    assert StockEvent.objects.filter(type=Movement.SOLD).count() == 1
