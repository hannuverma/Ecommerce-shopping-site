from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import transaction
from django.db.models.deletion import ProtectedError
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import SAFE_METHODS, BasePermission, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from users.serializers import UserSerializer
from users.throttles import ImageUploadRateThrottle
from . import models, serializers
from .publish_utils import execute_product_publish
from .cache_utils import (
    StorePublicCacheMixin,
    bump_store_cache_version,
    cached_public_response,
    flush_pending_cache_bump,
    get_store_cache_version,
)

User = get_user_model()


class ProtectedDeleteMixin:
    """Return a clean 400 error instead of 500 when referenced by protected rows."""

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {
                    "detail": "Cannot delete this item while it is still used by existing products or variants."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )


class IsAdminOrReadOnly(BasePermission):
    """
    Allow read-only requests (GET, HEAD, OPTIONS) for any user / guest,
    but restrict create, update, and delete actions to admin/staff users.
    """

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_staff)


# =====================================================================
# PRODUCT CRUD VIEWSET (HANDBAGS & COMFORTERS)
# =====================================================================
class ProductViewSet(ProtectedDeleteMixin, StorePublicCacheMixin, viewsets.ModelViewSet):
    """
    CRUD ViewSet for Handbags and Comforters + Showcase management & public caching.
    """

    cache_prefix = "products"
    queryset = (
        models.Product.objects.select_related("category")
        .prefetch_related(
            "category__subcategories",
            "variants__color",
            "variants__size",
            "images__color",
        )
        .all()
    )
    permission_classes = [IsAdminOrReadOnly]
    lookup_field = "id"
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "name",
        "description",
        "material",
        "fill_material",
        "category__name",
        "dimensions",
        "closure_type",
    ]
    ordering_fields = [
        "base_price",
        "created_at",
        "name",
        "thread_count",
        "showcase_order",
        "is_featured",
    ]
    ordering = ["-is_featured", "showcase_order", "-created_at"]

    def get_queryset(self):
        if self.action == "destroy":
            return models.Product.objects.all()
        queryset = super().get_queryset()

        include_inactive = self.request.query_params.get("include_inactive") == "true"
        if not (self.request.user and self.request.user.is_staff and include_inactive):
            if not (
                self.request.user
                and self.request.user.is_staff
                and self.action in ["retrieve", "update", "partial_update", "destroy"]
            ):
                queryset = queryset.filter(is_active=True)

        is_featured = self.request.query_params.get("is_featured")
        if is_featured in ("true", "1"):
            queryset = queryset.filter(is_featured=True)
        elif is_featured in ("false", "0"):
            queryset = queryset.filter(is_featured=False)

        product_type = self.request.query_params.get("product_type")
        if product_type:
            queryset = queryset.filter(product_type__iexact=product_type)

        category = self.request.query_params.get("category")
        if category:
            if category.isdigit():
                queryset = queryset.filter(category_id=category)
            else:
                queryset = queryset.filter(category__slug=category)

        warmth = self.request.query_params.get("warmth_rating")
        if warmth:
            queryset = queryset.filter(warmth_rating__icontains=warmth)

        closure = self.request.query_params.get("closure_type")
        if closure:
            queryset = queryset.filter(closure_type__icontains=closure)

        material = self.request.query_params.get("material")
        if material:
            queryset = queryset.filter(material__icontains=material)

        min_price = self.request.query_params.get("min_price")
        if min_price:
            try:
                queryset = queryset.filter(base_price__gte=float(min_price))
            except ValueError:
                pass

        max_price = self.request.query_params.get("max_price")
        if max_price:
            try:
                queryset = queryset.filter(base_price__lte=float(max_price))
            except ValueError:
                pass

        return queryset

    def get_serializer_class(self):
        if self.action in ["create", "update", "partial_update"]:
            return serializers.ProductWriteSerializer
        if self.action == "retrieve":
            return serializers.ProductDetailSerializer
        return serializers.ProductListSerializer

    def create(self, request, *args, **kwargs):
        write_ser = self.get_serializer(data=request.data)
        write_ser.is_valid(raise_exception=True)
        instance = write_ser.save()
        prefetched = self.get_queryset().get(pk=instance.pk)
        detail_ser = serializers.ProductDetailSerializer(prefetched)
        return Response(detail_ser.data, status=status.HTTP_201_CREATED)

    def get_throttles(self):
        throttles = super().get_throttles()
        if self.action in ("publish_create", "publish_update") and "multipart/form-data" in (
            getattr(self.request, "content_type", "") or ""
        ):
            throttles.append(ImageUploadRateThrottle())
        return throttles

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        write_ser = self.get_serializer(instance, data=request.data, partial=partial)
        write_ser.is_valid(raise_exception=True)
        instance = write_ser.save()
        prefetched = self.get_queryset().get(pk=instance.pk)
        detail_ser = serializers.ProductDetailSerializer(prefetched)
        return Response(detail_ser.data, status=status.HTTP_200_OK)

    @action(
        detail=False,
        methods=["post"],
        url_path="publish",
        url_name="publish-create",
        permission_classes=[IsAdminUser],
        parser_classes=[MultiPartParser, FormParser, JSONParser],
    )
    def publish_create(self, request):
        """Atomically publish a complete drafted product with taxonomy, photos, and variants."""
        data = execute_product_publish(request, self.get_queryset(), instance=None)
        return Response(data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["patch", "post"],
        url_path="publish",
        url_name="publish-update",
        permission_classes=[IsAdminUser],
        parser_classes=[MultiPartParser, FormParser, JSONParser],
    )
    def publish_update(self, request, id=None):
        """Atomically update a product, its color-linked photos, and its variants."""
        instance = self.get_object()
        data = execute_product_publish(request, self.get_queryset(), instance=instance)
        return Response(data, status=status.HTTP_200_OK)

    @action(
        detail=False,
        methods=["post"],
        url_path="reorder-showcase",
        permission_classes=[IsAdminUser],
    )
    def reorder_showcase(self, request):
        """Reorder showcase products in a single DB batch + cache version bump."""
        ordered_ids = request.data.get("ordered_ids")
        if not isinstance(ordered_ids, list):
            return Response(
                {"detail": "ordered_ids must be a list of product IDs."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        products_by_id = {
            str(p.id): p for p in models.Product.objects.filter(id__in=ordered_ids)
        }
        to_update = []
        for idx, pid in enumerate(ordered_ids, start=1):
            product = products_by_id.get(str(pid))
            if product is not None:
                product.showcase_order = idx
                to_update.append(product)

        if to_update:
            with transaction.atomic():
                models.Product.objects.bulk_update(to_update, ["showcase_order"])
            bump_store_cache_version()

        return Response({"updated": len(to_update)}, status=status.HTTP_200_OK)

    @action(detail=False, methods=["get"])
    def showcase(self, request):
        """List featured showcase products ordered cleanly."""
        def produce():
            queryset = (
                self.get_queryset()
                .filter(is_featured=True)
                .order_by("showcase_order", "-created_at")
            )
            serializer = serializers.ProductListSerializer(queryset, many=True)
            return Response(serializer.data)

        return cached_public_response("products:showcase", request, produce)

    @action(detail=False, methods=["get"])
    def handbags(self, request):
        """Convenience endpoint: list all active handbags."""
        def produce():
            queryset = self.get_queryset().filter(
                product_type=models.Product.ProductType.HANDBAG
            )
            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = serializers.ProductListSerializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            serializer = serializers.ProductListSerializer(queryset, many=True)
            return Response(serializer.data)

        return cached_public_response("products:handbags", request, produce)

    @action(detail=False, methods=["get"])
    def comforters(self, request):
        """Convenience endpoint: list all active comforters."""
        def produce():
            queryset = self.get_queryset().filter(
                product_type=models.Product.ProductType.COMFORTER
            )
            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = serializers.ProductListSerializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            serializer = serializers.ProductListSerializer(queryset, many=True)
            return Response(serializer.data)

        return cached_public_response("products:comforters", request, produce)

    @action(detail=True, methods=["get"])
    def variants(self, request, id=None):
        """List all variants for a specific product."""
        def produce():
            product = self.get_object()
            variants = product.variants.all()
            serializer = serializers.ProductVariantSerializer(variants, many=True)
            return Response(serializer.data)

        return cached_public_response("products:variants", request, produce)

    @action(detail=True, methods=["get"])
    def images(self, request, id=None):
        """List all images for a specific product."""
        def produce():
            product = self.get_object()
            images = product.images.all()
            serializer = serializers.ProductImageSerializer(images, many=True)
            return Response(serializer.data)

        return cached_public_response("products:images", request, produce)


# =====================================================================
# CATEGORY CRUD VIEWSET
# =====================================================================
class CategoryViewSet(ProtectedDeleteMixin, StorePublicCacheMixin, viewsets.ModelViewSet):
    cache_prefix = "categories"
    cache_ttl = getattr(settings, "STORE_CACHE_TTL_TAXONOMY", 1800)
    queryset = models.Category.objects.prefetch_related("subcategories").all()
    serializer_class = serializers.CategorySerializer
    permission_classes = [IsAdminOrReadOnly]
    lookup_field = "id"
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "slug"]
    ordering_fields = ["name", "id"]
    ordering = ["name"]

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.request.query_params.get("root_only") == "true":
            queryset = queryset.filter(parent__isnull=True)
        return queryset


# =====================================================================
# PRODUCT VARIANT CRUD VIEWSET
# =====================================================================
class ProductVariantViewSet(StorePublicCacheMixin, viewsets.ModelViewSet):
    cache_prefix = "variants"
    queryset = models.ProductVariant.objects.select_related(
        "product", "color", "size"
    ).all()
    serializer_class = serializers.ProductVariantSerializer
    permission_classes = [IsAdminOrReadOnly]
    lookup_field = "id"

    def get_queryset(self):
        if self.action == "destroy":
            return models.ProductVariant.objects.all()
        queryset = super().get_queryset()
        product_id = self.request.query_params.get("product")
        if product_id:
            queryset = queryset.filter(product_id=product_id)
        return queryset


# =====================================================================
# PRODUCT IMAGE CRUD VIEWSET
# =====================================================================
class ProductImageViewSet(StorePublicCacheMixin, viewsets.ModelViewSet):
    cache_prefix = "images"
    queryset = models.ProductImage.objects.select_related("product", "color").all()
    serializer_class = serializers.ProductImageSerializer
    permission_classes = [IsAdminOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    lookup_field = "id"

    def get_throttles(self):
        throttles = super().get_throttles()
        if self.action in ("create", "update", "partial_update"):
            throttles.append(ImageUploadRateThrottle())
        return throttles

    def get_queryset(self):
        if self.action == "destroy":
            return models.ProductImage.objects.all()
        queryset = super().get_queryset()
        product_id = self.request.query_params.get("product")
        if product_id:
            queryset = queryset.filter(product_id=product_id)
        return queryset


# =====================================================================
# COLOR & SIZE CRUD VIEWSETS
# =====================================================================
class ColorViewSet(ProtectedDeleteMixin, StorePublicCacheMixin, viewsets.ModelViewSet):
    cache_prefix = "colors"
    cache_ttl = getattr(settings, "STORE_CACHE_TTL_TAXONOMY", 1800)
    queryset = models.Color.objects.all().order_by("name")
    serializer_class = serializers.ColorSerializer
    permission_classes = [IsAdminOrReadOnly]
    lookup_field = "id"


class SizeViewSet(ProtectedDeleteMixin, StorePublicCacheMixin, viewsets.ModelViewSet):
    cache_prefix = "sizes"
    cache_ttl = getattr(settings, "STORE_CACHE_TTL_TAXONOMY", 1800)
    queryset = models.Size.objects.all().order_by("sort_order")
    serializer_class = serializers.SizeSerializer
    permission_classes = [IsAdminOrReadOnly]
    lookup_field = "id"


# =====================================================================
# TOP ANNOUNCEMENT BAR CRUD VIEWSET
# =====================================================================
class AnnouncementViewSet(StorePublicCacheMixin, viewsets.ModelViewSet):
    cache_prefix = "announcements"
    queryset = models.Announcement.objects.all()
    serializer_class = serializers.AnnouncementSerializer
    permission_classes = [IsAdminOrReadOnly]
    lookup_field = "id"

    def get_queryset(self):
        queryset = super().get_queryset()
        include_all = self.request.query_params.get("all") == "true"
        if not (self.request.user and self.request.user.is_staff and include_all):
            if not (
                self.request.user
                and self.request.user.is_staff
                and self.action in ["retrieve", "update", "partial_update", "destroy"]
            ):
                queryset = queryset.filter(is_active=True)
        return queryset

    @action(
        detail=False,
        methods=["post"],
        url_path="reorder",
        permission_classes=[IsAdminUser],
    )
    def reorder(self, request):
        """Reorder announcements in a single DB batch + cache version bump."""
        ordered_ids = request.data.get("ordered_ids")
        if not isinstance(ordered_ids, list):
            return Response(
                {"detail": "ordered_ids must be a list of announcement IDs."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        items_by_id = {
            str(item.id): item
            for item in models.Announcement.objects.filter(id__in=ordered_ids)
        }
        to_update = []
        for idx, aid in enumerate(ordered_ids):
            item = items_by_id.get(str(aid))
            if item is not None:
                item.sort_order = idx
                to_update.append(item)

        if to_update:
            with transaction.atomic():
                models.Announcement.objects.bulk_update(to_update, ["sort_order"])
            bump_store_cache_version()

        return Response({"updated": len(to_update)}, status=status.HTTP_200_OK)


# =====================================================================
# SHOWCASE SETTINGS ENDPOINT (GET PUBLIC / PATCH ADMIN)
# =====================================================================
@api_view(["GET", "PATCH", "PUT"])
@permission_classes([IsAdminOrReadOnly])
def showcase_settings(request):
    if request.method == "GET":
        def produce():
            settings_obj = models.ShowcaseSettings.get_solo()
            serializer = serializers.ShowcaseSettingsSerializer(settings_obj)
            return Response(serializer.data, status=status.HTTP_200_OK)

        return cached_public_response("showcase_settings", request, produce)

    settings_obj = models.ShowcaseSettings.get_solo()
    partial = request.method == "PATCH"
    serializer = serializers.ShowcaseSettingsSerializer(
        settings_obj, data=request.data, partial=partial
    )
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=status.HTTP_200_OK)


# =====================================================================
# ADMIN STUDIO SINGLE-REQUEST BOOTSTRAP (REDIS CACHED FOR STAFF)
# =====================================================================
@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_bootstrap(request):
    """
    Return the full Owner Admin inventory bundle in a single HTTP response,
    cached in Redis and invalidated automatically via signals/mutations.
    """
    cache_key = f"store:admin:bootstrap:v{get_store_cache_version()}"
    cached_payload = cache.get(cache_key)
    if cached_payload is not None:
        resp = Response(cached_payload, status=status.HTTP_200_OK)
        resp["Cache-Control"] = "no-store"
        resp["X-Cache"] = "HIT"
        return resp

    products_qs = (
        models.Product.objects.select_related("category")
        .prefetch_related(
            "category__subcategories",
            "variants__color",
            "variants__size",
            "images__color",
        )
        .order_by("-is_featured", "showcase_order", "-created_at")
    )
    categories_qs = models.Category.objects.prefetch_related("subcategories").order_by("name")
    colors_qs = models.Color.objects.order_by("name")
    sizes_qs = models.Size.objects.order_by("sort_order")
    announcements_qs = models.Announcement.objects.all()
    settings_obj = models.ShowcaseSettings.get_solo()

    payload = {
        "products": serializers.ProductListSerializer(products_qs, many=True).data,
        "categories": serializers.CategorySerializer(categories_qs, many=True).data,
        "colors": serializers.ColorSerializer(colors_qs, many=True).data,
        "sizes": serializers.SizeSerializer(sizes_qs, many=True).data,
        "announcements": serializers.AnnouncementSerializer(announcements_qs, many=True).data,
        "showcase_settings": serializers.ShowcaseSettingsSerializer(settings_obj).data,
    }
    ttl = getattr(settings, "STORE_CACHE_TTL_CATALOG", 600)
    flush_pending_cache_bump()
    write_key = f"store:admin:bootstrap:v{get_store_cache_version()}"
    cache.set(write_key, payload, timeout=ttl)

    resp = Response(payload, status=status.HTTP_200_OK)
    resp["Cache-Control"] = "no-store"
    resp["X-Cache"] = "MISS"
    return resp


# =====================================================================
# WHOAMI (CURRENT USER PROFILE)
# =====================================================================
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def whoami(request):
    """Returns the authenticated user's profile info without HTTP caching."""
    serializer = UserSerializer(request.user)
    resp = Response(serializer.data, status=status.HTTP_200_OK)
    resp["Cache-Control"] = "no-store"
    return resp
