from django.urls import path
from .views import is_healthy, whoami, logout_view

urlpatterns = [
    path("healthy/", is_healthy, name="is_healthy"),
    path("whoami/", whoami, name="whoami"),
    path("logout/", logout_view, name="logout"),
]
