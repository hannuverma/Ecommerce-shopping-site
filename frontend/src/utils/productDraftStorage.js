export const NEW_PRODUCT_DRAFT_KEY = "zylnora_new_product_draft_v1";

export function loadNewProductDraft() {
  try {
    const raw = localStorage.getItem(NEW_PRODUCT_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function clearNewProductDraft() {
  try {
    localStorage.removeItem(NEW_PRODUCT_DRAFT_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function hasMeaningfulProductDraft(draft) {
  if (!draft || typeof draft !== "object") return false;
  return Boolean(
    draft.name?.trim() ||
      draft.basePrice?.toString().trim() ||
      draft.material?.trim() ||
      draft.description?.trim() ||
      draft.careInstructions?.trim() ||
      draft.marketplaceUrls?.amazon_url?.trim() ||
      draft.marketplaceUrls?.flipkart_url?.trim() ||
      draft.marketplaceUrls?.myntra_url?.trim() ||
      (Array.isArray(draft.images) && draft.images.length > 0) ||
      (Array.isArray(draft.variants) && draft.variants.length > 0) ||
      (Array.isArray(draft.productColorIds) && draft.productColorIds.length > 0) ||
      (Array.isArray(draft.draftCategories) && draft.draftCategories.length > 0) ||
      (Array.isArray(draft.draftColors) && draft.draftColors.length > 0) ||
      (Array.isArray(draft.draftSizes) && draft.draftSizes.length > 0)
  );
}

export function saveNewProductDraft(draft) {
  try {
    localStorage.setItem(
      NEW_PRODUCT_DRAFT_KEY,
      JSON.stringify({ ...draft, updatedAt: new Date().toISOString() })
    );
    return { ok: true, quotaExceeded: false };
  } catch {
    // Fallback: strip bulky inline image dataUrls while preserving metadata & URLs
    try {
      const compactDraft = {
        ...draft,
        images: (draft.images || []).map((img) => ({
          ...img,
          dataUrl: img.dataUrl && img.dataUrl.length > 150000 ? null : img.dataUrl,
        })),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(NEW_PRODUCT_DRAFT_KEY, JSON.stringify(compactDraft));
      return { ok: false, quotaExceeded: true };
    } catch {
      return { ok: false, quotaExceeded: true };
    }
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.readAsDataURL(file);
  });
}

/**
 * Convert an uploaded File into a storage-friendly Data URL so product drafts
 * (including local file uploads) survive refreshes inside localStorage.
 */
export async function fileToDraftDataUrl(file) {
  const rawDataUrl = await readFileAsDataUrl(file);
  const skipCompression =
    file.size <= 350 * 1024 ||
    file.type === "image/gif" ||
    file.type === "image/svg+xml";

  if (skipCompression || typeof document === "undefined") {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.84);
        resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

/**
 * Restore a base64 Data URL stored in localStorage back into a real File for multipart upload.
 */
export function dataUrlToFile(dataUrl, fileName = "product-photo.jpg", mimeType = "") {
  const parts = String(dataUrl || "").split(",");
  if (parts.length < 2) return null;
  const header = parts[0];
  const base64 = parts[1];
  const matchedMime = header.match(/data:([^;]+);base64/)?.[1];
  const resolvedType = mimeType || matchedMime || "image/jpeg";

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], fileName || "product-photo.jpg", { type: resolvedType });
}
