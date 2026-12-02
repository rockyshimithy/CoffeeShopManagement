from rest_framework import serializers

from core.fields import ObjectIdField, QuantityField

from .models import Product

PRICE_REQUIRED = "A sellable product needs a price."
IMAGE_INVALID = (
    "Enter a relative path with no leading slash and no '..', or an http(s) URL."
)


def _image_is_valid(value: str) -> bool:
    """Blank, a relative static path, or an absolute http(s) location."""
    if not value:
        return True
    if value.startswith(("http://", "https://")):
        return True
    return not value.startswith("/") and ".." not in value


class ProductSerializer(serializers.ModelSerializer):
    id = ObjectIdField(read_only=True)
    low_stock_threshold = QuantityField(required=False, allow_null=True)

    class Meta:
        model = Product
        fields = (
            "id",
            "name",
            "description",
            "price",
            "unit",
            "low_stock_threshold",
            "sellable",
            "image",
        )

    def validate(self, attrs):
        """A sellable item has a price, and an image is a location, not a path trick."""
        price = attrs.get("price", getattr(self.instance, "price", None))
        sellable = attrs.get("sellable", getattr(self.instance, "sellable", False))
        if sellable and price is None:
            raise serializers.ValidationError({"sellable": [PRICE_REQUIRED]})
        image = attrs.get("image")
        if image is not None and not _image_is_valid(image):
            raise serializers.ValidationError({"image": [IMAGE_INVALID]})
        return attrs
