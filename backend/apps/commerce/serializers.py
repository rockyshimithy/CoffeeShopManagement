"""The staff read of an order and its embedded lines.

The line carries the sale's own copy of the name, unit, and price, so this
payload never reads the catalogue (I3).
"""

from rest_framework import serializers

from core.fields import ObjectIdField

from .models import Order


class OrderLineSerializer(serializers.Serializer):
    """One stored line, as the order recorded it."""

    product_id = ObjectIdField(read_only=True)
    name = serializers.CharField(read_only=True)
    unit = serializers.CharField(read_only=True)
    quantity = serializers.IntegerField(read_only=True)
    unit_price = serializers.DecimalField(
        max_digits=10, decimal_places=2, read_only=True
    )


class OrderReadSerializer(serializers.ModelSerializer):
    """The stored order fields, with its lines embedded rather than joined."""

    items = OrderLineSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = ("reference", "status", "placed_at", "total", "items")
