from decimal import Decimal
from pathlib import Path
from urllib.parse import quote_plus
from django.core.files import File
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify
from store.models import (
    Announcement,
    Category,
    Color,
    Product,
    ProductImage,
    ProductVariant,
    ShowcaseSettings,
    Size,
)


CATEGORIES_DATA = [
    {"name": "Structured Totes", "slug": "structured-totes"},
    {"name": "Crossbody & Saddle", "slug": "crossbody-saddle"},
    {"name": "Top-Handle Satchels", "slug": "top-handle-satchels"},
    {"name": "European Goose Down", "slug": "european-goose-down"},
    {"name": "Washed Linen & Down-Alt", "slug": "washed-linen"},
    {"name": "Cotton Sateen Baffle", "slug": "cotton-sateen"},
]

COLORS_DATA = [
    ("Warm Cognac", "#9A5B36"),
    ("Dark Espresso", "#3B271E"),
    ("Alabaster Ivory", "#F4EFE6"),
    ("Obsidian Black", "#1E1D1B"),
    ("Olive Sage", "#747F6D"),
    ("Chalk Ivory", "#EDE7DC"),
    ("Warm Sand", "#C5B49F"),
    ("Slate Charcoal", "#3B3C3E"),
]

SIZES_DATA = [
    ("Small", 1),
    ("Medium", 2),
    ("Large", 3),
    ("Full", 4),
    ("Queen", 5),
    ("King", 6),
]

ANNOUNCEMENTS_DATA = [
    "Complimentary White-Glove Delivery Over ₹4,999",
    "Florentine Vegetable-Tanned Handbags",
    "750-Fill Power RDS European Goose Down Comforters",
    "30-Night Cloud Sleep Trial",
]

PRODUCTS_DATA = [
    {
        "name": "Le Grand Solis Structured Tote",
        "slug": "le-grand-solis-tote",
        "product_type": Product.ProductType.HANDBAG,
        "category_slug": "structured-totes",
        "description": (
            "Hand-stitched in Florence from full-grain vegetable-tanned calfskin. "
            "Designed with architectural gussets, suede-lined interior compartments, "
            "and custom brushed brass feet for effortless poise from studio to gallery."
        ),
        "material": "Full-Grain Italian Calfskin Leather",
        "care_instructions": "Condition twice yearly with neutral beeswax balm. Store in breathable cotton dust bag.",
        "base_price": Decimal("485.00"),
        "dimensions": '14.5" W × 11" H × 5.5" D · 9.5" Handle Drop',
        "closure_type": "Concealed Magnetic Snap",
        "fill_material": "",
        "warmth_rating": "",
        "thread_count": None,
        "is_featured": True,
        "showcase_order": 1,
        "image_filename": "bag-tote-cognac.jpg",
        "image_alt": "Le Grand Solis Tote in Cognac",
        "variants": [
            {"sku": "MV-TOTE-COG-M", "color": "Warm Cognac", "size": "Medium", "price_override": None, "stock": 9},
            {"sku": "MV-TOTE-ESP-L", "color": "Dark Espresso", "size": "Large", "price_override": Decimal("540.00"), "stock": 5},
        ],
    },
    {
        "name": "Nuage 750-Fill Goose Down Comforter",
        "slug": "nuage-750-goose-down-comforter",
        "product_type": Product.ProductType.COMFORTER,
        "category_slug": "european-goose-down",
        "description": (
            "Weightless loft meets breathable four-season comfort. Crafted with RDS-certified white goose down "
            "inside a double-needle baffle-box 450-thread-count Austrian cotton batiste shell that eliminates cold spots."
        ),
        "material": "100% Austrian Cotton Batiste Shell",
        "care_instructions": "Machine wash cold on delicate cycle with mild down detergent. Tumble dry low with wool dryer balls.",
        "base_price": Decimal("390.00"),
        "dimensions": "",
        "closure_type": "",
        "fill_material": "750 Fill Power RDS European White Goose Down",
        "warmth_rating": "All-Season",
        "thread_count": 450,
        "is_featured": True,
        "showcase_order": 2,
        "image_filename": "comforter-ivory-down.jpg",
        "image_alt": "Nuage Ivory Goose Down Comforter",
        "variants": [
            {"sku": "MV-CMF-IVR-Q", "color": "Alabaster Ivory", "size": "Queen", "price_override": None, "stock": 14},
            {"sku": "MV-CMF-IVR-K", "color": "Alabaster Ivory", "size": "King", "price_override": Decimal("450.00"), "stock": 8},
        ],
    },
    {
        "name": "Atelier Half-Moon Crossbody",
        "slug": "atelier-half-moon-crossbody",
        "product_type": Product.ProductType.HANDBAG,
        "category_slug": "crossbody-saddle",
        "description": (
            "Sculpted curved silhouette crafted in supple pebble-grained leather with an adjustable buckled strap "
            "and signature architectural gold-plated turn-lock clasp."
        ),
        "material": "Pebbled French Calfskin Leather",
        "care_instructions": "Wipe with a soft dry microfiber cloth after wear. Keep away from prolonged direct heat.",
        "base_price": Decimal("365.00"),
        "dimensions": '9.5" W × 6.8" H × 3.2" D · 21" Adjustable Strap',
        "closure_type": "Brushed Brass Turn-Lock",
        "fill_material": "",
        "warmth_rating": "",
        "thread_count": None,
        "is_featured": True,
        "showcase_order": 3,
        "image_filename": "bag-crossbody-espresso.jpg",
        "image_alt": "Atelier Half-Moon Crossbody in Espresso",
        "variants": [
            {"sku": "MV-CB-ESP-S", "color": "Dark Espresso", "size": "Small", "price_override": None, "stock": 11},
            {"sku": "MV-CB-OBS-S", "color": "Obsidian Black", "size": "Small", "price_override": None, "stock": 7},
        ],
    },
    {
        "name": "Linen Cloud Botanical Comforter",
        "slug": "linen-cloud-botanical-comforter",
        "product_type": Product.ProductType.COMFORTER,
        "category_slug": "washed-linen",
        "description": (
            "Stone-washed Belgian flax linen shell filled with airy, hypoallergenic PrimaLoft-grade microfiber clusters. "
            "Naturally thermoregulating for warm sleepers and effortlessly relaxed bedrooms."
        ),
        "material": "100% Belgian Flax Linen Shell",
        "care_instructions": "Machine wash cool gentle cycle. Line dry or tumble dry low for natural lived-in softness.",
        "base_price": Decimal("320.00"),
        "dimensions": "",
        "closure_type": "",
        "fill_material": "320 GSM Hypoallergenic Cloud Microfiber",
        "warmth_rating": "Lightweight / Summer",
        "thread_count": 300,
        "is_featured": False,
        "showcase_order": 4,
        "image_filename": "comforter-sage-linen.jpg",
        "image_alt": "Linen Cloud Comforter in Sage",
        "variants": [
            {"sku": "MV-LIN-SGE-F", "color": "Olive Sage", "size": "Full", "price_override": None, "stock": 6},
            {"sku": "MV-LIN-SGE-Q", "color": "Olive Sage", "size": "Queen", "price_override": Decimal("345.00"), "stock": 10},
            {"sku": "MV-LIN-SGE-K", "color": "Olive Sage", "size": "King", "price_override": Decimal("395.00"), "stock": 4},
        ],
    },
    {
        "name": "Palais Top-Handle Satchel",
        "slug": "palais-top-handle-satchel",
        "product_type": Product.ProductType.HANDBAG,
        "category_slug": "top-handle-satchels",
        "description": (
            "Timeless trapezoid proportions with hand-painted edge glazing, structured rolled leather top handles, "
            "and an interior zip pocket sized for daily essentials."
        ),
        "material": "Grained Box Calfskin Leather",
        "care_instructions": "Avoid moisture exposure; blot immediately if damp and store upright stuffed with acid-free tissue.",
        "base_price": Decimal("520.00"),
        "dimensions": '11.8" W × 8.5" H × 4.8" D · 4.5" Handle Drop',
        "closure_type": "Dual Zip Top Closure",
        "fill_material": "",
        "warmth_rating": "",
        "thread_count": None,
        "is_featured": False,
        "showcase_order": 5,
        "image_filename": "bag-satchel-ivory.jpg",
        "image_alt": "Palais Top-Handle Satchel in Cream Ivory",
        "variants": [
            {"sku": "MV-SAT-IVR-M", "color": "Chalk Ivory", "size": "Medium", "price_override": None, "stock": 5},
            {"sku": "MV-SAT-TAU-M", "color": "Warm Sand", "size": "Medium", "price_override": None, "stock": 8},
        ],
    },
    {
        "name": "Nocturne 600TC Sateen Winter Comforter",
        "slug": "nocturne-600tc-sateen-comforter",
        "product_type": Product.ProductType.COMFORTER,
        "category_slug": "cotton-sateen",
        "description": (
            "Silky luminous 600-thread-count long-staple Egyptian cotton sateen enveloping high-loft winter warmth. "
            "Tailored with piped borders and corner anchor loops."
        ),
        "material": "600TC Long-Staple Egyptian Cotton Sateen",
        "care_instructions": "Dry clean recommended or large-capacity front-load cold wash on gentle setting.",
        "base_price": Decimal("440.00"),
        "dimensions": "",
        "closure_type": "",
        "fill_material": "800 Fill Power Winter-Weight Goose Down",
        "warmth_rating": "Heavyweight / Winter",
        "thread_count": 600,
        "is_featured": False,
        "showcase_order": 6,
        "image_filename": "comforter-charcoal-sateen.jpg",
        "image_alt": "Nocturne Charcoal Sateen Comforter",
        "variants": [
            {"sku": "MV-SAT-CHR-Q", "color": "Slate Charcoal", "size": "Queen", "price_override": None, "stock": 9},
            {"sku": "MV-SAT-CHR-K", "color": "Slate Charcoal", "size": "King", "price_override": Decimal("495.00"), "stock": 6},
        ],
    },
]


class Command(BaseCommand):
    help = "Seed initial handbags, comforters, categories, announcements, showcase settings, variants, and product images."

    def handle(self, *args, **options):
        repo_root = Path(__file__).resolve().parents[4]
        images_dir = repo_root / "frontend" / "public" / "images"

        with transaction.atomic():
            ShowcaseSettings.get_solo()

            if not Announcement.objects.exists():
                for idx, text in enumerate(ANNOUNCEMENTS_DATA):
                    Announcement.objects.create(text=text, sort_order=idx, is_active=True)

            category_map = {}
            for cat in CATEGORIES_DATA:
                obj, _ = Category.objects.get_or_create(
                    slug=cat["slug"], defaults={"name": cat["name"]}
                )
                category_map[cat["slug"]] = obj

            color_map = {}
            for name, hex_code in COLORS_DATA:
                obj, _ = Color.objects.get_or_create(
                    name=name, defaults={"hex_code": hex_code}
                )
                color_map[name] = obj

            size_map = {}
            for name, order in SIZES_DATA:
                obj, _ = Size.objects.get_or_create(
                    name=name, defaults={"sort_order": order}
                )
                size_map[name] = obj

            for item in PRODUCTS_DATA:
                existing = Product.objects.filter(slug=item["slug"]).first()
                query = quote_plus(f"Zylnora {item['name']}")
                amazon_url = (
                    existing.amazon_url
                    if existing and existing.amazon_url
                    else item.get("amazon_url", f"https://www.amazon.in/s?k={query}")
                )
                flipkart_url = (
                    existing.flipkart_url
                    if existing and existing.flipkart_url
                    else item.get("flipkart_url", f"https://www.flipkart.com/search?q={query}")
                )
                myntra_url = (
                    existing.myntra_url
                    if existing and existing.myntra_url
                    else item.get("myntra_url", f"https://www.myntra.com/{slugify(item['name'])}")
                )

                product, created = Product.objects.update_or_create(
                    slug=item["slug"],
                    defaults={
                        "name": item["name"],
                        "product_type": item["product_type"],
                        "category": category_map[item["category_slug"]],
                        "description": item["description"],
                        "material": item["material"],
                        "care_instructions": item["care_instructions"],
                        "base_price": item["base_price"],
                        "dimensions": item["dimensions"],
                        "closure_type": item["closure_type"],
                        "fill_material": item["fill_material"],
                        "warmth_rating": item["warmth_rating"],
                        "thread_count": item["thread_count"],
                        "is_active": True,
                        "is_featured": item.get("is_featured", False),
                        "showcase_order": item.get("showcase_order", 0),
                        "amazon_url": amazon_url,
                        "flipkart_url": flipkart_url,
                        "myntra_url": myntra_url,
                    },
                )

                for v in item["variants"]:
                    ProductVariant.objects.update_or_create(
                        sku=v["sku"],
                        defaults={
                            "product": product,
                            "color": color_map[v["color"]],
                            "size": size_map[v["size"]],
                            "price_override": v["price_override"],
                            "stock": v["stock"],
                            "is_active": True,
                        },
                    )

                if not product.images.exists():
                    img_path = images_dir / item["image_filename"]
                    img_obj = ProductImage(
                        product=product,
                        alt_text=item["image_alt"],
                        is_primary=True,
                        sort_order=0,
                    )
                    if img_path.exists():
                        with open(img_path, "rb") as f:
                            img_obj.image_url.save(item["image_filename"], File(f), save=True)
                    else:
                        img_obj.image_url = f"/images/{item['image_filename']}"
                        img_obj.save()

                action = "Created" if created else "Updated"
                self.stdout.write(self.style.SUCCESS(f"{action} product: {product.name}"))

        self.stdout.write(self.style.SUCCESS("Store seed completed successfully."))
