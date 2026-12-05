from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'products', views.ProductViewSet, basename='product')
router.register(r'categories', views.CategoryViewSet, basename='category')
router.register(r'variants', views.ProductVariantViewSet, basename='variant')
router.register(r'images', views.ProductImageViewSet, basename='image')
router.register(r'colors', views.ColorViewSet, basename='color')
router.register(r'sizes', views.SizeViewSet, basename='size')
router.register(r'announcements', views.AnnouncementViewSet, basename='announcement')

urlpatterns = [
    path('whoami/', views.whoami, name='whoami'),
    path('showcase-settings/', views.showcase_settings, name='showcase-settings'),
    path('admin/bootstrap/', views.admin_bootstrap, name='admin-bootstrap'),
    path('', include(router.urls)),
]
