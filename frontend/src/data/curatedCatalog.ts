import { storeApi } from "../api/client";

export interface CuratedCategory {
  id: string;
  name: string;
  slug: string;
  parent?: string | null;
  subcategories?: CuratedCategory[];
}

export interface CuratedProductImage {
  id: string;
  product?: string;
  color?: string | null;
  color_name?: string | null;
  color_hex?: string | null;
  image_url: string | null;
  alt_text: string;
  is_primary: boolean;
  sort_order?: number;
}

export interface CuratedProductVariant {
  id: string;
  product?: string;
  sku: string;
  color_detail: {
    id: string;
    name: string;
    hex_code: string;
  };
  size_detail: {
    id: string;
    name: string;
    sort_order: number;
  };
  price_override?: string | null;
  effective_price: string;
  stock: number;
  is_active: boolean;
}

export interface CuratedProduct {
  id: string;
  name: string;
  slug: string;
  product_type: "HANDBAG" | "COMFORTER" | string;
  product_type_display: string;
  category: CuratedCategory | null;
  description: string | null;
  material: string | null;
  care_instructions: string | null;
  base_price: string;
  dimensions: string | null;
  closure_type: string | null;
  fill_material: string | null;
  warmth_rating: string | null;
  thread_count: number | null;
  is_active: boolean;
  is_featured: boolean;
  showcase_order: number;
  amazon_url?: string | null;
  flipkart_url?: string | null;
  myntra_url?: string | null;
  primary_image: string | null;
  images: CuratedProductImage[];
  variants: CuratedProductVariant[];
}

export interface StoreAnnouncement {
  id: string;
  text: string;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
}

export interface ShowcaseSettings {
  announcement_enabled: boolean;
  hero_eyebrow: string;
  hero_pairing_label: string;
  hero_pairing_title: string;
  hero_pairing_subtitle: string;
  showcase_heading: string;
  showcase_subheading: string;
  updated_at?: string;
}

export const DEFAULT_SHOWCASE_SETTINGS: ShowcaseSettings = {
  announcement_enabled: true,
  hero_eyebrow: "Handbags & Bedding Collection",
  hero_pairing_label: "Featured",
  hero_pairing_title: "Totes, Crossbodies & All-Season Comforters",
  hero_pairing_subtitle: "Available in multiple colors and sizes.",
  showcase_heading: "Featured Products",
  showcase_subheading: "Popular handbags and comforters available right now.",
};

interface PaginatedResponse<T> {
  results?: T[];
}

function unwrapList<T>(payload: T[] | PaginatedResponse<T> | null | undefined): T[] {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.results)) return payload.results;
  return [];
}

export async function fetchCuratedCategories(signal?: AbortSignal): Promise<CuratedCategory[]> {
  const data = await storeApi.getCategories({ signal });
  return unwrapList<CuratedCategory>(data);
}

export async function fetchCuratedProducts(
  params: Record<string, string | number | undefined> = {},
  signal?: AbortSignal
): Promise<CuratedProduct[]> {
  const data = await storeApi.getProducts(params, { signal });
  return unwrapList<CuratedProduct>(data);
}

export async function fetchProductDetail(
  id: string,
  signal?: AbortSignal
): Promise<CuratedProduct> {
  return storeApi.getProductDetail(id, { signal });
}

export async function fetchAnnouncements(
  params: Record<string, string | undefined> = {},
  signal?: AbortSignal
): Promise<StoreAnnouncement[]> {
  const data = await storeApi.getAnnouncements(params, { signal });
  return unwrapList<StoreAnnouncement>(data);
}

export async function fetchShowcaseSettings(
  signal?: AbortSignal
): Promise<ShowcaseSettings> {
  const data = await storeApi.getShowcaseSettings({ signal });
  return { ...DEFAULT_SHOWCASE_SETTINGS, ...(data || {}) };
}
