"""Payloads the public routes own.

These never subclass a staff serializer: ``ProductSerializer`` carries
``low_stock_threshold``, and a shop payload must not (R8).
"""

from bson import ObjectId
from bson.errors import InvalidId
from rest_framework import serializers

from apps.commerce.services import CART_LIMIT
from core.fields import ObjectIdField


class _AvailableItemSerializer(serializers.Serializer):
    """The item shape both the item page and a cart line share.

    The shop sells whole units, so the online number is read as whole units: a
    pool holding 2.5 can sell 2. Availability arrives batched in the context,
    and an item missing from it is zero (R6).
    """

    id = ObjectIdField(read_only=True)
    name = serializers.CharField(read_only=True)
    price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    unit = serializers.CharField(read_only=True)
    image = serializers.CharField(read_only=True)
    available = serializers.SerializerMethodField()
    max_quantity = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()

    def _available(self, product) -> int:
        return self.context.get("available", {}).get(str(product.pk), 0)

    def get_available(self, product) -> int:
        return self._available(product)

    def get_max_quantity(self, product) -> int:
        return min(99, self._available(product))

    def get_in_stock(self, product) -> bool:
        return self._available(product) > 0


class PublicProductSerializer(_AvailableItemSerializer):
    """The item page payload: the full description on top of the cart line."""

    description = serializers.CharField(read_only=True)


class CartLineSerializer(_AvailableItemSerializer):
    """A cart line: the public item without its description."""


class CartQuerySerializer(serializers.Serializer):
    """The cart read: a comma separated id list, at most 20 long.

    A malformed id is a field error, and an id that simply resolves to nothing
    is not: the route omits it, so one stale line never fails the whole cart.
    """

    ids = serializers.CharField()

    def validate_ids(self, value):
        parts = [part.strip() for part in value.split(",")]
        if len(parts) > CART_LIMIT:
            raise serializers.ValidationError(f"Send at most {CART_LIMIT} ids.")
        parsed = []
        for part in parts:
            try:
                parsed.append(ObjectId(part))
            except (InvalidId, TypeError):
                raise serializers.ValidationError("Enter a valid ObjectId.") from None
        return parsed


class WholeNumberField(serializers.IntegerField):
    """An integer that refuses a fractional value instead of truncating it."""

    def to_internal_value(self, data):
        fractional_float = isinstance(data, float) and not data.is_integer()
        fractional_text = isinstance(data, str) and "." in data
        if fractional_float or fractional_text:
            self.fail("invalid")
        return super().to_internal_value(data)


class OrderLineWriteSerializer(serializers.Serializer):
    """One requested line. The cart rules live in commerce.services.create_order."""

    product_id = ObjectIdField()
    quantity = WholeNumberField()


class OrderWriteSerializer(serializers.Serializer):
    """The checkout body: one line per item, priced only by the server."""

    items = OrderLineWriteSerializer(many=True)


class OrderConfirmationSerializer(serializers.Serializer):
    """The answer to a checkout: the reference, the total, and the instant."""

    reference = serializers.CharField(read_only=True)
    total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    placed_at = serializers.DateTimeField(read_only=True)


class PublicStoreSerializer(serializers.Serializer):
    """The locations payload: name, address, and postal code, nothing else."""

    id = ObjectIdField(read_only=True)
    name = serializers.CharField(read_only=True)
    address = serializers.CharField(read_only=True)
    postal_code = serializers.CharField(read_only=True)
