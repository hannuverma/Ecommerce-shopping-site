import { resolveImageUrl } from "../api/client";

function getFallbackUrl(product) {
  return product?.product_type === "COMFORTER"
    ? "/images/comforter-ivory-down.jpg"
    : "/images/bag-tote-cognac.jpg";
}

export function normalizeProductImages(product) {
  if (!product) return [];
  const rawImages = Array.isArray(product.images) ? product.images : [];
  const normalized = rawImages
    .map((img, idx) => {
      const url = resolveImageUrl(img.image_url);
      if (!url) return null;
      return {
        id: img.id || `${product.id}-img-${idx}`,
        url,
        alt: img.alt_text || product.name,
        colorId: img.color || null,
        colorName: img.color_name || null,
        colorHex: img.color_hex || null,
        isPrimary: Boolean(img.is_primary),
        sortOrder: Number.isFinite(img.sort_order) ? img.sort_order : idx,
      };
    })
    .filter(Boolean);

  normalized.sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return Number(b.isPrimary) - Number(a.isPrimary);
    return a.sortOrder - b.sortOrder;
  });

  return normalized;
}

/**
 * Amazon-style strict per-color gallery:
 * When the active color has photos linked to it, return ONLY those photos.
 * Falls back to unlinked photos first, and finally a single cover image.
 */
export function getImagesForColor(product, activeColorId = null) {
  if (!product) return [];
  const normalized = normalizeProductImages(product);

  if (normalized.length === 0) {
    const coverUrl = resolveImageUrl(product.primary_image) || getFallbackUrl(product);
    return [
      {
        id: `${product.id}-fallback`,
        url: coverUrl,
        alt: product.name,
        colorId: null,
        colorName: null,
        colorHex: null,
        isPrimary: true,
        sortOrder: 0,
      },
    ];
  }

  const targetColorId =
    typeof activeColorId === "object" && activeColorId !== null
      ? activeColorId.color_detail?.id || activeColorId.color?.id || activeColorId.color || null
      : activeColorId || null;

  if (targetColorId) {
    const colorMatched = normalized.filter((img) => img.colorId === targetColorId);
    if (colorMatched.length > 0) {
      return colorMatched;
    }

    const unlinked = normalized.filter((img) => !img.colorId);
    if (unlinked.length > 0) {
      return unlinked;
    }

    return [normalized[0]];
  }

  const unlinked = normalized.filter((img) => !img.colorId);
  return unlinked.length > 0 ? unlinked : normalized;
}

/**
 * Unique color swatches for a product (paired with that color's primary photo preview).
 */
export function getProductColorOptions(product) {
  if (!product) return [];
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const images = normalizeProductImages(product);
  const byId = new Map();

  const findColorThumb = (colorId) =>
    images.find((img) => img.colorId === colorId)?.url || null;

  if (variants.length > 0) {
    variants.forEach((v) => {
      const col = v.color_detail || (typeof v.color === "object" ? v.color : null);
      const id = col?.id || (typeof v.color === "string" ? v.color : null);
      const name = col?.name;
      if (!id || !name || byId.has(id)) return;
      byId.set(id, {
        id,
        name,
        hex: col?.hex_code || "#A66D4F",
        thumbUrl: findColorThumb(id),
      });
    });
    return Array.from(byId.values());
  }

  images.forEach((img) => {
    if (!img.colorId || byId.has(img.colorId)) return;
    byId.set(img.colorId, {
      id: img.colorId,
      name: img.colorName || "Swatch",
      hex: img.colorHex || "#A66D4F",
      thumbUrl: img.url,
    });
  });

  return Array.from(byId.values());
}

/**
 * Unique size options sorted by sort_order.
 */
export function getProductSizeOptions(product) {
  if (!product) return [];
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const byId = new Map();

  variants.forEach((v) => {
    const size = v.size_detail || (typeof v.size === "object" ? v.size : null);
    const id = size?.id || (typeof v.size === "string" ? v.size : null);
    const name = size?.name;
    if (!id || !name || byId.has(id)) return;
    byId.set(id, {
      id,
      name,
      sortOrder: Number.isFinite(size?.sort_order) ? size.sort_order : 0,
    });
  });

  return Array.from(byId.values()).sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Resolve the matching variant from active color + size selections.
 */
export function resolveActiveVariant(variants = [], selectedColorId = null, selectedSizeId = null) {
  if (!Array.isArray(variants) || variants.length === 0) return null;

  if (selectedColorId && selectedSizeId) {
    const exact = variants.find(
      (v) =>
        (v.color_detail?.id || v.color) === selectedColorId &&
        (v.size_detail?.id || v.size) === selectedSizeId
    );
    if (exact) return exact;
  }

  if (selectedColorId) {
    const byColor = variants.find(
      (v) => (v.color_detail?.id || v.color) === selectedColorId
    );
    if (byColor) return byColor;
  }

  if (selectedSizeId) {
    const bySize = variants.find(
      (v) => (v.size_detail?.id || v.size) === selectedSizeId
    );
    if (bySize) return bySize;
  }

  return variants[0] || null;
}
