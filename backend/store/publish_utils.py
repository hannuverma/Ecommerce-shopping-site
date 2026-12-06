import json
import uuid

from django.db import transaction
from rest_framework.exceptions import ValidationError

from . import models, serializers


def _parse_publish_payload(request):
    """Extract structured JSON payload from either multipart FormData or JSON body."""
    raw_payload = request.data.get("payload") if hasattr(request.data, "get") else None
    if isinstance(raw_payload, str):
        try:
            parsed = json.loads(raw_payload)
        except json.JSONDecodeError as exc:
            raise ValidationError({"payload": f"Invalid JSON payload: {exc}"}) from exc
        if not isinstance(parsed, dict):
            raise ValidationError({"payload": "Expected a JSON object."})
        return parsed

    if isinstance(raw_payload, dict):
        return raw_payload
    if isinstance(request.data, dict):
        return dict(request.data)
    raise ValidationError({"payload": "Missing product publish payload."})


def _map_id(raw_id, id_map):
    if raw_id in (None, ""):
        return None
    key = str(raw_id)
    return id_map.get(key, key)


def _resolve_draft_taxonomy(payload):
    """Create or reuse drafted Categories, Colors, and Sizes staged locally."""
    cat_map = {}
    for entry in payload.get("draft_categories") or []:
        name = str(entry.get("name") or "").strip()
        temp_id = entry.get("temp_id")
        if not name or not temp_id:
            continue
        obj = models.Category.objects.filter(name__iexact=name).first()
        if obj is None:
            ser = serializers.CategorySerializer(data={"name": name})
            ser.is_valid(raise_exception=True)
            obj = ser.save()
        cat_map[str(temp_id)] = str(obj.id)

    color_map = {}
    for entry in payload.get("draft_colors") or []:
        name = str(entry.get("name") or "").strip()
        temp_id = entry.get("temp_id")
        if not name or not temp_id:
            continue
        hex_code = str(entry.get("hex_code") or "#A66D4F").strip()[:7] or "#A66D4F"
        obj = models.Color.objects.filter(name__iexact=name).first()
        if obj is None:
            ser = serializers.ColorSerializer(data={"name": name, "hex_code": hex_code})
            ser.is_valid(raise_exception=True)
            obj = ser.save()
        color_map[str(temp_id)] = str(obj.id)

    size_map = {}
    for entry in payload.get("draft_sizes") or []:
        name = str(entry.get("name") or "").strip()
        temp_id = entry.get("temp_id")
        if not name or not temp_id:
            continue
        sort_order = max(0, int(entry.get("sort_order") or 0))
        obj = models.Size.objects.filter(name__iexact=name).first()
        if obj is None:
            ser = serializers.SizeSerializer(data={"name": name, "sort_order": sort_order})
            ser.is_valid(raise_exception=True)
            obj = ser.save()
        size_map[str(temp_id)] = str(obj.id)

    return cat_map, color_map, size_map


def _validate_external_url(raw_url):
    clean = str(raw_url or "").strip()
    if not clean:
        return ""
    if not clean.startswith(("http://", "https://", "/images/")):
        raise ValidationError(
            {"images": f"Image URL must begin with http://, https://, or /images/: {clean}"}
        )
    return clean


def _generate_unique_sku(product, preferred_sku, seen_skus):
    preferred = str(preferred_sku or "").strip()[:64]
    if (
        preferred
        and preferred not in seen_skus
        and not models.ProductVariant.objects.filter(sku=preferred).exists()
    ):
        seen_skus.add(preferred)
        return preferred

    prefix = f"ZYL-{(product.slug or 'ITEM')[:6].upper()}"
    for _ in range(12):
        candidate = f"{prefix}-{uuid.uuid4().hex[:5].upper()}"
        if candidate not in seen_skus and not models.ProductVariant.objects.filter(
            sku=candidate
        ).exists():
            seen_skus.add(candidate)
            return candidate
    raise ValidationError({"variants": "Unable to allocate a unique SKU."})


def _apply_images(request, product, payload, color_map):
    deleted_ids = payload.get("deleted_image_ids") or []
    if deleted_ids:
        models.ProductImage.objects.filter(product=product, id__in=deleted_ids).delete()

    update_items = payload.get("update_images") or []
    new_items = payload.get("new_images")
    if new_items is None:
        new_items = payload.get("images") or []

    # Validate referenced color IDs upfront to turn unknown IDs into clean 400 errors.
    referenced_colors = {
        _map_id(item.get("color_id") or item.get("color"), color_map)
        for item in [*update_items, *new_items]
        if (item.get("color_id") or item.get("color"))
    }
    if referenced_colors:
        valid_colors = set(
            str(cid)
            for cid in models.Color.objects.filter(id__in=referenced_colors).values_list(
                "id", flat=True
            )
        )
        missing = referenced_colors - valid_colors
        if missing:
            raise ValidationError({"images": "One or more selected image colors do not exist."})

    # Ensure at most one primary cover image per product.
    incoming_primary_claimed = any(
        bool(item.get("is_primary")) for item in [*update_items, *new_items]
    )
    if incoming_primary_claimed:
        models.ProductImage.objects.filter(product=product, is_primary=True).update(
            is_primary=False
        )

    assigned_primary = False

    if update_items:
        existing_map = {
            str(img.id): img
            for img in models.ProductImage.objects.filter(
                product=product,
                id__in=[item.get("id") for item in update_items if item.get("id")],
            )
        }
        for item in update_items:
            img = existing_map.get(str(item.get("id")))
            if img is None:
                continue
            if "color_id" in item or "color" in item:
                img.color_id = _map_id(item.get("color_id") or item.get("color"), color_map)
            if "alt_text" in item:
                img.alt_text = str(item.get("alt_text") or "")[:255]
            if "sort_order" in item and item["sort_order"] is not None:
                img.sort_order = max(0, int(item["sort_order"]))
            if "is_primary" in item:
                wants_primary = bool(item.get("is_primary")) and not assigned_primary
                img.is_primary = wants_primary
                if wants_primary:
                    assigned_primary = True
            img.save()

    for idx, item in enumerate(new_items):
        file_key = item.get("file_key")
        uploaded_file = request.FILES.get(file_key) if file_key else None
        external_url = _validate_external_url(item.get("external_url"))
        if not uploaded_file and not external_url:
            raise ValidationError(
                {"images": "Each new product photo requires an image file or external URL."}
            )

        color_id = _map_id(item.get("color_id") or item.get("color"), color_map)
        wants_primary = bool(item.get("is_primary")) and not assigned_primary
        if wants_primary:
            assigned_primary = True

        img = models.ProductImage(
            product=product,
            color_id=color_id,
            alt_text=str(item.get("alt_text") or product.name)[:255],
            is_primary=wants_primary,
            sort_order=max(0, int(item.get("sort_order") if item.get("sort_order") is not None else idx)),
        )
        img.image_url = uploaded_file if uploaded_file is not None else external_url
        img.save()

    if product.images.exists() and not product.images.filter(is_primary=True).exists():
        first_img = product.images.order_by("sort_order").first()
        if first_img is not None:
            first_img.is_primary = True
            first_img.save()


def _parse_optional_decimal(raw_val):
    if raw_val in (None, ""):
        return None
    return raw_val


def _apply_variants(product, payload, color_map, size_map):
    deleted_ids = payload.get("deleted_variant_ids") or []
    if deleted_ids:
        models.ProductVariant.objects.filter(product=product, id__in=deleted_ids).delete()

    update_items = payload.get("update_variants") or []
    if update_items:
        existing_map = {
            str(v.id): v
            for v in models.ProductVariant.objects.filter(
                product=product,
                id__in=[item.get("id") for item in update_items if item.get("id")],
            )
        }
        for item in update_items:
            variant = existing_map.get(str(item.get("id")))
            if variant is None:
                continue
            if "stock" in item and item["stock"] is not None:
                variant.stock = max(0, int(item["stock"]))
            if "price_override" in item:
                variant.price_override = _parse_optional_decimal(item["price_override"])
            if "is_active" in item:
                variant.is_active = bool(item["is_active"])
            variant.save()

    new_items = payload.get("new_variants")
    if new_items is None:
        new_items = payload.get("variants") or []
    if not new_items:
        return

    existing_by_combo = {
        (str(v.color_id), str(v.size_id)): v
        for v in models.ProductVariant.objects.filter(product=product)
    }
    seen_skus = set()

    for item in new_items:
        color_id = _map_id(item.get("color_id") or item.get("color"), color_map)
        size_id = _map_id(item.get("size_id") or item.get("size"), size_map)
        if not color_id or not size_id:
            raise ValidationError({"variants": "Each variant requires both a color and a size."})

        combo = (str(color_id), str(size_id))
        stock = max(0, int(item.get("stock") if item.get("stock") is not None else 0))
        price_override = _parse_optional_decimal(item.get("price_override"))
        is_active = bool(item.get("is_active", True))

        if combo in existing_by_combo:
            existing_var = existing_by_combo[combo]
            existing_var.stock = stock
            existing_var.price_override = price_override
            existing_var.is_active = is_active
            existing_var.save()
            continue

        if not models.Color.objects.filter(id=color_id).exists():
            raise ValidationError({"variants": "Selected variant color does not exist."})
        if not models.Size.objects.filter(id=size_id).exists():
            raise ValidationError({"variants": "Selected variant size does not exist."})

        sku = _generate_unique_sku(product, item.get("sku"), seen_skus)
        created = models.ProductVariant.objects.create(
            product=product,
            color_id=color_id,
            size_id=size_id,
            sku=sku,
            price_override=price_override,
            stock=stock,
            is_active=is_active,
        )
        existing_by_combo[combo] = created


def execute_product_publish(request, queryset, instance=None):
    """
    Atomically create or update a Product along with drafted taxonomy, color-linked
    ProductImages (uploaded files or external URLs), and ProductVariants in one request.
    """
    payload = _parse_publish_payload(request)
    is_create = instance is None

    with transaction.atomic():
        cat_map, color_map, size_map = _resolve_draft_taxonomy(payload)

        product_data = dict(payload.get("product") or {})
        if "category" in product_data:
            product_data["category"] = _map_id(product_data["category"], cat_map)

        if is_create:
            write_ser = serializers.ProductWriteSerializer(data=product_data)
        else:
            write_ser = serializers.ProductWriteSerializer(
                instance, data=product_data, partial=True
            )
        write_ser.is_valid(raise_exception=True)
        product = write_ser.save()

        _apply_images(request, product, payload, color_map)
        _apply_variants(product, payload, color_map, size_map)

    prefetched = queryset.get(pk=product.pk)
    return {
        "product": serializers.ProductDetailSerializer(prefetched).data,
        "categories": serializers.CategorySerializer(
            models.Category.objects.prefetch_related("subcategories").order_by("name"),
            many=True,
        ).data,
        "colors": serializers.ColorSerializer(
            models.Color.objects.order_by("name"), many=True
        ).data,
        "sizes": serializers.SizeSerializer(
            models.Size.objects.order_by("sort_order"), many=True
        ).data,
    }
