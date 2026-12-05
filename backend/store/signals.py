from django.db.models.signals import post_delete, post_save
from .cache_utils import bump_store_cache_version
from .models import (
    Announcement,
    Category,
    Color,
    Product,
    ProductImage,
    ProductVariant,
    ShowcaseSettings,
    Size,
)

CACHED_MODELS = (
    Category,
    Product,
    Color,
    Size,
    ProductVariant,
    ProductImage,
    Announcement,
    ShowcaseSettings,
)


def _invalidate_store_cache(sender, **kwargs):
    bump_store_cache_version()


for _model in CACHED_MODELS:
    post_save.connect(
        _invalidate_store_cache,
        sender=_model,
        dispatch_uid=f"zylnora_cache_save_{_model.__name__}",
    )
    post_delete.connect(
        _invalidate_store_cache,
        sender=_model,
        dispatch_uid=f"zylnora_cache_delete_{_model.__name__}",
    )
