from django.urls import path

from . import views

urlpatterns = [
    path("orders/", views.OrderList.as_view(), name=views.OrderList.name),
]
