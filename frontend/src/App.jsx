import { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from "react";
import { MotionConfig, AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { Check } from "lucide-react";
import "./App.css";

import Navbar from "./components/Navbar";
import HeroSection from "./components/HeroSection";
import ShowcaseSection from "./components/ShowcaseSection";
import DualWorldsSection from "./components/DualWorldsSection";
import CatalogSection from "./components/CatalogSection";
import AtelierStorySection from "./components/AtelierStorySection";
import ProductModal from "./components/ProductModal";
import Footer from "./components/Footer";

import { authApi } from "./api/client";
import {
  DEFAULT_SHOWCASE_SETTINGS,
  fetchAnnouncements,
  fetchCuratedCategories,
  fetchCuratedProducts,
  fetchProductDetail,
  fetchShowcaseSettings,
} from "./data/curatedCatalog";

const AdminRoutePage = lazy(() => import("./components/AdminRoutePage"));

function normalizeRoute(path) {
  const clean = (path || "/").replace(/\/+$/, "");
  return clean || "/";
}

function readPersistedList(primaryKey, legacyKey) {
  try {
    const current = localStorage.getItem(primaryKey);
    if (current !== null) return JSON.parse(current);
    const legacy = localStorage.getItem(legacyKey);
    return legacy ? JSON.parse(legacy) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const [pathname, setPathname] = useState(() => normalizeRoute(window.location.pathname));

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [showcaseSettings, setShowcaseSettings] = useState(DEFAULT_SHOWCASE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Interactive UI States
  const [activeType, setActiveType] = useState("ALL");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [warmthFilter, setWarmthFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("featured");

  const [activeProduct, setActiveProduct] = useState(null);
  const [activeProductColorId, setActiveProductColorId] = useState(null);
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [toast, setToast] = useState(null);

  const [wishlist, setWishlist] = useState(() =>
    readPersistedList("zylnora_wishlist", "velour_wishlist")
  );

  const searchInputRef = useRef(null);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizeRoute(window.location.pathname));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigateTo = useCallback((targetPath) => {
    const next = normalizeRoute(targetPath);
    if (window.location.pathname !== next) {
      window.history.pushState({}, "", next);
    }
    setPathname(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    localStorage.setItem("zylnora_wishlist", JSON.stringify(wishlist));
  }, [wishlist]);

  // Load store catalog, showcase settings, and top announcements from API
  useEffect(() => {
    const controller = new AbortController();

    async function loadStoreData() {
      try {
        const [prodList, catList, annList, settings] = await Promise.all([
          fetchCuratedProducts({}, controller.signal),
          fetchCuratedCategories(controller.signal),
          fetchAnnouncements({}, controller.signal).catch(() => []),
          fetchShowcaseSettings(controller.signal).catch(() => DEFAULT_SHOWCASE_SETTINGS),
        ]);

        if (!controller.signal.aborted) {
          setProducts(prodList);
          setCategories(catList);
          setAnnouncements(annList);
          setShowcaseSettings(settings);
          setApiError(null);
        }
      } catch (err) {
        if (err?.name !== "AbortError" && !controller.signal.aborted) {
          setApiError(err?.message || "Unable to load catalog from API.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadStoreData();
    return () => controller.abort();
  }, [reloadNonce]);

  // Verify HttpOnly cookie session on initial load
  useEffect(() => {
    let active = true;

    async function loadUser() {
      try {
        const profile = await authApi.whoami();
        if (active) setUser(profile);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setAuthChecking(false);
      }
    }

    loadUser();
    return () => {
      active = false;
    };
  }, []);

  const handleSyncStoreSnapshot = useCallback((snapshot) => {
    if (!snapshot) return;
    if (Array.isArray(snapshot.products)) {
      setProducts(snapshot.products.filter((p) => p.is_active !== false));
    }
    if (Array.isArray(snapshot.categories)) {
      setCategories(snapshot.categories);
    }
    if (Array.isArray(snapshot.announcements)) {
      setAnnouncements(snapshot.announcements.filter((a) => a.is_active !== false));
    }
    if (snapshot.showcaseSettings) {
      setShowcaseSettings(snapshot.showcaseSettings);
    }
    setApiError(null);
  }, []);

  const refreshStoreCatalog = useCallback(async () => {
    try {
      const [prodList, catList, annList, settings] = await Promise.all([
        fetchCuratedProducts(),
        fetchCuratedCategories(),
        fetchAnnouncements().catch(() => []),
        fetchShowcaseSettings().catch(() => DEFAULT_SHOWCASE_SETTINGS),
      ]);
      setProducts(prodList);
      setCategories(catList);
      setAnnouncements(annList);
      setShowcaseSettings(settings);
      setApiError(null);
    } catch {
      // Retain existing state if background sync fails
    }
  }, []);

  const handleRetryCatalog = () => {
    setLoading(true);
    setApiError(null);
    setReloadNonce((n) => n + 1);
  };

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  };

  const handleLogout = async () => {
    await authApi.logout();
    setUser(null);
    showToast("Signed out");
  };

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (activeType !== "ALL") {
      list = list.filter((p) => p.product_type === activeType);
    }

    if (selectedCategory !== "ALL") {
      list = list.filter((p) => p.category?.slug === selectedCategory);
    }

    if (warmthFilter !== "ALL") {
      list = list.filter((p) =>
        (p.warmth_rating || "").toLowerCase().includes(warmthFilter.toLowerCase())
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          p.material?.toLowerCase().includes(q) ||
          p.fill_material?.toLowerCase().includes(q) ||
          p.category?.name?.toLowerCase().includes(q)
      );
    }

    if (sortBy === "featured") {
      list.sort((a, b) => {
        if (Boolean(a.is_featured) !== Boolean(b.is_featured)) {
          return a.is_featured ? -1 : 1;
        }
        return (a.showcase_order ?? 0) - (b.showcase_order ?? 0);
      });
    } else if (sortBy === "price-asc") {
      list.sort((a, b) => Number(a.base_price) - Number(b.base_price));
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => Number(b.base_price) - Number(a.base_price));
    } else if (sortBy === "name") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [products, activeType, selectedCategory, warmthFilter, searchQuery, sortBy]);

  const handleOpenProduct = async (product, initialColorId = null) => {
    setActiveProductColorId(initialColorId || null);
    setActiveProduct(product);
    try {
      const fullDetail = await fetchProductDetail(product.id);
      setActiveProduct((current) =>
        current?.id === product.id ? fullDetail : current
      );
    } catch {
      // Retain initial API item if detail refresh fails
    }
  };

  const handleToggleWishlist = (productId) => {
    setWishlist((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleExploreType = (type) => {
    setActiveType(type);
    setSelectedCategory("ALL");
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleFocusSearch = () => {
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => searchInputRef.current?.focus(), 420);
  };

  const isAdminRoute = pathname === "/admin";

  return (
    <MotionConfig reducedMotion="user">
      {isAdminRoute ? (
        <Suspense
          fallback={
            <div className="admin-gate-wrapper">
              <div className="admin-gate-card" style={{ textAlign: "center" }}>
                <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                  Loading Store Admin...
                </p>
              </div>
            </div>
          }
        >
          <AdminRoutePage
            user={user}
            authChecking={authChecking}
            showcaseSettings={showcaseSettings}
            onAuthSuccess={(profile) => {
              setUser(profile);
              showToast(`Signed in as ${profile.username || profile.email}`);
            }}
            onLogout={handleLogout}
            onRefreshStore={refreshStoreCatalog}
            onSyncStoreSnapshot={handleSyncStoreSnapshot}
            onNavigateStore={() => navigateTo("/")}
            onNotify={showToast}
          />
        </Suspense>
      ) : (
        <div className="page-shell">
          <motion.div className="scroll-progress-bar" style={{ scaleX }} aria-hidden="true" />

          <Navbar
            activeType={activeType}
            onSelectType={setActiveType}
            wishlistCount={wishlist.length}
            onFocusSearch={handleFocusSearch}
            onOpenAdmin={() => navigateTo("/admin")}
            user={user}
            announcements={announcements}
            announcementEnabled={showcaseSettings.announcement_enabled}
          />

          <main style={{ flex: 1 }}>
            <HeroSection
              onExploreType={handleExploreType}
              showcaseSettings={showcaseSettings}
            />

            <ShowcaseSection
              products={products}
              showcaseSettings={showcaseSettings}
              onQuickView={handleOpenProduct}
            />

            <DualWorldsSection onSelectWorld={handleExploreType} />

            <CatalogSection
              products={filteredProducts}
              categories={categories}
              activeType={activeType}
              onSelectType={(type) => {
                setActiveType(type);
                if (type === "HANDBAG") setWarmthFilter("ALL");
              }}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              sortBy={sortBy}
              onSortChange={setSortBy}
              warmthFilter={warmthFilter}
              onWarmthFilterChange={setWarmthFilter}
              searchInputRef={searchInputRef}
              loading={loading}
              apiError={apiError}
              onRetry={handleRetryCatalog}
              wishlist={wishlist}
              onToggleWishlist={handleToggleWishlist}
              onQuickView={handleOpenProduct}
            />

            <AtelierStorySection />
          </main>

          <Footer
            onSelectType={handleExploreType}
            onOpenAdmin={() => navigateTo("/admin")}
            user={user}
          />

          {/* Product Modal */}
          <ProductModal
            product={activeProduct}
            initialColorId={activeProductColorId}
            onClose={() => {
              setActiveProduct(null);
              setActiveProductColorId(null);
            }}
          />
        </div>
      )}

      {/* Notification Toast (shared across Storefront & /admin) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            initial={{ opacity: 0, y: 16, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: 12, x: "-50%" }}
            transition={{ duration: 0.2 }}
            style={{
              position: "fixed",
              bottom: "max(1.25rem, env(safe-area-inset-bottom))",
              left: "50%",
              zIndex: 90,
              maxWidth: "calc(100vw - 2rem)",
              overflow: "hidden",
              backgroundColor: "#111827",
              color: "#ffffff",
              padding: "0.68rem 1.15rem",
              borderRadius: "10px",
              fontSize: "0.82rem",
              fontWeight: 500,
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
            }}
          >
            <Check size={15} style={{ flexShrink: 0 }} />
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {toast}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
