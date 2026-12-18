"""The public JSON under ``/api/public/``.

Every view sets ``AllowAny`` and an empty ``authentication_classes``, so no
session and no CSRF token is involved (decision 31).
"""

from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.commerce.services import create_order
from apps.stores.services import public_stores

from .serializers import (
    CartLineSerializer,
    CartQuerySerializer,
    OrderConfirmationSerializer,
    OrderWriteSerializer,
    PublicProductSerializer,
    PublicStoreSerializer,
)
from .services import (
    SEARCH_LIMIT,
    attach_availability,
    public_product,
    public_products,
    resolve_cart,
)


class PublicProductList(generics.ListAPIView):
    """The shop catalogue, anonymous, paged by the shared pager.

    ``q`` is the one search parameter. A value over the cap is a field error
    rather than a silent cut, because a cut search answers a different question.
    """

    serializer_class = PublicProductSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    name = "public-product-list"

    def get_queryset(self):
        q = self.request.query_params.get("q")
        if q and len(q) > SEARCH_LIMIT:
            raise ValidationError(
                {"q": [f"Search with at most {SEARCH_LIMIT} characters."]}
            )
        return public_products(q)

    def list(self, request, *args, **kwargs):
        rows = self.paginate_queryset(self.get_queryset())
        data = self.get_serializer(
            rows, many=True, context=attach_availability(rows)
        ).data
        return self.get_paginated_response(data)


class PublicProductDetail(generics.GenericAPIView):
    """One item. A hidden or unknown id is 404, never an empty payload."""

    serializer_class = PublicProductSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    name = "public-product-detail"

    def get(self, request, pk):
        product = public_product(pk)
        serializer = self.get_serializer(
            product, context=attach_availability([product])
        )
        return Response(serializer.data)


class PublicCart(APIView):
    """The cart answer: one read, in the order the ids were given.

    An id that cannot be resolved is absent rather than an error, so one stale
    line never fails the cart. ``no-store`` stops a reload from showing a price
    the page no longer stands behind.
    """

    permission_classes = [AllowAny]
    authentication_classes = []
    name = "public-cart"

    def get(self, request):
        query = CartQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        rows = resolve_cart(query.validated_data["ids"])
        response = Response(
            {
                "results": CartLineSerializer(
                    rows, many=True, context=attach_availability(rows)
                ).data
            }
        )
        response["Cache-Control"] = "no-store"
        return response


class PublicOrderList(APIView):
    """Place one order anonymously.

    The service owns the transaction and both refusals: a bad cart answers 400
    and a shortage answers 409 with ``Retry-After``. Neither status is translated
    here (contracts/api.md).
    """

    permission_classes = [AllowAny]
    authentication_classes = []
    name = "public-order-list"

    def post(self, request):
        write = OrderWriteSerializer(data=request.data)
        write.is_valid(raise_exception=True)
        order = create_order(write.validated_data["items"])
        return Response(
            OrderConfirmationSerializer(order).data, status=status.HTTP_201_CREATED
        )


class PublicStoreList(generics.ListAPIView):
    """The public store list, alphabetical and paged by the shared pager."""

    serializer_class = PublicStoreSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    name = "public-store-list"

    def get_queryset(self):
        return public_stores()
