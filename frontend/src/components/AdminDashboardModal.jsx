import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Plus,
  Trash2,
  Star,
  ArrowUp,
  ArrowDown,
  Check,
  RefreshCw,
  Megaphone,
  Sparkles,
  Package,
  Tags,
  Pencil,
  Eye,
  EyeOff,
  LogOut,
  ExternalLink,
} from "lucide-react";
import { storeApi, resolveImageUrl } from "../api/client";
import { DEFAULT_SHOWCASE_SETTINGS } from "../data/curatedCatalog";
import { getPrimaryMarketplace } from "../utils/marketplaces";
import { formatRupees } from "../utils/currency";
import { hasMeaningfulProductDraft, loadNewProductDraft } from "../utils/productDraftStorage";
import AdminProductEditor from "./AdminProductEditor";

const unwrapList = (res) => (Array.isArray(res) ? res : res?.results || []);

async function fetchAdminBundle() {
  const res = await storeApi.getAdminBootstrap();
  return {
    products: unwrapList(res?.products),
    categories: unwrapList(res?.categories),
    colors: unwrapList(res?.colors),
    sizes: unwrapList(res?.sizes),
    announcements: unwrapList(res?.announcements),
    showcaseSettings: res?.showcase_settings
      ? { ...DEFAULT_SHOWCASE_SETTINGS, ...res.showcase_settings }
      : null,
  };
}

const TABS = [
  { id: "products", label: "Products", icon: Package },
  { id: "showcase", label: "Showcase & Hero", icon: Sparkles },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "taxonomy", label: "Categories & Options", icon: Tags },
];

function AnnouncementRow({ item, index, total, onSave, onToggle, onMove, onDelete, busy }) {
  const [draft, setDraft] = useState(item.text);
  const changed = draft.trim() !== item.text;

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "0.6rem",
        padding: "0.75rem",
        borderRadius: "12px",
        backgroundColor: "var(--bg-primary)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
        <button
          type="button"
          disabled={busy || index === 0}
          onClick={() => onMove(index, -1)}
          aria-label="Move announcement up"
          style={{ opacity: index === 0 ? 0.3 : 1, padding: "2px" }}
        >
          <ArrowUp size={13} />
        </button>
        <button
          type="button"
          disabled={busy || index === total - 1}
          onClick={() => onMove(index, 1)}
          aria-label="Move announcement down"
          style={{ opacity: index === total - 1 ? 0.3 : 1, padding: "2px" }}
        >
          <ArrowDown size={13} />
        </button>
      </div>

      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="admin-input"
        style={{ flex: "1 1 240px" }}
      />

      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
        {changed && (
          <button
            type="button"
            disabled={busy || !draft.trim()}
            onClick={() => onSave(item.id, draft.trim())}
            className="btn-primary"
            style={{ padding: "0.45rem 0.85rem", fontSize: "0.7rem" }}
          >
            Save
          </button>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => onToggle(item)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.3rem",
            padding: "0.42rem 0.75rem",
            borderRadius: "999px",
            fontSize: "0.72rem",
            fontWeight: 600,
            backgroundColor: item.is_active ? "rgba(94, 107, 92, 0.16)" : "var(--bg-secondary)",
            color: item.is_active ? "var(--accent-sage)" : "var(--text-muted)",
          }}
        >
          {item.is_active ? <Eye size={13} /> : <EyeOff size={13} />}
          <span>{item.is_active ? "Shown" : "Hidden"}</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => onDelete(item.id)}
          aria-label="Delete announcement"
          style={{
            width: "32px",
            height: "32px",
            borderRadius: "50%",
            backgroundColor: "rgba(181, 75, 75, 0.1)",
            color: "#b54b4b",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}

function ShowcaseCopyForm({ settings, onSaveSettings, busy }) {
  const [form, setForm] = useState({
    showcase_heading: settings.showcase_heading || "",
    showcase_subheading: settings.showcase_subheading || "",
    hero_eyebrow: settings.hero_eyebrow || "",
    hero_pairing_label: settings.hero_pairing_label || "",
    hero_pairing_title: settings.hero_pairing_title || "",
    hero_pairing_subtitle: settings.hero_pairing_subtitle || "",
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveSettings(form);
  };

  return (
    <form onSubmit={handleSubmit} className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
      <h4 style={{ fontSize: "1.3rem", fontWeight: 500 }}>Showcase &amp; Hero Text Settings</h4>
      <div className="admin-form-grid">
        <div>
          <label className="admin-label">Showcase Section Heading</label>
          <input
            type="text"
            value={form.showcase_heading}
            onChange={(e) => setForm((p) => ({ ...p, showcase_heading: e.target.value }))}
            className="admin-input"
          />
        </div>
        <div>
          <label className="admin-label">Showcase Section Subtitle</label>
          <input
            type="text"
            value={form.showcase_subheading}
            onChange={(e) => setForm((p) => ({ ...p, showcase_subheading: e.target.value }))}
            className="admin-input"
          />
        </div>
        <div>
          <label className="admin-label">Hero Top Eyebrow</label>
          <input
            type="text"
            value={form.hero_eyebrow}
            onChange={(e) => setForm((p) => ({ ...p, hero_eyebrow: e.target.value }))}
            className="admin-input"
          />
        </div>
        <div>
          <label className="admin-label">Hero Floating Card Label</label>
          <input
            type="text"
            value={form.hero_pairing_label}
            onChange={(e) => setForm((p) => ({ ...p, hero_pairing_label: e.target.value }))}
            className="admin-input"
          />
        </div>
        <div>
          <label className="admin-label">Hero Curated Pairing Title</label>
          <input
            type="text"
            value={form.hero_pairing_title}
            onChange={(e) => setForm((p) => ({ ...p, hero_pairing_title: e.target.value }))}
            className="admin-input"
          />
        </div>
        <div>
          <label className="admin-label">Hero Curated Pairing Subtitle</label>
          <input
            type="text"
            value={form.hero_pairing_subtitle}
            onChange={(e) => setForm((p) => ({ ...p, hero_pairing_subtitle: e.target.value }))}
            className="admin-input"
          />
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <motion.button
          whileTap={{ scale: 0.97 }}
          type="submit"
          disabled={busy}
          className="btn-primary btn-sheen"
        >
          <Check size={15} />
          <span>{busy ? "Saving..." : "Save Showcase & Hero Copy"}</span>
        </motion.button>
      </div>
    </form>
  );
}

function AdminDashboardContent({
  onClose,
  initialShowcaseSettings,
  onRefreshStore,
  onSyncStoreSnapshot,
  onNotify,
  isRouteView = false,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState("products");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [colors, setColors] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [showcaseSettings, setShowcaseSettings] = useState(
    initialShowcaseSettings || DEFAULT_SHOWCASE_SETTINGS
  );

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [editingProduct, setEditingProduct] = useState(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [hasLocalDraft, setHasLocalDraft] = useState(() =>
    hasMeaningfulProductDraft(loadNewProductDraft())
  );

  // Announcement creation
  const [newAnnouncement, setNewAnnouncement] = useState("");

  // Taxonomy inputs
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#A66D4F");
  const [newSizeName, setNewSizeName] = useState("");
  const [newSizeOrder, setNewSizeOrder] = useState("1");

  const applyBundle = (bundle) => {
    setProducts(bundle.products);
    setCategories(bundle.categories);
    setColors(bundle.colors);
    setSizes(bundle.sizes);
    setAnnouncements(bundle.announcements);
    if (bundle.showcaseSettings) setShowcaseSettings(bundle.showcaseSettings);
    setError("");
  };

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const bundle = await fetchAdminBundle();
        if (!active) return;
        applyBundle(bundle);
      } catch (err) {
        if (active) setError(err.message || "Failed to load admin inventory.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const syncAll = async () => {
    setBusy(true);
    try {
      const bundle = await fetchAdminBundle();
      applyBundle(bundle);
      if (onSyncStoreSnapshot) {
        onSyncStoreSnapshot(bundle);
      } else {
        await onRefreshStore?.();
      }
      onNotify("Synced live store state");
    } catch (err) {
      setError(err.message || "Failed to refresh admin inventory.");
    } finally {
      setBusy(false);
    }
  };

  const pushStorefrontSlice = (slice) => {
    if (onSyncStoreSnapshot) {
      onSyncStoreSnapshot(slice);
    } else {
      onRefreshStore?.();
    }
  };

  // Product actions (optimistic + 1-call backend sync)
  const handleToggleFeatured = async (product) => {
    const prevProducts = products;
    const maxOrder = products.reduce(
      (acc, p) => (p.is_featured ? Math.max(acc, p.showcase_order || 0) : acc),
      0
    );
    const nextFeatured = !product.is_featured;
    const nextOrder = nextFeatured ? maxOrder + 1 : product.showcase_order || 0;

    const optimisticProducts = products.map((p) =>
      p.id === product.id
        ? { ...p, is_featured: nextFeatured, showcase_order: nextOrder }
        : p
    );
    setProducts(optimisticProducts);
    pushStorefrontSlice({ products: optimisticProducts });

    try {
      const saved = await storeApi.updateProduct(product.id, {
        is_featured: nextFeatured,
        showcase_order: nextOrder,
      });
      setProducts((curr) => {
        const reconciled = curr.map((p) => (p.id === saved.id ? saved : p));
        pushStorefrontSlice({ products: reconciled });
        return reconciled;
      });
      onNotify(
        nextFeatured
          ? `Added "${product.name}" to Showcase`
          : `Removed "${product.name}" from Showcase`
      );
    } catch (err) {
      setProducts(prevProducts);
      pushStorefrontSlice({ products: prevProducts });
      setError(err.message || "Failed to update showcase status.");
    }
  };

  const handleMoveShowcase = async (featuredList, idx, delta) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= featuredList.length) return;

    const prevProducts = products;
    const reordered = [...featuredList];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);

    const orderMap = new Map(reordered.map((item, i) => [item.id, i + 1]));
    const optimisticProducts = products.map((p) =>
      orderMap.has(p.id) ? { ...p, showcase_order: orderMap.get(p.id) } : p
    );
    setProducts(optimisticProducts);
    pushStorefrontSlice({ products: optimisticProducts });

    try {
      await storeApi.reorderShowcase(reordered.map((item) => item.id));
      onNotify("Updated showcase order");
    } catch (err) {
      setProducts(prevProducts);
      pushStorefrontSlice({ products: prevProducts });
      setError(err.message || "Failed to reorder showcase.");
    }
  };

  const handleDeleteProduct = async (productId) => {
    const prevProducts = products;
    const nextProducts = products.filter((p) => p.id !== productId);
    setConfirmDeleteId(null);
    setProducts(nextProducts);
    pushStorefrontSlice({ products: nextProducts });
    onNotify("Product deleted");

    try {
      await storeApi.deleteProduct(productId);
    } catch (err) {
      setProducts(prevProducts);
      pushStorefrontSlice({ products: prevProducts });
      setError(err.message || "Failed to delete product.");
    }
  };

  const handleOpenEdit = (product) => {
    setIsCreatingProduct(false);
    setEditingProduct(product);
  };

  // Showcase settings actions
  const handleSaveShowcaseSettings = async (patch) => {
    const prevSettings = showcaseSettings;
    const optimisticSettings = { ...showcaseSettings, ...patch };
    setShowcaseSettings(optimisticSettings);
    pushStorefrontSlice({ showcaseSettings: optimisticSettings });
    setError("");
    try {
      const updated = await storeApi.updateShowcaseSettings(patch);
      const merged = { ...DEFAULT_SHOWCASE_SETTINGS, ...updated };
      setShowcaseSettings(merged);
      pushStorefrontSlice({ showcaseSettings: merged });
      onNotify("Updated storefront showcase settings");
    } catch (err) {
      setShowcaseSettings(prevSettings);
      pushStorefrontSlice({ showcaseSettings: prevSettings });
      setError(err.message || "Failed to update showcase settings.");
    }
  };

  // Announcement actions (1-call direct updates)
  const handleAddAnnouncement = async (e) => {
    e.preventDefault();
    if (!newAnnouncement.trim()) return;
    setBusy(true);
    try {
      const maxOrder = announcements.reduce((m, a) => Math.max(m, a.sort_order || 0), -1);
      const created = await storeApi.createAnnouncement({
        text: newAnnouncement.trim(),
        is_active: true,
        sort_order: maxOrder + 1,
      });
      setNewAnnouncement("");
      setAnnouncements((prev) => {
        const next = [...prev, created];
        pushStorefrontSlice({ announcements: next });
        return next;
      });
      onNotify("Announcement added to top bar");
    } catch (err) {
      setError(err.message || "Failed to add announcement.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAnnouncementText = async (id, text) => {
    const prevList = announcements;
    const optimistic = announcements.map((a) => (a.id === id ? { ...a, text } : a));
    setAnnouncements(optimistic);
    pushStorefrontSlice({ announcements: optimistic });
    try {
      const updated = await storeApi.updateAnnouncement(id, { text });
      setAnnouncements((curr) => {
        const next = curr.map((a) => (a.id === updated.id ? updated : a));
        pushStorefrontSlice({ announcements: next });
        return next;
      });
      onNotify("Announcement updated");
    } catch (err) {
      setAnnouncements(prevList);
      pushStorefrontSlice({ announcements: prevList });
      setError(err.message || "Failed to save announcement.");
    }
  };

  const handleToggleAnnouncement = async (item) => {
    const prevList = announcements;
    const nextActive = !item.is_active;
    const optimistic = announcements.map((a) =>
      a.id === item.id ? { ...a, is_active: nextActive } : a
    );
    setAnnouncements(optimistic);
    pushStorefrontSlice({ announcements: optimistic });
    try {
      const updated = await storeApi.updateAnnouncement(item.id, { is_active: nextActive });
      setAnnouncements((curr) => {
        const next = curr.map((a) => (a.id === updated.id ? updated : a));
        pushStorefrontSlice({ announcements: next });
        return next;
      });
      onNotify(nextActive ? "Announcement visible" : "Announcement hidden");
    } catch (err) {
      setAnnouncements(prevList);
      pushStorefrontSlice({ announcements: prevList });
      setError(err.message || "Failed to toggle announcement.");
    }
  };

  const handleMoveAnnouncement = async (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= announcements.length) return;
    const prevList = announcements;
    const reordered = [...announcements];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(target, 0, moved);
    const updatedList = reordered.map((a, i) => ({ ...a, sort_order: i }));
    setAnnouncements(updatedList);
    pushStorefrontSlice({ announcements: updatedList });
    try {
      await storeApi.reorderAnnouncements(updatedList.map((a) => a.id));
    } catch (err) {
      setAnnouncements(prevList);
      pushStorefrontSlice({ announcements: prevList });
      setError(err.message || "Failed to reorder announcements.");
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    const prevList = announcements;
    const next = announcements.filter((a) => a.id !== id);
    setAnnouncements(next);
    pushStorefrontSlice({ announcements: next });
    try {
      await storeApi.deleteAnnouncement(id);
      onNotify("Announcement deleted");
    } catch (err) {
      setAnnouncements(prevList);
      pushStorefrontSlice({ announcements: prevList });
      setError(err.message || "Failed to delete announcement.");
    }
  };

  // Taxonomy actions (1-call direct updates)
  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setBusy(true);
    try {
      const created = await storeApi.createCategory({ name: newCategoryName.trim() });
      setNewCategoryName("");
      setCategories((prev) => {
        const next = [...prev, created].sort((a, b) => a.name.localeCompare(b.name));
        pushStorefrontSlice({ categories: next });
        return next;
      });
      onNotify("Category added");
    } catch (err) {
      setError(err.message || "Failed to add category.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddColor = async (e) => {
    e.preventDefault();
    if (!newColorName.trim()) return;
    setBusy(true);
    try {
      const created = await storeApi.createColor({ name: newColorName.trim(), hex_code: newColorHex });
      setNewColorName("");
      setColors((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      onNotify("Color swatch added");
    } catch (err) {
      setError(err.message || "Failed to add color.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddSize = async (e) => {
    e.preventDefault();
    if (!newSizeName.trim()) return;
    setBusy(true);
    try {
      const created = await storeApi.createSize({
        name: newSizeName.trim(),
        sort_order: Number(newSizeOrder) || 0,
      });
      setNewSizeName("");
      setSizes((prev) => [...prev, created].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)));
      onNotify("Size added");
    } catch (err) {
      setError(err.message || "Failed to add size.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTaxonomy = async (fn, onRemoveLocal, label) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      onRemoveLocal();
      onNotify(`Removed ${label}`);
    } catch (err) {
      setError(err.message || `Cannot delete ${label} while assigned to products or variants.`);
    } finally {
      setBusy(false);
    }
  };

  const featuredProducts = products
    .filter((p) => p.is_featured)
    .sort((a, b) => (a.showcase_order ?? 0) - (b.showcase_order ?? 0));
  const nonFeaturedProducts = products.filter((p) => !p.is_featured);
  const filteredAdminProducts = products.filter((p) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.product_type.toLowerCase().includes(q) ||
      p.category?.name?.toLowerCase().includes(q)
    );
  });

  const activeAnnList = announcements.filter((a) => a.is_active);

  const shellContent = (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: isRouteView ? 1 : 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 18, scale: isRouteView ? 1 : 0.97 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      onClick={isRouteView ? undefined : (e) => e.stopPropagation()}
      className="admin-studio-shell"
    >
      {/* Top Admin Studio Header */}
      <div className="admin-studio-header">
        <div>
          <span
            style={{
              fontSize: "0.66rem",
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: "var(--accent-brass)",
              fontWeight: 600,
            }}
          >
            Zylnora · Owner Console
          </span>
          <h2 style={{ fontSize: "clamp(1.35rem, 2.5vw, 1.75rem)", fontWeight: 400 }}>
            Store &amp; Showcase Studio
          </h2>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.55rem" }}>
          <button
            type="button"
            onClick={syncAll}
            disabled={busy}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.48rem 0.9rem",
              borderRadius: "999px",
              backgroundColor: "rgba(255,255,255,0.1)",
              color: "#faf7f2",
              fontSize: "0.75rem",
            }}
          >
            <RefreshCw size={14} />
            <span>Sync</span>
          </button>

          {isRouteView ? (
            <>
              <button
                type="button"
                onClick={onClose}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  padding: "0.48rem 0.95rem",
                  borderRadius: "999px",
                  backgroundColor: "var(--accent-brass)",
                  color: "#1b1917",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                }}
              >
                <ExternalLink size={14} />
                <span>View Storefront</span>
              </button>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    padding: "0.48rem 0.85rem",
                    borderRadius: "999px",
                    backgroundColor: "rgba(255,255,255,0.12)",
                    color: "#faf7f2",
                    fontSize: "0.75rem",
                  }}
                >
                  <LogOut size={14} />
                  <span>Sign Out</span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Studio"
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                backgroundColor: "rgba(255,255,255,0.12)",
                color: "#faf7f2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

        {/* Tab Navigation */}
        <div className="admin-tabs-bar" role="tablist">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  setIsCreatingProduct(false);
                  setEditingProduct(null);
                }}
                className={`admin-tab-pill ${active ? "active" : ""}`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Workspace Body */}
        <div className="admin-studio-body">
          {error && (
            <div
              style={{
                marginBottom: "1rem",
                padding: "0.75rem 1rem",
                borderRadius: "10px",
                backgroundColor: "rgba(181, 75, 75, 0.1)",
                color: "#b54b4b",
                fontSize: "0.84rem",
              }}
            >
              {error}
            </div>
          )}

          {loading ? (
            <div style={{ display: "grid", gap: "1rem" }}>
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="skeleton-shimmer"
                  style={{ height: "86px", borderRadius: "14px" }}
                />
              ))}
            </div>
          ) : activeTab === "products" ? (
            isCreatingProduct || editingProduct ? (
              <AdminProductEditor
                key={editingProduct?.id || "new-product"}
                product={isCreatingProduct ? null : editingProduct}
                categories={categories}
                colors={colors}
                sizes={sizes}
                onPublished={({
                  product: saved,
                  categories: nextCats,
                  colors: nextColors,
                  sizes: nextSizes,
                  isNew,
                }) => {
                  setIsCreatingProduct(false);
                  setEditingProduct(null);
                  if (Array.isArray(nextCats)) setCategories(nextCats);
                  if (Array.isArray(nextColors)) setColors(nextColors);
                  if (Array.isArray(nextSizes)) setSizes(nextSizes);
                  setProducts((prev) => {
                    const exists = prev.some((p) => p.id === saved.id);
                    const next = exists
                      ? prev.map((p) => (p.id === saved.id ? saved : p))
                      : [saved, ...prev];
                    pushStorefrontSlice({
                      products: next,
                      ...(Array.isArray(nextCats) ? { categories: nextCats } : {}),
                    });
                    return next;
                  });
                  onNotify(isNew ? `Published "${saved.name}"` : `Updated "${saved.name}"`);
                }}
                onCancel={() => {
                  setIsCreatingProduct(false);
                  setEditingProduct(null);
                }}
                onDraftStatusChange={setHasLocalDraft}
                onNotify={onNotify}
              />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                  }}
                >
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filter products by name, category, or type..."
                    className="admin-input"
                    style={{ maxWidth: "360px" }}
                  />
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setIsCreatingProduct(true);
                    }}
                    className="btn-primary btn-sheen"
                  >
                    <Plus size={16} />
                    <span>{hasLocalDraft ? "Resume Draft Product" : "Add Product"}</span>
                  </motion.button>
                </div>

                <div style={{ display: "grid", gap: "0.75rem" }}>
                  {filteredAdminProducts.map((p) => {
                    const thumb =
                      resolveImageUrl(p.primary_image) ||
                      resolveImageUrl(p.images?.[0]?.image_url) ||
                      (p.product_type === "COMFORTER"
                        ? "/images/comforter-ivory-down.jpg"
                        : "/images/bag-tote-cognac.jpg");

                    return (
                      <div
                        key={p.id}
                        className="admin-card"
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "0.85rem",
                          padding: "0.85rem 1rem",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", minWidth: "220px", flex: 1 }}>
                          <img
                            src={thumb}
                            alt={p.name}
                            style={{
                              width: "58px",
                              height: "68px",
                              borderRadius: "10px",
                              objectFit: "cover",
                              backgroundColor: "var(--bg-card)",
                              flexShrink: 0,
                            }}
                          />
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                              <strong style={{ fontFamily: "var(--font-serif)", fontSize: "1.18rem", fontWeight: 500 }}>
                                {p.name}
                              </strong>
                              {!p.is_active && (
                                <span
                                  style={{
                                    fontSize: "0.65rem",
                                    padding: "0.12rem 0.45rem",
                                    borderRadius: "999px",
                                    backgroundColor: "var(--bg-secondary)",
                                    color: "var(--text-muted)",
                                    textTransform: "uppercase",
                                  }}
                                >
                                  Hidden
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>
                              {p.product_type} · {p.category?.name || "Uncategorized"} ·{" "}
                              <strong style={{ color: "var(--text-primary)" }}>
                                {formatRupees(p.base_price, { alwaysDecimals: true })}
                              </strong>{" "}
                              · {p.variants?.length || 0} variants ·{" "}
                              <span style={{ color: getPrimaryMarketplace(p) ? "var(--accent-sage)" : "var(--text-muted)" }}>
                                {getPrimaryMarketplace(p)
                                  ? `Buy -> ${getPrimaryMarketplace(p).label}`
                                  : "No buy link"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem" }}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleFeatured(p)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.35rem",
                              padding: "0.45rem 0.8rem",
                              borderRadius: "999px",
                              fontSize: "0.73rem",
                              fontWeight: 600,
                              border: "1px solid",
                              borderColor: p.is_featured
                                ? "var(--accent-cognac)"
                                : "var(--border-strong)",
                              backgroundColor: p.is_featured
                                ? "rgba(166, 109, 79, 0.14)"
                                : "transparent",
                              color: p.is_featured
                                ? "var(--accent-cognac)"
                                : "var(--text-secondary)",
                            }}
                          >
                            <Star size={13} fill={p.is_featured ? "var(--accent-cognac)" : "none"} />
                            <span>{p.is_featured ? "In Showcase" : "Add to Showcase"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEdit(p)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.3rem",
                              padding: "0.45rem 0.85rem",
                              borderRadius: "999px",
                              backgroundColor: "var(--bg-secondary)",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                            }}
                          >
                            <Pencil size={13} />
                            <span>Edit</span>
                          </button>

                          {confirmDeleteId === p.id ? (
                            <div style={{ display: "inline-flex", gap: "0.3rem" }}>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteProduct(p.id)}
                                style={{
                                  padding: "0.45rem 0.75rem",
                                  borderRadius: "999px",
                                  backgroundColor: "#b54b4b",
                                  color: "#fff",
                                  fontSize: "0.72rem",
                                  fontWeight: 600,
                                }}
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                style={{
                                  padding: "0.45rem 0.65rem",
                                  borderRadius: "999px",
                                  backgroundColor: "var(--bg-secondary)",
                                  fontSize: "0.72rem",
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              aria-label={`Delete ${p.name}`}
                              style={{
                                width: "34px",
                                height: "34px",
                                borderRadius: "50%",
                                backgroundColor: "rgba(181, 75, 75, 0.1)",
                                color: "#b54b4b",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          ) : activeTab === "showcase" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <div className="admin-split-grid">
                {/* Active Showcase Lineup */}
                <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <div>
                    <h4 style={{ fontSize: "1.3rem", fontWeight: 500 }}>
                      Current Showcase Lineup ({featuredProducts.length})
                    </h4>
                    <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                      Reorder or remove pieces currently featured in the storefront Showcase strip.
                    </p>
                  </div>

                  {featuredProducts.length === 0 ? (
                    <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", paddingBlock: "1rem" }}>
                      No products pinned yet. Add pieces from the right panel to customize your Showcase.
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                      {featuredProducts.map((p, idx) => (
                        <div
                          key={p.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "0.6rem",
                            padding: "0.6rem 0.75rem",
                            borderRadius: "12px",
                            backgroundColor: "var(--bg-primary)",
                            border: "1px solid var(--border-subtle)",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", minWidth: 0 }}>
                            <span
                              style={{
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                color: "var(--accent-cognac)",
                                width: "20px",
                              }}
                            >
                              #{idx + 1}
                            </span>
                            <img
                              src={resolveImageUrl(p.primary_image) || "/images/bag-tote-cognac.jpg"}
                              alt={p.name}
                              style={{ width: "42px", height: "48px", borderRadius: "8px", objectFit: "cover" }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600, fontSize: "0.88rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {p.name}
                              </div>
                              <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                                {formatRupees(p.base_price)} · {p.product_type}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", flexShrink: 0 }}>
                            <button
                              type="button"
                              disabled={busy || idx === 0}
                              onClick={() => handleMoveShowcase(featuredProducts, idx, -1)}
                              aria-label="Move up"
                              style={{ padding: "0.3rem", opacity: idx === 0 ? 0.3 : 1 }}
                            >
                              <ArrowUp size={15} />
                            </button>
                            <button
                              type="button"
                              disabled={busy || idx === featuredProducts.length - 1}
                              onClick={() => handleMoveShowcase(featuredProducts, idx, 1)}
                              aria-label="Move down"
                              style={{
                                padding: "0.3rem",
                                opacity: idx === featuredProducts.length - 1 ? 0.3 : 1,
                              }}
                            >
                              <ArrowDown size={15} />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleFeatured(p)}
                              style={{
                                marginLeft: "0.25rem",
                                padding: "0.35rem 0.65rem",
                                borderRadius: "999px",
                                fontSize: "0.7rem",
                                fontWeight: 600,
                                backgroundColor: "rgba(181, 75, 75, 0.1)",
                                color: "#b54b4b",
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Available Products to Add */}
                <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <div>
                    <h4 style={{ fontSize: "1.3rem", fontWeight: 500 }}>
                      Catalog Pieces ({nonFeaturedProducts.length})
                    </h4>
                    <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                      Click to add any catalog piece directly into the Showcase.
                    </p>
                  </div>

                  {nonFeaturedProducts.length === 0 ? (
                    <p style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
                      All active catalog items are currently featured in the Showcase.
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
                      {nonFeaturedProducts.map((p) => (
                        <div
                          key={p.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "0.6rem",
                            padding: "0.55rem 0.75rem",
                            borderRadius: "12px",
                            backgroundColor: "var(--bg-primary)",
                            border: "1px solid var(--border-subtle)",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", minWidth: 0 }}>
                            <img
                              src={resolveImageUrl(p.primary_image) || "/images/bag-tote-cognac.jpg"}
                              alt={p.name}
                              style={{ width: "38px", height: "44px", borderRadius: "8px", objectFit: "cover" }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 500, fontSize: "0.86rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {p.name}
                              </div>
                              <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                                {formatRupees(p.base_price)} · {p.category?.name}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleFeatured(p)}
                            className="btn-secondary"
                            style={{ padding: "0.38rem 0.75rem", fontSize: "0.7rem", flexShrink: 0 }}
                          >
                            <Plus size={13} />
                            <span>Showcase</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <ShowcaseCopyForm
                key={showcaseSettings.updated_at || "showcase-copy"}
                settings={showcaseSettings}
                onSaveSettings={handleSaveShowcaseSettings}
                busy={busy}
              />
            </div>
          ) : activeTab === "announcements" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              {/* Live Preview + Master Toggle */}
              <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                  }}
                >
                  <div>
                    <h4 style={{ fontSize: "1.35rem", fontWeight: 500 }}>Top Website Announcement Bar</h4>
                    <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                      Control the scrolling marquee banner pinned above the navigation bar.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleSaveShowcaseSettings({
                        announcement_enabled: !showcaseSettings.announcement_enabled,
                      })
                    }
                    className={
                      showcaseSettings.announcement_enabled ? "btn-primary" : "btn-secondary"
                    }
                    style={{ padding: "0.55rem 1.05rem", fontSize: "0.75rem" }}
                  >
                    {showcaseSettings.announcement_enabled ? <Eye size={15} /> : <EyeOff size={15} />}
                    <span>
                      {showcaseSettings.announcement_enabled
                        ? "Top Banner: Enabled"
                        : "Top Banner: Disabled"}
                    </span>
                  </button>
                </div>

                {showcaseSettings.announcement_enabled && activeAnnList.length > 0 ? (
                  <div className="announcement-bar" style={{ borderRadius: "10px" }}>
                    <div className="marquee-track">
                      {[0, 1].map((dup) => (
                        <div key={dup} style={{ display: "flex" }}>
                          {activeAnnList.map((item) => (
                            <span key={`prev-${dup}-${item.id}`} className="announcement-item">
                              {item.text} <span className="announcement-dot" />
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      padding: "0.75rem 1rem",
                      borderRadius: "10px",
                      backgroundColor: "var(--bg-secondary)",
                      fontSize: "0.8rem",
                      color: "var(--text-muted)",
                      textAlign: "center",
                    }}
                  >
                    Top announcement bar is currently hidden (either disabled or no active messages).
                  </div>
                )}
              </div>

              {/* Add + Manage Announcement Messages */}
              <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <form onSubmit={handleAddAnnouncement} style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                  <input
                    type="text"
                    required
                    value={newAnnouncement}
                    onChange={(e) => setNewAnnouncement(e.target.value)}
                    placeholder="e.g., New Winter Cashmere & Calfskin Capsule Now Live..."
                    className="admin-input"
                    style={{ flex: "1 1 260px" }}
                  />
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="submit"
                    disabled={busy}
                    className="btn-primary btn-sheen"
                  >
                    <Plus size={16} />
                    <span>Add Announcement</span>
                  </motion.button>
                </form>

                {announcements.length === 0 ? (
                  <p style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
                    No announcements created yet. Add one above.
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                    {announcements.map((item, idx) => (
                      <AnnouncementRow
                        key={item.id}
                        item={item}
                        index={idx}
                        total={announcements.length}
                        onSave={handleSaveAnnouncementText}
                        onToggle={handleToggleAnnouncement}
                        onMove={handleMoveAnnouncement}
                        onDelete={handleDeleteAnnouncement}
                        busy={busy}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Taxonomy Tab */
            <div className="admin-taxonomy-grid">
              {/* Categories */}
              <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                <h4 style={{ fontSize: "1.25rem", fontWeight: 500 }}>Categories ({categories.length})</h4>
                <form onSubmit={handleAddCategory} style={{ display: "flex", gap: "0.45rem" }}>
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="New category..."
                    className="admin-input"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-primary"
                    style={{ padding: "0.55rem 0.9rem", fontSize: "0.74rem", flexShrink: 0 }}
                  >
                    Add
                  </button>
                </form>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                  {categories.map((cat) => (
                    <div
                      key={cat.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.5rem 0.75rem",
                        borderRadius: "10px",
                        backgroundColor: "var(--bg-primary)",
                        border: "1px solid var(--border-subtle)",
                        fontSize: "0.84rem",
                      }}
                    >
                      <span>{cat.name}</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleDeleteTaxonomy(
                            () => storeApi.deleteCategory(cat.id),
                            () =>
                              setCategories((prev) => {
                                const next = prev.filter((item) => item.id !== cat.id);
                                pushStorefrontSlice({ categories: next });
                                return next;
                              }),
                            `category "${cat.name}"`
                          )
                        }
                        style={{ color: "#b54b4b", padding: "0.2rem" }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Colors */}
              <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                <h4 style={{ fontSize: "1.25rem", fontWeight: 500 }}>Colors ({colors.length})</h4>
                <form onSubmit={handleAddColor} style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  <div style={{ display: "flex", gap: "0.45rem", alignItems: "center" }}>
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      aria-label="Pick swatch hex color"
                      style={{
                        width: "40px",
                        height: "38px",
                        borderRadius: "8px",
                        border: "1px solid var(--border-strong)",
                        background: "none",
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    />
                    <input
                      type="text"
                      required
                      value={newColorName}
                      onChange={(e) => setNewColorName(e.target.value)}
                      placeholder="Color name (e.g. Caramel)"
                      className="admin-input"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-primary"
                    style={{ width: "100%", paddingBlock: "0.58rem", fontSize: "0.74rem" }}
                  >
                    Add Color Swatch
                  </button>
                </form>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                  {colors.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.5rem 0.75rem",
                        borderRadius: "10px",
                        backgroundColor: "var(--bg-primary)",
                        border: "1px solid var(--border-subtle)",
                        fontSize: "0.84rem",
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.55rem" }}>
                        <span
                          style={{
                            width: "14px",
                            height: "14px",
                            borderRadius: "50%",
                            backgroundColor: c.hex_code,
                            border: "1px solid rgba(0,0,0,0.2)",
                          }}
                        />
                        <span>{c.name}</span>
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleDeleteTaxonomy(
                            () => storeApi.deleteColor(c.id),
                            () => setColors((prev) => prev.filter((item) => item.id !== c.id)),
                            `color "${c.name}"`
                          )
                        }
                        style={{ color: "#b54b4b", padding: "0.2rem" }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sizes */}
              <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                <h4 style={{ fontSize: "1.25rem", fontWeight: 500 }}>Sizes ({sizes.length})</h4>
                <form onSubmit={handleAddSize} style={{ display: "flex", gap: "0.45rem" }}>
                  <input
                    type="text"
                    required
                    value={newSizeName}
                    onChange={(e) => setNewSizeName(e.target.value)}
                    placeholder="Size (e.g. Cal King)"
                    className="admin-input"
                  />
                  <input
                    type="number"
                    min="0"
                    value={newSizeOrder}
                    onChange={(e) => setNewSizeOrder(e.target.value)}
                    aria-label="Size sort order"
                    style={{ width: "62px" }}
                    className="admin-input"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-primary"
                    style={{ padding: "0.55rem 0.9rem", fontSize: "0.74rem", flexShrink: 0 }}
                  >
                    Add
                  </button>
                </form>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                  {sizes.map((s) => (
                    <div
                      key={s.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.5rem 0.75rem",
                        borderRadius: "10px",
                        backgroundColor: "var(--bg-primary)",
                        border: "1px solid var(--border-subtle)",
                        fontSize: "0.84rem",
                      }}
                    >
                      <span>
                        {s.name}{" "}
                        <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                          (#{s.sort_order})
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleDeleteTaxonomy(
                            () => storeApi.deleteSize(s.id),
                            () => setSizes((prev) => prev.filter((item) => item.id !== s.id)),
                            `size "${s.name}"`
                          )
                        }
                        style={{ color: "#b54b4b", padding: "0.2rem" }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
  );

  if (isRouteView) {
    return <div className="admin-route-page">{shellContent}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={onClose}
      className="admin-studio-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Owner Admin Studio"
    >
      {shellContent}
    </motion.div>
  );
}

export default function AdminDashboardModal({
  isOpen,
  onClose,
  user,
  showcaseSettings,
  onRefreshStore,
  onSyncStoreSnapshot,
  onNotify,
  isRouteView = false,
  onLogout,
}) {
  useEffect(() => {
    if (!isOpen || isRouteView) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, isRouteView, onClose]);

  if (isRouteView) {
    if (!isOpen || !user?.is_staff) return null;
    return (
      <AdminDashboardContent
        onClose={onClose}
        initialShowcaseSettings={showcaseSettings}
        onRefreshStore={onRefreshStore}
        onSyncStoreSnapshot={onSyncStoreSnapshot}
        onNotify={onNotify}
        isRouteView
        onLogout={onLogout}
      />
    );
  }

  return (
    <AnimatePresence>
      {isOpen && user?.is_staff && (
        <AdminDashboardContent
          onClose={onClose}
          initialShowcaseSettings={showcaseSettings}
          onRefreshStore={onRefreshStore}
          onSyncStoreSnapshot={onSyncStoreSnapshot}
          onNotify={onNotify}
        />
      )}
    </AnimatePresence>
  );
}
