from django.db import models
from django_mongodb_backend.fields import EmbeddedModelArrayField, ObjectIdField
from django_mongodb_backend.models import EmbeddedModel


class Status(models.TextChoices):
    PLACED = "PLACED", "Placed"


class OrderItem(EmbeddedModel):
    """One line of an order, copied from the catalogue at the moment of the sale.

    The name, the unit, and the price are snapshots, so renaming or repricing an
    item never rewrites an order that already exists (I3).
    """

    product_id = ObjectIdField()
    name = models.CharField(max_length=120)
    unit = models.CharField(max_length=8)
    quantity = models.IntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)


class Order(models.Model):
    """One purchase. Its lines live inside it, so no read joins anything."""

    reference = models.CharField(max_length=12, unique=True)
    status = models.CharField(
        max_length=8, choices=Status.choices, default=Status.PLACED
    )
    placed_at = models.DateTimeField()
    total = models.DecimalField(max_digits=12, decimal_places=2)
    items = EmbeddedModelArrayField(OrderItem)

    class Meta:
        verbose_name = "Order"
        verbose_name_plural = "Orders"
        indexes = [models.Index(fields=["-placed_at", "-id"])]

    def __str__(self):
        return f"{self.reference}: {self.total}"
