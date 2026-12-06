import { useState } from "react";
import { Heart, Eye, ExternalLink, ChevronLeft, ChevronRight } from "lucide-react";
import { getPrimaryMarketplace } from "../utils/marketplaces";
import { formatRupees } from "../utils/currency";
import {
  getImagesForColor,
  getProductColorOptions,
  resolveActiveVariant,
} from "../utils/productMedia";

export default function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onQuickView,
}) {
  const variants = product.variants || [];
  const colorOptions = getProductColorOptions(product);
  const [selectedColorId, setSelectedColorId] = useState(
    () => colorOptions[0]?.id || null
  );
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  const effectiveColorId =
    (selectedColorId &&
      colorOptions.some((c) => c.id === selectedColorId) &&
      selectedColorId) ||
    colorOptions[0]?.id ||
    null;

  const activeVariant = resolveActiveVariant(variants, effectiveColorId, null);
  const displayPrice = activeVariant?.effective_price || product.base_price || "0.00";
  const primaryMarketplace = getPrimaryMarketplace(product);
  const galleryImages = getImagesForColor(product, effectiveColorId);
  const safeImgIdx = Math.min(activeImgIdx, Math.max(galleryImages.length - 1, 0));
  const imageUrl = galleryImages[safeImgIdx]?.url;

  const handleStepImage = (e, delta) => {
    e.stopPropagation();
    if (galleryImages.length <= 1) return;
    setActiveImgIdx(
      (prev) => (prev + delta + galleryImages.length) % galleryImages.length
    );
  };

  const handleOpenQuickView = () => onQuickView(product, effectiveColorId);

  return (
    <article className="product-card group">
      {/* Image Frame */}
      <div className="product-media" onClick={handleOpenQuickView}>
        <img
          key={`${effectiveColorId || "default"}-${galleryImages[safeImgIdx]?.id || safeImgIdx}`}
          src={imageUrl}
          alt={product.name}
          className="editorial-img-zoom"
        />

        {/* Type Tag */}
        <div
          className="product-type-badge"
          style={{
            color:
              product.product_type === "COMFORTER"
                ? "var(--accent-sage)"
                : "var(--text-primary)",
          }}
        >
          {product.product_type_display ||
            (product.product_type === "COMFORTER" ? "Comforter" : "Handbag")}
        </div>

        {/* Wishlist Heart */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label="Save to wishlist"
          className="product-wishlist-btn"
        >
          <Heart
            size={15}
            strokeWidth={1.8}
            fill={isWishlisted ? "var(--text-primary)" : "none"}
            color="var(--text-primary)"
          />
        </button>

        {galleryImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => handleStepImage(e, -1)}
              aria-label="Previous photo"
              className="card-gallery-nav card-gallery-prev"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={(e) => handleStepImage(e, 1)}
              aria-label="Next photo"
              className="card-gallery-nav card-gallery-next"
            >
              <ChevronRight size={14} />
            </button>
            <div className="card-gallery-dots" aria-hidden="true">
              {galleryImages.slice(0, 6).map((img, idx) => (
                <span
                  key={img.id || idx}
                  className={`card-gallery-dot ${idx === safeImgIdx ? "active" : ""}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Product Card Body */}
      <div className="product-card-body">
        <div className="product-card-header">
          <div style={{ minWidth: 0 }}>
            <span className="product-card-category">
              {product.category?.name || "Collection"}
            </span>
            <h3 onClick={handleOpenQuickView} className="product-card-title">
              {product.name}
            </h3>
          </div>

          <span className="tabular-nums product-card-price">
            {formatRupees(displayPrice)}
          </span>
        </div>

        <p className="product-card-meta">
          {product.product_type === "COMFORTER"
            ? [
                product.warmth_rating,
                product.thread_count ? `${product.thread_count}TC` : null,
                product.material,
              ]
                .filter(Boolean)
                .join(" · ")
            : [product.material, product.closure_type].filter(Boolean).join(" · ")}
        </p>

        {/* Bottom Color Swatches & Option Summary */}
        <div className="product-card-footer">
          <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
            {colorOptions.map((col) => {
              const isSelected = effectiveColorId === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  title={col.name}
                  aria-label={`Select color ${col.name}`}
                  onClick={() => {
                    setSelectedColorId(col.id);
                    setActiveImgIdx(0);
                  }}
                  className="swatch-btn"
                >
                  {isSelected && <span className="swatch-active-ring" />}
                  <span className="swatch-dot" style={{ backgroundColor: col.hex }} />
                </button>
              );
            })}
          </div>

          {colorOptions.length > 0 ? (
            <span className="product-variant-count">
              {colorOptions.find((c) => c.id === effectiveColorId)?.name}
            </span>
          ) : (
            variants.length > 0 && (
              <span className="product-variant-count">
                {variants.length} {variants.length === 1 ? "option" : "options"}
              </span>
            )
          )}
        </div>

        {/* Clean Action Row */}
        <div className="product-card-actions">
          <button
            type="button"
            onClick={handleOpenQuickView}
            className="card-action-btn card-action-ghost"
          >
            <Eye size={14} />
            <span>View</span>
          </button>

          {primaryMarketplace ? (
            <a
              href={primaryMarketplace.url}
              target="_blank"
              rel="noopener noreferrer"
              className="card-action-btn card-action-primary"
              aria-label={`Buy ${product.name}`}
            >
              <ExternalLink size={13} />
              <span>Buy Now</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={handleOpenQuickView}
              className="card-action-btn card-action-primary"
            >
              <ExternalLink size={13} />
              <span>Buy Now</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
