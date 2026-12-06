import { Search, SlidersHorizontal, X, RefreshCw, AlertCircle, Package } from "lucide-react";
import ProductCard from "./ProductCard";

const TYPE_TABS = [
  { id: "ALL", label: "All" },
  { id: "HANDBAG", label: "Handbags" },
  { id: "COMFORTER", label: "Comforters" },
];

export default function CatalogSection({
  products,
  categories,
  activeType,
  onSelectType,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  warmthFilter,
  onWarmthFilterChange,
  searchInputRef,
  loading,
  apiError,
  onRetry,
  wishlist,
  onToggleWishlist,
  onQuickView,
}) {
  const hasFilters =
    activeType !== "ALL" ||
    selectedCategory !== "ALL" ||
    searchQuery !== "" ||
    warmthFilter !== "ALL";

  const clearAllFilters = () => {
    onSelectType("ALL");
    onSelectCategory("ALL");
    onSearchChange("");
    onWarmthFilterChange("ALL");
    onSortChange("featured");
  };

  return (
    <section id="catalog" style={{ paddingBlock: "clamp(1.75rem, 4.5vw, 3.5rem)" }}>
      <div className="section-container">
        {/* Header & Type Switcher */}
        <div className="catalog-header">
          <div style={{ display: "flex", alignItems: "baseline", gap: "0.75rem", flexWrap: "wrap" }}>
            <h2 style={{ fontSize: "clamp(1.5rem, 3vw, 2.1rem)", fontWeight: 700 }}>
              All Products
            </h2>
            {!loading && !apiError && (
              <span style={{ fontSize: "0.86rem", color: "var(--text-muted)" }}>
                ({products.length} {products.length === 1 ? "item" : "items"})
              </span>
            )}
          </div>

          <div className="type-tabs" role="tablist" aria-label="Product Type Filter">
            {TYPE_TABS.map((tab) => {
              const active = activeType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectType(tab.id)}
                  className={`type-tab-btn ${active ? "active" : ""}`}
                >
                  {active && <span className="type-tab-pill" />}
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="filter-toolbar">
          <div className="search-input-wrap">
            <Search
              size={16}
              style={{
                position: "absolute",
                left: "0.95rem",
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
                pointerEvents: "none",
              }}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search handbags, comforters..."
              className="search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                style={{
                  position: "absolute",
                  right: "0.85rem",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-muted)",
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="filter-selects-row">
            <div
              className="filter-label-inline"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                color: "var(--text-secondary)",
                fontSize: "0.8rem",
              }}
            >
              <SlidersHorizontal size={14} />
              <span>Filter:</span>
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => onSelectCategory(e.target.value)}
              className="select-pill"
              aria-label="Category Filter"
            >
              <option value="ALL">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>

            {activeType !== "HANDBAG" && (
              <select
                value={warmthFilter}
                onChange={(e) => onWarmthFilterChange(e.target.value)}
                className="select-pill"
                aria-label="Warmth Rating Filter"
              >
                <option value="ALL">Any Warmth</option>
                <option value="Lightweight">Lightweight / Summer</option>
                <option value="All-Season">All-Season</option>
                <option value="Heavyweight">Heavyweight / Winter</option>
              </select>
            )}

            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              className="select-pill"
              aria-label="Sort Products"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="select-pill"
                style={{ fontWeight: 600 }}
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Loading Skeleton Cards */}
        {loading ? (
          <div className="product-grid">
            {[0, 1, 2, 3, 4, 5].map((skeleton) => (
              <div key={skeleton} className="product-card">
                <div className="product-media skeleton-shimmer" />
                <div className="product-card-body">
                  <div
                    className="skeleton-shimmer"
                    style={{ height: "10px", width: "42%", borderRadius: "999px", marginBottom: "0.5rem" }}
                  />
                  <div
                    className="skeleton-shimmer"
                    style={{ height: "18px", width: "85%", borderRadius: "6px", marginBottom: "0.45rem" }}
                  />
                  <div
                    className="skeleton-shimmer"
                    style={{ height: "12px", width: "65%", borderRadius: "6px" }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : apiError && products.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "clamp(2rem, 5vw, 3.5rem) 1.5rem",
              backgroundColor: "var(--bg-elevated)",
              borderRadius: "12px",
              border: "1px dashed rgba(181, 75, 75, 0.35)",
            }}
          >
            <AlertCircle
              size={28}
              style={{ marginInline: "auto", color: "#b54b4b", marginBottom: "0.85rem" }}
            />
            <h3 style={{ fontSize: "1.35rem", fontWeight: 600 }}>
              Unable to load products
            </h3>
            <p style={{ color: "var(--text-secondary)", marginTop: "0.4rem", marginBottom: "1.2rem", fontSize: "0.9rem" }}>
              {apiError}
            </p>
            <button type="button" onClick={onRetry} className="btn-primary">
              <RefreshCw size={15} />
              <span>Retry</span>
            </button>
          </div>
        ) : products.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "clamp(2rem, 5vw, 3.5rem) 1.5rem",
              backgroundColor: "var(--bg-elevated)",
              borderRadius: "12px",
              border: "1px dashed var(--border-strong)",
            }}
          >
            <Package
              size={28}
              style={{ marginInline: "auto", color: "var(--text-muted)", marginBottom: "0.85rem" }}
            />
            <h3 style={{ fontSize: "1.35rem", fontWeight: 600 }}>
              {hasFilters ? "No matching products found" : "No products available yet"}
            </h3>
            <p style={{ color: "var(--text-secondary)", marginTop: "0.4rem", marginBottom: "1.2rem", fontSize: "0.9rem" }}>
              {hasFilters
                ? "Try clearing your search or filters to see all items."
                : "Products added in Store Admin will appear here."}
            </p>
            {hasFilters ? (
              <button type="button" onClick={clearAllFilters} className="btn-primary">
                Clear Filters
              </button>
            ) : (
              <button type="button" onClick={onRetry} className="btn-primary">
                <RefreshCw size={15} />
                <span>Refresh</span>
              </button>
            )}
          </div>
        ) : (
          <div className="product-grid">
            {products.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                index={index}
                isWishlisted={wishlist.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onQuickView={onQuickView}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
