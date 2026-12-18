"""The staff surface of the commerce context."""

from rest_framework import generics
from rest_framework.exceptions import PermissionDenied

from apps.identity.permissions import STORE_DENIED, reaches_every_store

from .serializers import OrderReadSerializer
from .services import list_orders


class OrderList(generics.ListAPIView):
    """Every order, newest first, for an actor who reaches every store.

    An online order belongs to no store, so the gate is the online pool's own
    rule. No role comparison appears here (FR-036 to FR-038).
    """

    serializer_class = OrderReadSerializer
    name = "order-list"

    def get_queryset(self):
        if not reaches_every_store(self.request.user):
            raise PermissionDenied(STORE_DENIED)
        return list_orders()
