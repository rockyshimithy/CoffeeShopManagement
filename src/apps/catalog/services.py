"""Public reads for other contexts.

``inventory`` needs product names, units, and thresholds, and the domain
boundary rule forbids importing ``catalog.models`` from another context. These
three functions are the whole surface it may use.
"""

from bson import ObjectId
from django.db.models import Q

from .models import Product
from .serializers import ProductSerializer


def product_named(name: str) -> Product | None:
    """The catalogue item with this exact name, for the demo data command's rerun."""
    return Product.objects.filter(name=name).first()


def product_exists(product_id: ObjectId) -> bool:
    """Does this product exist? Used to refuse a stock write for a bad id."""
    return Product.objects.filter(pk=product_id).exists()


def product_labels(product_ids) -> dict:
    """``{product_id_hex: (name, unit)}`` for one page of stock rows.

    One query for the whole batch, which is the manual-batch rule that replaces
    ``prefetch_related()`` on this backend.
    """
    ids = [product_id for product_id in product_ids if product_id is not None]
    if not ids:
        return {}
    rows = Product.objects.filter(pk__in=ids).values_list("pk", "name", "unit")
    return {str(pk): (name, unit) for pk, name, unit in rows}


def product_thresholds(product_ids) -> dict:
    """``{product_id_hex: threshold}``, including products with no threshold.

    A product with ``None`` here is one that is never reported as low.
    """
    ids = [product_id for product_id in product_ids if product_id is not None]
    if not ids:
        return {}
    rows = Product.objects.filter(pk__in=ids).values_list("pk", "low_stock_threshold")
    return {str(pk): threshold for pk, threshold in rows}


def public_reads(q=None):
    """The shop catalogue: sellable, priced, alphabetical, optionally searched.

    ``q`` matches the name or the description by substring, case insensitive,
    which is the staff filter's rule rather than a second search rule. The
    ``id`` tiebreak keeps equal names in one stable order across pages.
    """
    queryset = Product.objects.filter(sellable=True, price__isnull=False)
    if q:
        queryset = queryset.filter(Q(name__icontains=q) | Q(description__icontains=q))
    return queryset.order_by("name", "id")


def products_for_sale(product_ids) -> dict:
    """``{product_id_hex: product}`` for the sellable, priced items in a batch.

    One query for a whole cart. An id missing from the answer is an item the
    shop refuses, so no caller needs a second read to tell.
    """
    ids = [product_id for product_id in product_ids if product_id is not None]
    if not ids:
        return {}
    rows = Product.objects.filter(pk__in=ids, sellable=True, price__isnull=False)
    return {str(product.pk): product for product in rows}


def create_product(**fields) -> Product:
    """Create one catalogue item through the same rules the staff API applies.

    The populate command enters here, so it cannot invent an item the staff surface
    would have refused.
    """
    serializer = ProductSerializer(data=fields)
    serializer.is_valid(raise_exception=True)
    return Product.objects.create(**serializer.validated_data)
