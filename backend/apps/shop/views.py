"""The pages an anonymous visitor reads.

Every view here is public, so nothing in this module resolves a session or
checks a role. The pages render the same reads the JSON routes answer with; the
cart itself belongs to the browser, and the server only ever reads it.
"""

import json

from django.core.paginator import Paginator
from django.http import HttpResponseBadRequest
from django.shortcuts import redirect, render
from django.views.decorators.cache import never_cache
from rest_framework.exceptions import APIException

from apps.commerce.services import create_order, order_by_reference
from apps.stores.services import public_stores

from .serializers import (
    OrderWriteSerializer,
    PublicProductSerializer,
    PublicStoreSerializer,
)
from .services import (
    SEARCH_LIMIT,
    attach_availability,
    public_product,
    public_products,
)

PAGE_SIZE = 20


def _messages(detail) -> list:
    """Flatten a DRF detail into the lines a page can show."""
    if isinstance(detail, dict):
        return [message for value in detail.values() for message in _messages(value)]
    if isinstance(detail, list):
        return [message for value in detail for message in _messages(value)]
    return [str(detail)]


def list_page(request):
    """The catalogue page, filled from the same read the JSON route serves."""
    q = request.GET.get("q", "")
    if len(q) > SEARCH_LIMIT:
        return HttpResponseBadRequest(f"Search with at most {SEARCH_LIMIT} characters.")
    page = Paginator(public_products(q), PAGE_SIZE).get_page(request.GET.get("page"))
    rows = list(page.object_list)
    items = PublicProductSerializer(
        rows, many=True, context=attach_availability(rows)
    ).data
    return render(request, "shop/list.html", {"page": page, "items": items, "q": q})


def item_page(request, pk):
    """One item. The number is shown only when it constrains the choice."""
    product = public_product(pk)
    item = PublicProductSerializer(product, context=attach_availability([product])).data
    return render(request, "shop/item.html", {"item": item})


def cart_page(request):
    """The cart shell. The browser owns the lines and the page resolves them."""
    return render(request, "shop/cart.html")


def landing_page(request):
    """The entry point: static content and one way into the shop."""
    return render(request, "shop/landing.html")


def locations_page(request):
    """Every store with its address and postal code, to anyone.

    One page of 20 at a time, the same pager the catalogue page uses, so the
    read stays bounded (Query Rules) while a catalogue of 20 stores or fewer
    still arrives in one page load (SC-008 of 005-shop). The page shows no
    stock number and no staff field (FR-043, FR-044).
    """
    page = Paginator(public_stores(), PAGE_SIZE).get_page(request.GET.get("page"))
    stores = PublicStoreSerializer(page.object_list, many=True).data
    return render(request, "shop/locations.html", {"page": page, "stores": stores})


def checkout_page(request):
    """The order form, and the one POST that places the order.

    A refusal re-renders this page with the reason and changes nothing: the cart
    lives in the browser, so the visitor keeps every line and quantity.
    """
    if request.method != "POST":
        return render(request, "shop/checkout.html")

    try:
        lines = json.loads(request.POST.get("items", "[]"))
    except json.JSONDecodeError:
        lines = []

    write = OrderWriteSerializer(data={"items": lines})
    try:
        write.is_valid(raise_exception=True)
        order = create_order(write.validated_data["items"])
    except APIException as exc:
        response = render(
            request,
            "shop/checkout.html",
            {"messages": _messages(exc.detail)},
            status=exc.status_code,
        )
        if getattr(exc, "wait", None):
            response["Retry-After"] = str(exc.wait)
        return response
    return redirect("shop:order", reference=order.reference)


@never_cache
def order_page(request, reference):
    """The confirmation page: the order is read, and nothing else is looked up."""
    order = order_by_reference(reference)
    lines = [
        {
            "name": item.name,
            "unit": item.unit,
            "quantity": item.quantity,
            "unit_price": f"{item.unit_price:.2f}",
            "line_total": f"{item.unit_price * item.quantity:.2f}",
        }
        for item in order.items
    ]
    return render(
        request,
        "shop/order.html",
        {"order": order, "lines": lines, "total": f"{order.total:.2f}"},
    )
