export const MARKETPLACE_META = [
  {
    id: "amazon",
    field: "amazon_url",
    label: "Amazon",
    cta: "Buy on Amazon",
    bg: "#232F3E",
    text: "#FFFFFF",
    border: "#232F3E",
    pillBg: "rgba(255, 153, 0, 0.14)",
    pillText: "#9A5B00",
    pillBorder: "rgba(255, 153, 0, 0.35)",
  },
  {
    id: "flipkart",
    field: "flipkart_url",
    label: "Flipkart",
    cta: "Buy on Flipkart",
    bg: "#1F57C3",
    text: "#FFFFFF",
    border: "#1F57C3",
    pillBg: "rgba(31, 87, 195, 0.12)",
    pillText: "#1F57C3",
    pillBorder: "rgba(31, 87, 195, 0.32)",
  },
  {
    id: "myntra",
    field: "myntra_url",
    label: "Myntra",
    cta: "Buy on Myntra",
    bg: "#C8285F",
    text: "#FFFFFF",
    border: "#C8285F",
    pillBg: "rgba(200, 40, 95, 0.12)",
    pillText: "#B31E52",
    pillBorder: "rgba(200, 40, 95, 0.3)",
  },
];

/**
 * Validate external marketplace links to allow only http/https redirects.
 */
export function sanitizeExternalUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Return configured and valid marketplace actions for a given product.
 */
export function getProductMarketplaces(product) {
  if (!product) return [];
  return MARKETPLACE_META.map((item) => {
    const url = sanitizeExternalUrl(product[item.field]);
    return url ? { ...item, url } : null;
  }).filter(Boolean);
}

/**
 * Return the single primary purchase redirect link provided for a product.
 */
export function getPrimaryMarketplace(product) {
  return getProductMarketplaces(product)[0] || null;
}
