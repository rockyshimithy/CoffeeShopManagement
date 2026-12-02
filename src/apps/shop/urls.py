from django.urls import path

from . import views

app_name = "shop"

urlpatterns = [
    path("shop/", views.list_page, name="list"),
    path("shop/<str:pk>/", views.item_page, name="item"),
    path("cart/", views.cart_page, name="cart"),
    path("checkout/", views.checkout_page, name="checkout"),
    path("order/<str:reference>/", views.order_page, name="order"),
    path("locations/", views.locations_page, name="locations"),
    path("", views.landing_page, name="landing"),
]
