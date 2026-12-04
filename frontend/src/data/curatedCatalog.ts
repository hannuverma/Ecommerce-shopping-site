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
  primary_image: string | null;
  images: CuratedProductImage[];
  variants: CuratedProductVariant[];
}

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
