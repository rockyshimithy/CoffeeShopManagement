"""Shop reads, written on top of the context services.

``shop`` calls ``catalog.services``, ``inventory.services``,
``stores.services``, and ``commerce.services``. It never imports another
context's models, so the dependency arrow points one way (decision 31).
"""

from bson import ObjectId
from bson.errors import InvalidId
from django.http import Http404

from apps.catalog.services import products_for_sale, public_reads
from apps.inventory.services import online_quantities

SEARCH_LIMIT = 100


def public_products(q=None):
    """The catalogue the shop lists, in the catalogue's own order."""
    return public_reads(q)


def public_product(raw_id):
    """One sellable, priced item, or 404.

    A hidden item answers 404 at its own address rather than an empty payload,
    because hiding it in search while serving it by id is not hiding it.
    """
    try:
        product_id = ObjectId(raw_id)
    except (InvalidId, TypeError):
        raise Http404 from None
    product = public_reads().filter(pk=product_id).first()
    if product is None:
        raise Http404("No item exists at this address.")
    return product


def resolve_cart(product_ids):
    """The sellable, priced items among these ids, in the order they were given.

    One catalogue read and one stock read for the whole cart, and an id that
    resolves to nothing is simply missing from the answer (R7).
    """
    products = products_for_sale(product_ids)
    return [
        products[str(product_id)]
        for product_id in product_ids
        if str(product_id) in products
    ]


def attach_availability(items) -> dict:
    """The serializer context for one batch, where absence reads as zero.

    One query for the whole page, which is the manual batch rule that replaces
    ``prefetch_related()`` on this backend (R6).
    """
    items = list(items)
    quantities = online_quantities([item.pk for item in items])
    return {
        "available": {
            str(item.pk): int(quantities.get(str(item.pk), 0)) for item in items
        }
    }
