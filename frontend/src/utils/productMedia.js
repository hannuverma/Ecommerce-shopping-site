import { resolveImageUrl } from "../api/client";

function getVariantColorId(variant) {
  if (!variant) return null;
  return variant.color_detail?.id || variant.color || null;
}

/**
 * Return resolved image objects for a product ordered with any color-matched
 * images first when an active variant/color is selected.
 */
export function getOrderedProductImages(product, activeVariant = null) {
  if (!product) return [];

  const fallbackUrl =
    product.product_type === "COMFORTER"
      ? "/images/comforter-ivory-down.jpg"
      : "/images/bag-tote-cognac.jpg";

  const rawImages = Array.isArray(product.images) ? product.images : [];
  const normalized = rawImages
    .map((img) => {
      const url = resolveImageUrl(img.image_url);
      if (!url) return null;
      return {
        id: img.id,
        url,
        alt: img.alt_text || product.name,
        colorId: img.color || null,
        colorName: img.color_name || null,
        colorHex: img.color_hex || null,
        isPrimary: Boolean(img.is_primary),
      };
    })
    .filter(Boolean);

  if (normalized.length === 0) {
    const primaryUrl = resolveImageUrl(product.primary_image) || fallbackUrl;
    return [
      {
        id: `${product.id}-fallback`,
        url: primaryUrl,
        alt: product.name,
        colorId: null,
        colorName: null,
        colorHex: null,
        isPrimary: true,
      },
    ];
  }

  const activeColorId = getVariantColorId(activeVariant);
  if (activeColorId) {
    const colorMatched = normalized.filter((img) => img.colorId === activeColorId);
    const remaining = normalized.filter((img) => img.colorId !== activeColorId);
    if (colorMatched.length > 0) {
      colorMatched.sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
      return [...colorMatched, ...remaining];
    }
  }

  const primary = normalized.filter((img) => img.isPrimary);
  const rest = normalized.filter((img) => !img.isPrimary);
  return [...primary, ...rest];
}
