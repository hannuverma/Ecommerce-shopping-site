import json
import tempfile
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase
from rest_framework.throttling import AnonRateThrottle
from store.models import Announcement, Category, Color, ProductImage, ProductVariant, Size

User = get_user_model()

LOCAL_MEDIA_STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}


LOCAL_TEST_CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "KEY_PREFIX": "zylnora-test",
    }
}


@override_settings(CACHES=LOCAL_TEST_CACHES)
class StoreAdminAPITests(APITestCase):
    def setUp(self):
        cache.clear()
        self.owner = User.objects.create_superuser(
            email="owner@zylnora.com",
            username="ZylnoraOwner",
            password="StrongOwnerPass!2026",
        )
        self.shopper = User.objects.create_user(
            email="shopper@example.com",
            username="Shopper",
            password="ShopperPass!2026",
        )
        self.category = Category.objects.create(name="Structured Totes")
        self.color = Color.objects.create(name="Warm Cognac", hex_code="#9A5B36")
        self.size = Size.objects.create(name="Medium", sort_order=2)

    def tearDown(self):
        cache.clear()

    def test_httponly_cookie_login_refresh_and_logout(self):
        # Login sets HttpOnly cookies and omits tokens from JSON response body
        login_res = self.client.post(
            "/api/token/",
            {"email": "owner@zylnora.com", "password": "StrongOwnerPass!2026"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertTrue(login_res.data["authenticated"])
        self.assertTrue(login_res.data["user"]["is_staff"])
        self.assertNotIn("access", login_res.data)
        self.assertNotIn("refresh", login_res.data)
        self.assertIn("zylnora_access_token", login_res.cookies)
        self.assertTrue(login_res.cookies["zylnora_access_token"]["httponly"])
        self.assertIn("zylnora_refresh_token", login_res.cookies)
        self.assertTrue(login_res.cookies["zylnora_refresh_token"]["httponly"])

        # Cookie authenticates subsequent requests without Authorization header
        who_res = self.client.get("/users/whoami/")
        self.assertEqual(who_res.status_code, 200)
        self.assertEqual(who_res.data["email"], "owner@zylnora.com")
        self.assertTrue(who_res.data["is_staff"])
        self.assertEqual(who_res["Cache-Control"], "no-store")

        # Refresh works from cookie
        refresh_res = self.client.post("/api/token/refresh/", {}, format="json")
        self.assertEqual(refresh_res.status_code, 200)
        self.assertTrue(refresh_res.data["refreshed"])

        # Logout clears cookies cleanly
        logout_res = self.client.post("/users/logout/")
        self.assertEqual(logout_res.status_code, 200)
        self.assertEqual(logout_res.cookies["zylnora_access_token"].value, "")

    def test_whoami_returns_staff_flag(self):
        self.client.force_authenticate(user=self.owner)
        res = self.client.get("/users/whoami/")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["is_staff"])

        self.client.force_authenticate(user=self.shopper)
        res2 = self.client.get("/users/whoami/")
        self.assertEqual(res2.status_code, 200)
        self.assertFalse(res2.data["is_staff"])

    def test_non_staff_blocked_from_admin_mutations(self):
        self.client.force_authenticate(user=self.shopper)
        res1 = self.client.post("/store/announcements/", {"text": "Free Bags"})
        self.assertEqual(res1.status_code, 403)

        res2 = self.client.patch(
            "/store/showcase-settings/", {"showcase_heading": "Hacked"}
        )
        self.assertEqual(res2.status_code, 403)

    @override_settings(STORAGES=LOCAL_MEDIA_STORAGES)
    def test_owner_crud_product_variant_image_and_showcase(self):
        self.client.force_authenticate(user=self.owner)

        res = self.client.post(
            "/store/products/",
            {
                "name": "Zylnora Mini Tote",
                "product_type": "HANDBAG",
                "category": str(self.category.id),
                "base_price": "425.00",
                "material": "Florentine Leather",
                "dimensions": '10" W x 8" H',
                "closure_type": "Brass Snap",
                "is_active": True,
                "is_featured": True,
                "showcase_order": 1,
                "amazon_url": "https://www.amazon.in/dp/B0ZYLNORA01",
                "flipkart_url": "https://www.flipkart.com/zylnora-mini-tote/p/itm123",
                "myntra_url": "https://www.myntra.com/handbags/zylnora/mini-tote/123/buy",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["amazon_url"], "https://www.amazon.in/dp/B0ZYLNORA01")
        self.assertEqual(res.data["flipkart_url"], "https://www.flipkart.com/zylnora-mini-tote/p/itm123")
        self.assertEqual(res.data["myntra_url"], "https://www.myntra.com/handbags/zylnora/mini-tote/123/buy")
        product_id = res.data["id"]

        var_res = self.client.post(
            "/store/variants/",
            {
                "product": product_id,
                "color": str(self.color.id),
                "size": str(self.size.id),
                "sku": "ZY-MINI-01",
                "stock": 7,
            },
            format="json",
        )
        self.assertEqual(var_res.status_code, 201)

        img_res = self.client.post(
            "/store/images/",
            {
                "product": product_id,
                "external_url": "/images/bag-tote-cognac.jpg",
                "alt_text": "Mini Tote",
                "is_primary": True,
            },
            format="json",
        )
        self.assertEqual(img_res.status_code, 201)
        self.assertEqual(img_res.data["image_url"], "/images/bag-tote-cognac.jpg")

        self.client.force_authenticate(user=None)
        showcase_res = self.client.get("/store/products/showcase/")
        self.assertEqual(showcase_res.status_code, 200)
        self.assertEqual(len(showcase_res.data), 1)
        self.assertEqual(showcase_res.data[0]["primary_image"], "/images/bag-tote-cognac.jpg")
        self.assertEqual(showcase_res.data[0]["amazon_url"], "https://www.amazon.in/dp/B0ZYLNORA01")
        self.assertEqual(showcase_res.data[0]["flipkart_url"], "https://www.flipkart.com/zylnora-mini-tote/p/itm123")
        self.assertEqual(showcase_res.data[0]["myntra_url"], "https://www.myntra.com/handbags/zylnora/mini-tote/123/buy")

        self.client.force_authenticate(user=self.owner)
        del_cat = self.client.delete(f"/store/categories/{self.category.id}/")
        self.assertEqual(del_cat.status_code, 400)

        gif_bytes = (
            b"GIF87a\x01\x00\x01\x00\x80\x01\x00\x00\x00\x00ccc,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;"
        )
        uploaded = SimpleUploadedFile("mini.gif", gif_bytes, content_type="image/gif")
        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(
                STORAGES={
                    "default": {
                        "BACKEND": "django.core.files.storage.FileSystemStorage",
                        "OPTIONS": {"location": tmpdir},
                    },
                    "staticfiles": LOCAL_MEDIA_STORAGES["staticfiles"],
                }
            ):
                upload_res = self.client.post(
                    "/store/images/",
                    {
                        "product": product_id,
                        "image_url": uploaded,
                        "alt_text": "Uploaded Bag Photo",
                        "is_primary": "true",
                    },
                    format="multipart",
                )
        self.assertEqual(upload_res.status_code, 201)
        self.assertIn("mini", upload_res.data["image_url"])

    def test_announcements_and_showcase_settings_crud(self):
        self.client.force_authenticate(user=self.owner)

        a1 = self.client.post(
            "/store/announcements/",
            {"text": "Complimentary Delivery", "is_active": True, "sort_order": 0},
            format="json",
        )
        self.assertEqual(a1.status_code, 201)

        a2 = self.client.post(
            "/store/announcements/",
            {"text": "Hidden Promo", "is_active": False, "sort_order": 1},
            format="json",
        )
        self.assertEqual(a2.status_code, 201)

        patch_res = self.client.patch(
            "/store/showcase-settings/",
            {
                "announcement_enabled": True,
                "showcase_heading": "Winter Curated Icons",
                "hero_pairing_title": "Solis & Nocturne Set",
            },
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data["showcase_heading"], "Winter Curated Icons")

        self.client.force_authenticate(user=None)
        pub_ann = self.client.get("/store/announcements/")
        self.assertEqual(pub_ann.status_code, 200)
        self.assertEqual(len(pub_ann.data), 1)
        self.assertEqual(pub_ann.data[0]["text"], "Complimentary Delivery")

        pub_set = self.client.get("/store/showcase-settings/")
        self.assertEqual(pub_set.status_code, 200)
        self.assertEqual(pub_set.data["hero_pairing_title"], "Solis & Nocturne Set")

    def test_store_caching_hit_miss_bypass_and_signal_invalidation(self):
        self.client.force_authenticate(user=self.owner)
        create_res = self.client.post(
            "/store/products/",
            {
                "name": "Zylnora Down Throw",
                "product_type": "COMFORTER",
                "category": str(self.category.id),
                "base_price": "310.00",
                "is_active": True,
                "is_featured": False,
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        pid = create_res.data["id"]

        # Staff reads bypass cache and return Cache-Control: no-store
        staff_res = self.client.get("/store/products/")
        self.assertEqual(staff_res.status_code, 200)
        self.assertEqual(staff_res["X-Cache"], "BYPASS")
        self.assertEqual(staff_res["Cache-Control"], "no-store")

        # Anonymous storefront requests populate cache then serve HIT with 0 DB queries
        self.client.force_authenticate(user=None)
        first_pub = self.client.get("/store/products/")
        self.assertEqual(first_pub.status_code, 200)
        self.assertEqual(first_pub["X-Cache"], "MISS")

        with self.assertNumQueries(0):
            second_pub = self.client.get("/store/products/")
        self.assertEqual(second_pub.status_code, 200)
        self.assertEqual(second_pub["X-Cache"], "HIT")
        self.assertEqual(second_pub.data[0]["name"], "Zylnora Down Throw")

        # Mutation bumps version automatically via signal -> next GET misses and reflects fresh value
        self.client.force_authenticate(user=self.owner)
        self.client.patch(
            f"/store/products/{pid}/",
            {"name": "Zylnora Alpine Down Throw"},
            format="json",
        )

        self.client.force_authenticate(user=None)
        after_edit = self.client.get("/store/products/")
        self.assertEqual(after_edit.status_code, 200)
        self.assertEqual(after_edit["X-Cache"], "MISS")
        self.assertEqual(after_edit.data[0]["name"], "Zylnora Alpine Down Throw")

    def test_auth_and_anon_rate_limiting(self):
        # Verify production login throttle (10/min) rejects the 11th request with 429
        cache.clear()
        for _ in range(10):
            r = self.client.post(
                "/api/token/",
                {"email": "owner@zylnora.com", "password": "wrong-password"},
                format="json",
            )
            self.assertEqual(r.status_code, 401)

        throttled_login = self.client.post(
            "/api/token/",
            {"email": "owner@zylnora.com", "password": "wrong-password"},
            format="json",
        )
        self.assertEqual(throttled_login.status_code, 429)

        # Verify AnonRateThrottle triggers 429 on repeated public endpoint bursts
        cache.clear()
        with patch.object(
            AnonRateThrottle,
            "THROTTLE_RATES",
            {"anon": "2/min", "user": "300/min"},
        ):
            for _ in range(2):
                r = self.client.get("/store/categories/")
                self.assertEqual(r.status_code, 200)

            throttled_pub = self.client.get("/store/categories/")
            self.assertEqual(throttled_pub.status_code, 429)

    def test_register_routes_removed_and_owner_only_login(self):
        # Customer registration routes must not exist
        for reg_path in ("/users/register", "/users/register/"):
            res = self.client.post(
                reg_path,
                {"username": "Test", "email": "guest@example.com", "password": "Password123!"},
                format="json",
            )
            self.assertEqual(res.status_code, 404)

        # Non-staff user accounts are rejected from signing in via /api/token/
        shopper_login = self.client.post(
            "/api/token/",
            {"email": "shopper@example.com", "password": "ShopperPass!2026"},
            format="json",
        )
        self.assertEqual(shopper_login.status_code, 401)
        self.assertNotIn("zylnora_access_token", shopper_login.cookies)

    def test_product_rejects_unsafe_marketplace_urls(self):
        self.client.force_authenticate(user=self.owner)
        res = self.client.post(
            "/store/products/",
            {
                "name": "Unsafe Link Tote",
                "product_type": "HANDBAG",
                "category": str(self.category.id),
                "base_price": "200.00",
                "amazon_url": "javascript:alert(1)",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("amazon_url", res.data)

        long_amazon_url = (
            "https://www.amazon.in/Zylnora-Italian-Leather-Structured-Tote/dp/B0ZYLNORA1?"
            + "&".join(f"param_{i}={'x' * 40}" for i in range(18))
        )
        self.assertGreater(len(long_amazon_url), 800)
        long_res = self.client.post(
            "/store/products/",
            {
                "name": "Long URL Tote",
                "product_type": "HANDBAG",
                "category": str(self.category.id),
                "base_price": "2499.00",
                "amazon_url": long_amazon_url,
            },
            format="json",
        )
        self.assertEqual(long_res.status_code, 201)
        self.assertEqual(long_res.data["amazon_url"], long_amazon_url)

    def test_admin_bootstrap_cache_and_bulk_reorder(self):
        # Non-staff user is blocked from /store/admin/bootstrap/
        self.client.force_authenticate(user=self.shopper)
        forbidden = self.client.get("/store/admin/bootstrap/")
        self.assertEqual(forbidden.status_code, 403)

        self.client.force_authenticate(user=self.owner)
        p1_res = self.client.post(
            "/store/products/",
            {
                "name": "Zylnora Bag A",
                "product_type": "HANDBAG",
                "category": str(self.category.id),
                "base_price": "300.00",
                "is_featured": True,
                "showcase_order": 1,
            },
            format="json",
        )
        p2_res = self.client.post(
            "/store/products/",
            {
                "name": "Zylnora Bag B",
                "product_type": "HANDBAG",
                "category": str(self.category.id),
                "base_price": "320.00",
                "is_featured": True,
                "showcase_order": 2,
            },
            format="json",
        )
        p1_id = p1_res.data["id"]
        p2_id = p2_res.data["id"]

        a1 = Announcement.objects.create(text="First", sort_order=0, is_active=True)
        a2 = Announcement.objects.create(text="Second", sort_order=1, is_active=True)

        # First bootstrap call misses cache, populates Redis; second hits cache
        miss = self.client.get("/store/admin/bootstrap/")
        self.assertEqual(miss.status_code, 200)
        self.assertEqual(miss["X-Cache"], "MISS")
        self.assertEqual(miss["Cache-Control"], "no-store")
        self.assertEqual(len(miss.data["products"]), 2)
        self.assertEqual(len(miss.data["announcements"]), 2)
        self.assertIn("showcase_settings", miss.data)

        with self.assertNumQueries(0):
            hit = self.client.get("/store/admin/bootstrap/")
        self.assertEqual(hit.status_code, 200)
        self.assertEqual(hit["X-Cache"], "HIT")

        # Bulk reorder showcase and announcements in single requests, invalidating cache
        re_show = self.client.post(
            "/store/products/reorder-showcase/",
            {"ordered_ids": [p2_id, p1_id]},
            format="json",
        )
        self.assertEqual(re_show.status_code, 200)
        self.assertEqual(re_show.data["updated"], 2)

        re_ann = self.client.post(
            "/store/announcements/reorder/",
            {"ordered_ids": [str(a2.id), str(a1.id)]},
            format="json",
        )
        self.assertEqual(re_ann.status_code, 200)
        self.assertEqual(re_ann.data["updated"], 2)

        refreshed = self.client.get("/store/admin/bootstrap/")
        self.assertEqual(refreshed.status_code, 200)
        self.assertEqual(refreshed["X-Cache"], "MISS")
        self.assertEqual(refreshed.data["products"][0]["id"], p2_id)
        self.assertEqual(refreshed.data["announcements"][0]["id"], str(a2.id))

    def test_resilient_redis_cache_falls_back_cleanly(self):
        from backend.cache import ResilientRedisCache
        from redis.exceptions import MaxClientsReachedError

        c = ResilientRedisCache("redis://127.0.0.1:6379/0", {})
        with patch(
            "django.core.cache.backends.redis.RedisCacheClient.get",
            side_effect=MaxClientsReachedError("max number of clients reached"),
        ), patch(
            "django.core.cache.backends.redis.RedisCacheClient.set",
            side_effect=MaxClientsReachedError("max number of clients reached"),
        ):
            c.set("sample_key", {"ok": True}, timeout=60)
            self.assertEqual(c.get("sample_key"), {"ok": True})

    def test_cascade_delete_coalesces_cache_bump_to_once_per_request(self):
        self.client.force_authenticate(user=self.owner)
        p_res = self.client.post(
            "/store/products/",
            {
                "name": "Coalesce Delete Bag",
                "product_type": "HANDBAG",
                "category": str(self.category.id),
                "base_price": "250.00",
            },
            format="json",
        )
        pid = p_res.data["id"]
        ProductVariant.objects.create(
            product_id=pid,
            color=self.color,
            size=self.size,
            sku="CD-001",
            stock=2,
        )
        ProductImage.objects.create(
            product_id=pid,
            image_url="/images/bag-tote-cognac.jpg",
            is_primary=True,
        )

        with patch("store.cache_utils._flush_store_cache_version") as mock_flush:
            del_res = self.client.delete(f"/store/products/{pid}/")
            self.assertEqual(del_res.status_code, 204)
            mock_flush.assert_called_once()

    def test_color_linked_product_images_create_and_reassign(self):
        self.client.force_authenticate(user=self.owner)

        # Create a new swatch color cleanly via POST /store/colors/
        color_res = self.client.post(
            "/store/colors/",
            {"name": "Terracotta Rust", "hex_code": "#b55239"},
            format="json",
        )
        self.assertEqual(color_res.status_code, 201)
        new_color_id = str(color_res.data["id"])

        p_res = self.client.post(
            "/store/products/",
            {
                "name": "Dual Swatch Tote",
                "product_type": "HANDBAG",
                "category": str(self.category.id),
                "base_price": "1999.00",
            },
            format="json",
        )
        self.assertEqual(p_res.status_code, 201)
        pid = p_res.data["id"]

        img1_res = self.client.post(
            "/store/images/",
            {
                "product": pid,
                "color": str(self.color.id),
                "external_url": "https://example.com/tote-default.jpg",
                "alt_text": "Default Color",
                "is_primary": True,
            },
            format="json",
        )
        self.assertEqual(img1_res.status_code, 201)
        self.assertEqual(str(img1_res.data["color"]), str(self.color.id))
        self.assertEqual(img1_res.data["color_name"], self.color.name)
        self.assertEqual(img1_res.data["color_hex"], self.color.hex_code)

        img2_res = self.client.post(
            "/store/images/",
            {
                "product": pid,
                "color": new_color_id,
                "external_url": "https://example.com/tote-terracotta.jpg",
                "alt_text": "Terracotta View",
                "is_primary": False,
            },
            format="json",
        )
        self.assertEqual(img2_res.status_code, 201)
        self.assertEqual(str(img2_res.data["color"]), new_color_id)
        self.assertEqual(img2_res.data["color_name"], "Terracotta Rust")
        self.assertEqual(img2_res.data["color_hex"], "#b55239")

        img2_id = img2_res.data["id"]

        # Re-assign image color -> another color -> unlinked (None) -> back
        patch_a = self.client.patch(
            f"/store/images/{img2_id}/",
            {"color": str(self.color.id)},
            format="json",
        )
        self.assertEqual(patch_a.status_code, 200)
        self.assertEqual(str(patch_a.data["color"]), str(self.color.id))
        self.assertEqual(patch_a.data["color_name"], self.color.name)
        self.assertEqual(patch_a.data["color_hex"], self.color.hex_code)

        patch_clear = self.client.patch(
            f"/store/images/{img2_id}/",
            {"color": None},
            format="json",
        )
        self.assertEqual(patch_clear.status_code, 200)
        self.assertIsNone(patch_clear.data["color"])
        self.assertIsNone(patch_clear.data["color_name"])
        self.assertIsNone(patch_clear.data["color_hex"])

        patch_b = self.client.patch(
            f"/store/images/{img2_id}/",
            {"color": new_color_id},
            format="json",
        )
        self.assertEqual(patch_b.status_code, 200)

        detail_res = self.client.get(f"/store/products/{pid}/")
        self.assertEqual(detail_res.status_code, 200)
        images = detail_res.data["images"]
        self.assertEqual(len(images), 2)
        by_id = {str(item["id"]): item for item in images}
        self.assertEqual(by_id[str(img1_res.data["id"])]["color_name"], self.color.name)
        self.assertEqual(by_id[str(img2_id)]["color_name"], "Terracotta Rust")
        self.assertEqual(by_id[str(img2_id)]["color_hex"], "#b55239")

    def test_atomic_product_publish_create_and_update(self):
        self.client.force_authenticate(user=self.shopper)
        forbidden_res = self.client.post(
            "/store/products/publish/",
            {"payload": json.dumps({"product": {"name": "Blocked"}})},
            format="multipart",
        )
        self.assertEqual(forbidden_res.status_code, 403)

        self.client.force_authenticate(user=self.owner)
        tiny_gif = (
            b"GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!"
            b"\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01"
            b"\x00\x00\x02\x02D\x01\x00;"
        )
        upload = SimpleUploadedFile("sage-bag.gif", tiny_gif, content_type="image/gif")

        create_payload = {
            "draft_categories": [{"temp_id": "draft-cat-1", "name": "Draft Clutches"}],
            "draft_colors": [
                {"temp_id": "draft-color-1", "name": "Olive Sage", "hex_code": "#6e7f68"}
            ],
            "draft_sizes": [{"temp_id": "draft-size-1", "name": "Petit", "sort_order": 5}],
            "product": {
                "name": "Atomic Atelier Bag",
                "product_type": "HANDBAG",
                "category": "draft-cat-1",
                "base_price": "1899.00",
                "amazon_url": "https://www.amazon.in/dp/B0ATOMIC01",
            },
            "images": [
                {
                    "file_key": "image_file_0",
                    "color_id": "draft-color-1",
                    "alt_text": "Sage View",
                    "is_primary": True,
                    "sort_order": 0,
                },
                {
                    "external_url": "/images/bag-tote-cognac.jpg",
                    "color_id": str(self.color.id),
                    "alt_text": "Cognac View",
                    "is_primary": False,
                    "sort_order": 1,
                },
            ],
            "variants": [
                {
                    "color_id": "draft-color-1",
                    "size_id": "draft-size-1",
                    "sku": "",
                    "stock": 8,
                },
                {
                    "color_id": str(self.color.id),
                    "size_id": str(self.size.id),
                    "sku": "ZYL-ATOM-COG",
                    "price_override": "2099.00",
                    "stock": 3,
                },
            ],
        }

        with tempfile.TemporaryDirectory() as tmp_dir:
            with override_settings(STORAGES=LOCAL_MEDIA_STORAGES, MEDIA_ROOT=tmp_dir):
                with patch("store.cache_utils._flush_store_cache_version") as mock_flush:
                    create_res = self.client.post(
                        "/store/products/publish/",
                        {
                            "payload": json.dumps(create_payload),
                            "image_file_0": upload,
                        },
                        format="multipart",
                    )
                    self.assertEqual(create_res.status_code, 201)
                    mock_flush.assert_called_once()

        product_data = create_res.data["product"]
        pid = product_data["id"]
        self.assertEqual(product_data["name"], "Atomic Atelier Bag")
        self.assertEqual(product_data["category"]["name"], "Draft Clutches")
        self.assertEqual(len(product_data["images"]), 2)
        self.assertEqual(len(product_data["variants"]), 2)

        sage_img = next(i for i in product_data["images"] if i["color_name"] == "Olive Sage")
        cog_img = next(i for i in product_data["images"] if i["color_name"] == self.color.name)
        self.assertTrue(sage_img["is_primary"])
        self.assertFalse(cog_img["is_primary"])
        self.assertEqual(sage_img["color_hex"], "#6e7f68")

        cog_var = next(v for v in product_data["variants"] if v["sku"] == "ZYL-ATOM-COG")
        sage_var = next(v for v in product_data["variants"] if v["sku"] != "ZYL-ATOM-COG")
        self.assertEqual(cog_var["effective_price"], "2099.00")

        # Update atomically via PATCH /store/products/{id}/publish/
        update_payload = {
            "product": {"name": "Atomic Atelier Bag v2", "base_price": "1950.00"},
            "deleted_image_ids": [str(sage_img["id"])],
            "update_images": [{"id": str(cog_img["id"]), "is_primary": True}],
            "new_images": [
                {
                    "external_url": "/images/bag-satchel-ivory.jpg",
                    "color_id": str(sage_img["color"]),
                    "alt_text": "Second Angle",
                    "is_primary": False,
                    "sort_order": 2,
                }
            ],
            "deleted_variant_ids": [str(cog_var["id"])],
            "update_variants": [{"id": str(sage_var["id"]), "stock": 14}],
            "new_variants": [
                {
                    "color_id": str(self.color.id),
                    "size_id": str(self.size.id),
                    "sku": "ZYL-ATOM-NEW",
                    "stock": 5,
                }
            ],
        }
        update_res = self.client.patch(
            f"/store/products/{pid}/publish/",
            {"payload": json.dumps(update_payload)},
            format="multipart",
        )
        self.assertEqual(update_res.status_code, 200)
        updated_product = update_res.data["product"]
        self.assertEqual(updated_product["name"], "Atomic Atelier Bag v2")
        self.assertEqual(updated_product["base_price"], "1950.00")
        self.assertEqual(len(updated_product["images"]), 2)
        self.assertTrue(
            next(i for i in updated_product["images"] if str(i["id"]) == str(cog_img["id"]))[
                "is_primary"
            ]
        )
        self.assertEqual(
            next(
                v for v in updated_product["variants"] if str(v["id"]) == str(sage_var["id"])
            )["stock"],
            14,
        )

    def test_atomic_product_publish_rolls_back_on_validation_error(self):
        self.client.force_authenticate(user=self.owner)
        bad_payload = {
            "draft_colors": [
                {"temp_id": "draft-c-bad", "name": "Must Rollback Color", "hex_code": "#111111"}
            ],
            "product": {
                "name": "Invalid Price Bag",
                "product_type": "HANDBAG",
                "category": str(self.category.id),
                "base_price": "-10.00",
            },
        }
        res = self.client.post(
            "/store/products/publish/",
            {"payload": json.dumps(bad_payload)},
            format="multipart",
        )
        self.assertEqual(res.status_code, 400)
        self.assertFalse(Color.objects.filter(name="Must Rollback Color").exists())

    def test_long_product_and_category_names_truncate_slug_within_50_chars(self):
        self.client.force_authenticate(user=self.owner)
        long_category = "Artisan Handcrafted Quilted Velvet And Full Grain Leather Handbags Collection"
        long_name = (
            "Zylnora Signature Structured Pebbled Italian Leather Tote Bag with "
            "Detachable Crossbody Strap and Brushed Brass Hardware"
        )

        for idx in range(2):
            res = self.client.post(
                "/store/products/publish/",
                {
                    "payload": json.dumps(
                        {
                            "draft_categories": [
                                {"temp_id": "draft-long-cat", "name": f"{long_category} {idx}"}
                            ],
                            "product": {
                                "name": long_name,
                                "product_type": "HANDBAG",
                                "category": "draft-long-cat",
                                "base_price": "2999.00",
                            },
                        }
                    )
                },
                format="multipart",
            )
            self.assertEqual(res.status_code, 201)
            product_data = res.data["product"]
            self.assertLessEqual(len(product_data["slug"]), 50)
            self.assertLessEqual(len(product_data["category"]["slug"]), 50)
