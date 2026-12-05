import logging
import time

from django.core.cache.backends.base import DEFAULT_TIMEOUT
from django.core.cache.backends.locmem import LocMemCache
from django.core.cache.backends.redis import RedisCache
from redis.exceptions import RedisError

logger = logging.getLogger(__name__)


class ResilientRedisCache(RedisCache):
    """
    Redis cache backend with tight connection limits and seamless in-memory
    fallback so transient Redis outages or MaxClients errors never 500 requests.
    """

    def __init__(self, server, params):
        cleaned_params = dict(params)
        options = dict(cleaned_params.get("OPTIONS") or {})
        self._cooldown_seconds = float(options.pop("fallback_cooldown", 15.0))
        cleaned_params["OPTIONS"] = options
        super().__init__(server, cleaned_params)
        self._fallback = LocMemCache("zylnora-redis-fallback", cleaned_params)
        self._cooldown_until = 0.0

    def _run_with_fallback(self, redis_op, fallback_op):
        if time.monotonic() < self._cooldown_until:
            return fallback_op()
        try:
            return redis_op()
        except (RedisError, OSError) as exc:
            self._cooldown_until = time.monotonic() + self._cooldown_seconds
            logger.warning("Redis unavailable (%s); using local cache fallback.", exc)
            return fallback_op()

    def add(self, key, value, timeout=DEFAULT_TIMEOUT, version=None):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).add(key, value, timeout, version),
            lambda: self._fallback.add(key, value, timeout, version),
        )

    def get(self, key, default=None, version=None):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).get(key, default, version),
            lambda: self._fallback.get(key, default, version),
        )

    def set(self, key, value, timeout=DEFAULT_TIMEOUT, version=None):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).set(key, value, timeout, version),
            lambda: self._fallback.set(key, value, timeout, version),
        )

    def touch(self, key, timeout=DEFAULT_TIMEOUT, version=None):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).touch(key, timeout, version),
            lambda: self._fallback.touch(key, timeout, version),
        )

    def delete(self, key, version=None):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).delete(key, version),
            lambda: self._fallback.delete(key, version),
        )

    def get_many(self, keys, version=None):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).get_many(keys, version),
            lambda: self._fallback.get_many(keys, version),
        )

    def has_key(self, key, version=None):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).has_key(key, version),
            lambda: self._fallback.has_key(key, version),
        )

    def incr(self, key, delta=1, version=None):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).incr(key, delta, version),
            lambda: self._fallback.incr(key, delta, version),
        )

    def set_many(self, data, timeout=DEFAULT_TIMEOUT, version=None):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).set_many(data, timeout, version),
            lambda: self._fallback.set_many(data, timeout, version),
        )

    def delete_many(self, keys, version=None):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).delete_many(keys, version),
            lambda: self._fallback.delete_many(keys, version),
        )

    def clear(self):
        return self._run_with_fallback(
            lambda: super(ResilientRedisCache, self).clear(),
            lambda: self._fallback.clear(),
        )
