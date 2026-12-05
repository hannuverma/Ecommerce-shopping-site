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
import CartDrawer from "./components/CartDrawer";
import AuthModal from "./components/AuthModal";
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
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [toast, setToast] = useState(null);

  const [cart, setCart] = useState(() => readPersistedList("zylnora_cart", "velour_cart"));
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
    localStorage.setItem("zylnora_cart", JSON.stringify(cart));
  }, [cart]);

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

  const handleOpenProduct = async (product) => {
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

  const handleAddToCart = (product, variant, quantity = 1) => {
    const variantId = variant?.id || "default";
    const key = `${product.id}__${variantId}`;
    const price = variant?.effective_price || product.base_price;
    const variantLabel = variant
      ? [variant.size_detail?.name, variant.color_detail?.name].filter(Boolean).join(" · ")
      : product.product_type === "COMFORTER"
      ? "Standard"
      : "Zylnora Classic";
    const image = product.primary_image || product.images?.[0]?.image_url || "";

    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + quantity } : item
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          price,
          variantLabel,
          image,
          quantity,
        },
      ];
    });

    showToast(`Added ${product.name} to your bag`);
  };

  const handleUpdateQty = (key, newQty) => {
    if (newQty <= 0) {
      setCart((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.key === key ? { ...item, quantity: newQty } : item))
    );
  };

  const handleRemoveItem = (key) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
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

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const isAdminRoute = pathname === "/admin";

  return (
    <MotionConfig reducedMotion="user">
      {isAdminRoute ? (
        <Suspense
          fallback={
            <div className="admin-gate-wrapper">
              <div className="admin-gate-card" style={{ textAlign: "center" }}>
                <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                  Loading Zylnora Owner Studio...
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
            cartCount={cartCount}
            wishlistCount={wishlist.length}
            onOpenCart={() => setCartOpen(true)}
            onOpenAuth={() => setAuthOpen(true)}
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
              onAddToCart={handleAddToCart}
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
              onAddToCart={handleAddToCart}
            />

            <AtelierStorySection />
          </main>

          <Footer
            onSelectType={handleExploreType}
            onOpenAdmin={() => navigateTo("/admin")}
            onOpenAuth={() => navigateTo("/admin")}
            user={user}
          />

          {/* Modals & Drawers */}
          <ProductModal
            product={activeProduct}
            onClose={() => setActiveProduct(null)}
            onAddToCart={handleAddToCart}
          />

          <CartDrawer
            isOpen={cartOpen}
            onClose={() => setCartOpen(false)}
            items={cart}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onClearCart={() => setCart([])}
          />

          <AuthModal
            isOpen={authOpen}
            onClose={() => setAuthOpen(false)}
            user={user}
            onAuthSuccess={(profile) => {
              setUser(profile);
              showToast(`Signed in as ${profile.username || profile.email}`);
            }}
            onLogout={handleLogout}
            onOpenAdmin={() => navigateTo("/admin")}
          />
        </div>
      )}

      {/* Floating Luxury Toast (shared across Storefront & /admin) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            initial={{ opacity: 0, y: 24, scale: 0.92, x: "-50%" }}
            animate={{ opacity: 1, y: 0, scale: 1, x: "-50%" }}
            exit={{ opacity: 0, y: 16, scale: 0.92, x: "-50%" }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            style={{
              position: "fixed",
              bottom: "max(1.25rem, env(safe-area-inset-bottom))",
              left: "50%",
              zIndex: 90,
              maxWidth: "calc(100vw - 2rem)",
              overflow: "hidden",
              backgroundColor: "#1b1917",
              color: "#faf7f2",
              padding: "0.75rem 1.25rem",
              borderRadius: "999px",
              fontSize: "0.82rem",
              fontWeight: 500,
              display: "inline-flex",
              alignItems: "center",
              gap: "0.55rem",
              boxShadow: "0 16px 36px rgba(0,0,0,0.24)",
            }}
          >
            <Check size={15} color="var(--accent-brass)" style={{ flexShrink: 0 }} />
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {toast}
            </span>
            <motion.span
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 2.6, ease: "linear" }}
              style={{
                position: "absolute",
                left: "14px",
                right: "14px",
                bottom: "2px",
                height: "2px",
                backgroundColor: "var(--accent-brass)",
                opacity: 0.7,
                transformOrigin: "left",
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
