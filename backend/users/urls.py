from django.urls import path
from .views import is_healthy, create_user, whoami, logout_view

urlpatterns = [
    path("healthy/", is_healthy, name="is_healthy"),
    path("register", create_user, name="create_user"),
    path("whoami/", whoami, name="whoami"),
    path("logout/", logout_view, name="logout"),
]
