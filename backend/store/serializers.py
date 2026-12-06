from rest_framework import serializers
from . import models


def _resolve_image_field_url(image_field):
    """Return a clean public URL for Cloudinary/local storage or literal paths."""
    if not image_field:
        return None
    raw = str(image_field)
    if raw.startswith(("http://", "https://", "/images/")):
        return raw
    try:
        return image_field.url
    except Exception:
        return raw


class CategorySerializer(serializers.ModelSerializer):
    subcategories = serializers.SerializerMethodField()

    class Meta:
        model = models.Category
        fields = ["id", "name", "slug", "parent", "subcategories"]
        read_only_fields = ["id", "slug"]

    def get_subcategories(self, obj):
        if obj.parent is None:
            return CategorySerializer(obj.subcategories.all(), many=True).data
        return []


class ColorSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Color
        fields = ["id", "name", "hex_code"]


class SizeSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Size
        fields = ["id", "name", "sort_order"]


class ProductImageSerializer(serializers.ModelSerializer):
    color_name = serializers.CharField(source="color.name", read_only=True, allow_null=True)
    color_hex = serializers.CharField(source="color.hex_code", read_only=True, allow_null=True)
    external_url = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = models.ProductImage
        fields = [
            "id",
            "product",
            "color",
            "color_name",
            "color_hex",
            "image_url",
            "external_url",
            "alt_text",
            "is_primary",
            "sort_order",
        ]
        read_only_fields = ["id"]

    def create(self, validated_data):
        external_url = validated_data.pop("external_url", "").strip()
        if validated_data.get("is_primary") and validated_data.get("product"):
            models.ProductImage.objects.filter(
                product=validated_data["product"], is_primary=True
            ).update(is_primary=False)
        instance = models.ProductImage(**validated_data)
        if external_url and not validated_data.get("image_url"):
            instance.image_url = external_url
        instance.save()
        return instance

    def update(self, instance, validated_data):
        external_url = validated_data.pop("external_url", "").strip()
        if validated_data.get("is_primary"):
            models.ProductImage.objects.filter(
                product=instance.product, is_primary=True
            ).exclude(pk=instance.pk).update(is_primary=False)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        if external_url and "image_url" not in validated_data:
            instance.image_url = external_url
        instance.save()
        return instance

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["image_url"] = _resolve_image_field_url(instance.image_url)
        return data


class ProductVariantSerializer(serializers.ModelSerializer):
    color_detail = ColorSerializer(source="color", read_only=True)
    size_detail = SizeSerializer(source="size", read_only=True)
    effective_price = serializers.DecimalField(
        max_digits=10, decimal_places=2, read_only=True
    )

    class Meta:
        model = models.ProductVariant
        fields = [
            "id",
            "product",
            "color",
            "color_detail",
            "size",
            "size_detail",
            "sku",
            "price_override",
            "effective_price",
            "stock",
            "is_active",
        ]
        read_only_fields = ["id", "effective_price"]


class ProductListSerializer(serializers.ModelSerializer):
    """Catalog serializer including swatches/variants, specs, and showcase metadata."""
    category = CategorySerializer(read_only=True)
    product_type_display = serializers.CharField(source="get_product_type_display", read_only=True)
    primary_image = serializers.SerializerMethodField()
    variants = ProductVariantSerializer(many=True, read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)

    class Meta:
        model = models.Product
        fields = [
            "id",
            "name",
            "slug",
            "product_type",
            "product_type_display",
            "category",
            "description",
            "material",
            "care_instructions",
            "base_price",
            "dimensions",
            "closure_type",
            "fill_material",
            "warmth_rating",
            "thread_count",
            "is_active",
            "is_featured",
            "showcase_order",
            "amazon_url",
            "flipkart_url",
            "myntra_url",
            "primary_image",
            "images",
            "variants",
            "created_at",
        ]

    def get_primary_image(self, obj):
        images = list(obj.images.all())
        img = next((i for i in images if i.is_primary), None) or (images[0] if images else None)
        if img:
            return _resolve_image_field_url(img.image_url)
        return None


class ProductDetailSerializer(serializers.ModelSerializer):
    """Full detail serializer for single product pages (Handbags & Comforters)."""
    category = CategorySerializer(read_only=True)
    product_type_display = serializers.CharField(source="get_product_type_display", read_only=True)
    primary_image = serializers.SerializerMethodField()
    variants = ProductVariantSerializer(many=True, read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)

    class Meta:
        model = models.Product
        fields = [
            "id",
            "name",
            "slug",
            "product_type",
            "product_type_display",
            "category",
            "description",
            "material",
            "care_instructions",
            "base_price",
            "is_active",
            "is_featured",
            "showcase_order",
            "amazon_url",
            "flipkart_url",
            "myntra_url",
            "primary_image",
            # Handbag-specific
            "dimensions",
            "closure_type",
            # Comforter-specific
            "fill_material",
            "warmth_rating",
            "thread_count",
            "created_at",
            "updated_at",
            "variants",
            "images",
        ]

    def get_primary_image(self, obj):
        images = list(obj.images.all())
        img = next((i for i in images if i.is_primary), None) or (images[0] if images else None)
        if img:
            return _resolve_image_field_url(img.image_url)
        return None


class ProductWriteSerializer(serializers.ModelSerializer):
    """Used for create / update operations by admins."""
    class Meta:
        model = models.Product
        fields = [
            "id",
            "name",
            "slug",
            "product_type",
            "category",
            "description",
            "material",
            "care_instructions",
            "base_price",
            "is_active",
            "is_featured",
            "showcase_order",
            "amazon_url",
            "flipkart_url",
            "myntra_url",
            "dimensions",
            "closure_type",
            "fill_material",
            "warmth_rating",
            "thread_count",
        ]
        read_only_fields = ["id", "slug"]

    def validate(self, attrs):
        for field in ("amazon_url", "flipkart_url", "myntra_url"):
            if field in attrs and attrs[field] is not None:
                attrs[field] = attrs[field].strip()
        return attrs


class AnnouncementSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Announcement
        fields = ["id", "text", "is_active", "sort_order", "created_at"]
        read_only_fields = ["id", "created_at"]


class ShowcaseSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.ShowcaseSettings
        fields = [
            "announcement_enabled",
            "hero_eyebrow",
            "hero_pairing_label",
            "hero_pairing_title",
            "hero_pairing_subtitle",
            "showcase_heading",
            "showcase_subheading",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]
