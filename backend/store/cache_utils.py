import hashlib
from django.conf import settings
from django.core.cache import cache
from rest_framework.response import Response

VERSION_KEY = "store:cache:version"


def get_store_cache_version():
    """Return the active store cache generation counter."""
    version = cache.get(VERSION_KEY)
    if version is None:
        cache.add(VERSION_KEY, 1, timeout=None)
        version = cache.get(VERSION_KEY, 1)
    return version


def bump_store_cache_version(**kwargs):
    """Invalidate all cached public storefront responses atomically."""
    try:
        cache.incr(VERSION_KEY)
    except ValueError:
        cache.set(VERSION_KEY, 1, timeout=None)


def is_public_cacheable_request(request):
    """Cache only anonymous/non-staff public GET requests without admin flags."""
    if request.method != "GET":
        return False
    user = getattr(request, "user", None)
    if user and getattr(user, "is_authenticated", False) and getattr(user, "is_staff", False):
        return False
    params = getattr(request, "query_params", request.GET)
    if params.get("include_inactive") == "true" or params.get("all") == "true":
        return False
    return True


def build_store_cache_key(prefix, request):
    """Build a collision-free, Redis/Memcached-safe ASCII cache key."""
    version = get_store_cache_version()
    path_digest = hashlib.sha256(request.get_full_path().encode("utf-8")).hexdigest()[:24]
    return f"store:{prefix}:v{version}:{path_digest}"


def cached_public_response(prefix, request, producer, ttl=None):
    """
    Serve serialized JSON data from cache on public GET requests, setting X-Cache
    and Cache-Control headers. Never serves stale or staff-only data.
    """
    if not is_public_cacheable_request(request):
        response = producer()
        response["Cache-Control"] = "no-store"
        response["X-Cache"] = "BYPASS"
        return response

    cache_ttl = (
        ttl
        if ttl is not None
        else getattr(settings, "STORE_CACHE_TTL_CATALOG", 600)
    )
    key = build_store_cache_key(prefix, request)
    cached_payload = cache.get(key)
    if cached_payload is not None:
        resp = Response(cached_payload, status=200)
        resp["X-Cache"] = "HIT"
        resp["Cache-Control"] = "public, max-age=60"
        return resp

    response = producer()
    if response.status_code == 200:
        write_key = build_store_cache_key(prefix, request)
        cache.set(write_key, response.data, timeout=cache_ttl)
        response["X-Cache"] = "MISS"
        response["Cache-Control"] = "public, max-age=60"
    return response


class StorePublicCacheMixin:
    """Apply versioned public response caching to read-only list and retrieve actions."""

    cache_prefix = "resource"
    cache_ttl = None

    def list(self, request, *args, **kwargs):
        return cached_public_response(
            f"{self.cache_prefix}:list",
            request,
            lambda: super(StorePublicCacheMixin, self).list(request, *args, **kwargs),
            ttl=self.cache_ttl,
        )

    def retrieve(self, request, *args, **kwargs):
        return cached_public_response(
            f"{self.cache_prefix}:detail",
            request,
            lambda: super(StorePublicCacheMixin, self).retrieve(request, *args, **kwargs),
            ttl=self.cache_ttl,
        )
