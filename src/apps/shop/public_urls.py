"""The public JSON routes, mounted under ``/api/public/``."""

from django.urls import path

from . import api

app_name = "shop_public"

urlpatterns = [
    path(
        "products/",
        api.PublicProductList.as_view(),
        name=api.PublicProductList.name,
    ),
    path(
        "products/<str:pk>/",
        api.PublicProductDetail.as_view(),
        name=api.PublicProductDetail.name,
    ),
    path("cart/", api.PublicCart.as_view(), name=api.PublicCart.name),
    path("orders/", api.PublicOrderList.as_view(), name=api.PublicOrderList.name),
    path("stores/", api.PublicStoreList.as_view(), name=api.PublicStoreList.name),
]
