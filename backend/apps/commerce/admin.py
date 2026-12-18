from django.contrib import admin

from .models import Order


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    """Read only: the checkout writes an order and nothing edits it."""

    list_display = ("reference", "status", "placed_at", "total")
    search_fields = ("reference",)
    ordering = ("-placed_at",)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
