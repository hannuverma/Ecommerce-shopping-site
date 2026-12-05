from django.contrib import admin
from django.urls import path, include
from users.views import CookieTokenObtainPairView, cookie_token_refresh

urlpatterns = [
    path("users/", include("users.urls")),
    path("django-admin/", admin.site.urls),
    path("store/", include("store.urls")),
    path("api/token/", CookieTokenObtainPairView.as_view(), name="get_token"),
    path("api/token/refresh/", cookie_token_refresh, name="refresh"),
]
