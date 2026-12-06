const DEFAULT_HOST =
  typeof window !== "undefined" && window.location.hostname === "127.0.0.1"
    ? "127.0.0.1"
    : "localhost";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL !== undefined
    ? import.meta.env.VITE_API_BASE_URL
    : import.meta.env.DEV
    ? `http://${DEFAULT_HOST}:8000`
    : "";

let refreshPromise = null;

async function refreshSessionCookie() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/api/token/refresh/`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

const SKIP_REFRESH_PATHS = new Set([
  "/api/token/",
  "/api/token/refresh/",
  "/users/logout/",
]);

async function request(path, options = {}, allowRetry = true) {
  const url = `${API_BASE}${path}`;
  const isFormData = options.body instanceof FormData;
  const baseHeaders = isFormData ? {} : { "Content-Type": "application/json" };

  const res = await fetch(url, {
    ...options,
    credentials: "include",
    headers: {
      ...baseHeaders,
      ...(options.headers || {}),
    },
  });

  if (res.status === 401 && allowRetry && !SKIP_REFRESH_PATHS.has(path)) {
    const refreshed = await refreshSessionCookie();
    if (refreshed) {
      return request(path, options, false);
    }
  }

  if (!res.ok) {
    let errorData;
    try {
      errorData = await res.json();
    } catch {
      errorData = { detail: res.statusText };
    }
    let firstFieldError = null;
    if (typeof errorData === "object" && errorData !== null) {
      for (const [key, val] of Object.entries(errorData)) {
        if (key === "detail") continue;
        const msg = Array.isArray(val) ? val.find((v) => typeof v === "string") : val;
        if (typeof msg === "string") {
          firstFieldError = `${key}: ${msg}`;
          break;
        }
      }
    }
    const err = new Error(errorData.detail || firstFieldError || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = errorData;
    throw err;
  }

  if (res.status === 204) return null;
  return res.json();
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "" && v !== "ALL") {
      qs.set(k, v);
    }
  });
  const query = qs.toString();
  return query ? `?${query}` : "";
}

export const storeApi = {
  // Products
  getProducts: (params = {}, options = {}) =>
    request(`/store/products/${buildQuery(params)}`, options),
  getProductDetail: (id, options = {}) => request(`/store/products/${id}/`, options),
  createProduct: (payload) =>
    request("/store/products/", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    request(`/store/products/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  publishNewProduct: (formData) =>
    request("/store/products/publish/", { method: "POST", body: formData }),
  publishUpdateProduct: (id, formData) =>
    request(`/store/products/${id}/publish/`, { method: "PATCH", body: formData }),
  deleteProduct: (id) => request(`/store/products/${id}/`, { method: "DELETE" }),

  // Categories
  getCategories: (options = {}) => request("/store/categories/", options),
  createCategory: (payload) =>
    request("/store/categories/", { method: "POST", body: JSON.stringify(payload) }),
  updateCategory: (id, payload) =>
    request(`/store/categories/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteCategory: (id) => request(`/store/categories/${id}/`, { method: "DELETE" }),

  // Colors & Sizes
  getColors: (options = {}) => request("/store/colors/", options),
  createColor: (payload) =>
    request("/store/colors/", { method: "POST", body: JSON.stringify(payload) }),
  deleteColor: (id) => request(`/store/colors/${id}/`, { method: "DELETE" }),

  getSizes: (options = {}) => request("/store/sizes/", options),
  createSize: (payload) =>
    request("/store/sizes/", { method: "POST", body: JSON.stringify(payload) }),
  deleteSize: (id) => request(`/store/sizes/${id}/`, { method: "DELETE" }),

  // Variants
  createVariant: (payload) =>
    request("/store/variants/", { method: "POST", body: JSON.stringify(payload) }),
  updateVariant: (id, payload) =>
    request(`/store/variants/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteVariant: (id) => request(`/store/variants/${id}/`, { method: "DELETE" }),

  // Product Images (File Upload & External URL)
  uploadProductImage: (formData) =>
    request("/store/images/", { method: "POST", body: formData }),
  createProductImageUrl: (payload) =>
    request("/store/images/", { method: "POST", body: JSON.stringify(payload) }),
  updateProductImage: (id, payload) =>
    request(`/store/images/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteProductImage: (id) => request(`/store/images/${id}/`, { method: "DELETE" }),

  // Top Announcements
  getAnnouncements: (params = {}, options = {}) =>
    request(`/store/announcements/${buildQuery(params)}`, options),
  createAnnouncement: (payload) =>
    request("/store/announcements/", { method: "POST", body: JSON.stringify(payload) }),
  updateAnnouncement: (id, payload) =>
    request(`/store/announcements/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteAnnouncement: (id) => request(`/store/announcements/${id}/`, { method: "DELETE" }),

  // Showcase & Hero Settings
  getShowcaseSettings: (options = {}) => request("/store/showcase-settings/", options),
  updateShowcaseSettings: (payload) =>
    request("/store/showcase-settings/", { method: "PATCH", body: JSON.stringify(payload) }),

  // Admin Single-Request Bootstrap & Batch Reorder
  getAdminBootstrap: (options = {}) => request("/store/admin/bootstrap/", options),
  reorderShowcase: (orderedIds) =>
    request("/store/products/reorder-showcase/", {
      method: "POST",
      body: JSON.stringify({ ordered_ids: orderedIds }),
    }),
  reorderAnnouncements: (orderedIds) =>
    request("/store/announcements/reorder/", {
      method: "POST",
      body: JSON.stringify({ ordered_ids: orderedIds }),
    }),
};

export const authApi = {
  login: async (email, password) => {
    localStorage.removeItem("velour_access_token");
    localStorage.removeItem("velour_refresh_token");
    return request("/api/token/", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },
  whoami: () => request("/users/whoami/", {}, true),
  logout: async () => {
    localStorage.removeItem("velour_access_token");
    localStorage.removeItem("velour_refresh_token");
    try {
      await request("/users/logout/", { method: "POST" }, false);
    } catch {
      // Ignore network errors when clearing client state
    }
  },
};

export function resolveImageUrl(url) {
  if (!url) return null;
  if (url.startsWith("//")) return `https:${url}`;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/images/")) {
    return url;
  }
  return `${API_BASE}${url.startsWith("/") ? "" : "/media/"}${url}`;
}
