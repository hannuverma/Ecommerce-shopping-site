from django.contrib import admin
from . import models


@admin.register(models.Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "parent")
    search_fields = ("name", "slug")


@admin.register(models.Color)
class ColorAdmin(admin.ModelAdmin):
    list_display = ("name", "hex_code")
    search_fields = ("name",)


@admin.register(models.Size)
class SizeAdmin(admin.ModelAdmin):
    list_display = ("name", "sort_order")
    ordering = ("sort_order",)


class ProductVariantInline(admin.TabularInline):
    model = models.ProductVariant
    extra = 1


class ProductImageInline(admin.TabularInline):
    model = models.ProductImage
    extra = 1


@admin.register(models.Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "product_type",
        "category",
        "base_price",
        "is_featured",
        "showcase_order",
        "is_active",
    )
    list_filter = ("product_type", "is_active", "is_featured", "category")
    search_fields = ("name", "material", "fill_material")
    fields = (
        "name",
        "slug",
        "product_type",
        "category",
        "base_price",
        "description",
        "material",
        "care_instructions",
        "dimensions",
        "closure_type",
        "fill_material",
        "warmth_rating",
        "thread_count",
        "amazon_url",
        "flipkart_url",
        "myntra_url",
        "is_active",
        "is_featured",
        "showcase_order",
    )
    inlines = [ProductVariantInline, ProductImageInline]


@admin.register(models.Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    list_display = ("text", "sort_order", "is_active", "created_at")
    list_filter = ("is_active",)
    ordering = ("sort_order", "created_at")


@admin.register(models.ShowcaseSettings)
class ShowcaseSettingsAdmin(admin.ModelAdmin):
    list_display = ("showcase_heading", "announcement_enabled", "hero_pairing_title", "updated_at")
