import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
  index,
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
    <motion.article
      layout
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: 0.55,
        delay: (index % 3) * 0.08,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="product-card group"
    >
      {/* Image Frame */}
      <div className="product-media" onClick={handleOpenQuickView}>
        <motion.img
          key={`${effectiveColorId || "default"}-${galleryImages[safeImgIdx]?.id || safeImgIdx}`}
          src={imageUrl}
          alt={product.name}
          className="editorial-img-zoom"
          whileTap={{ scale: 0.985 }}
        />

        {/* Type Tag */}
        <div
          className="product-type-badge"
          style={{
            color:
              product.product_type === "COMFORTER"
                ? "var(--accent-sage)"
                : "var(--accent-cognac)",
          }}
        >
          {product.product_type_display ||
            (product.product_type === "COMFORTER" ? "Comforter" : "Handbag")}
        </div>

        {/* Wishlist Heart */}
        <motion.button
          whileTap={{ scale: 1.35 }}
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
            fill={isWishlisted ? "var(--accent-cognac)" : "none"}
            color={isWishlisted ? "var(--accent-cognac)" : "var(--text-primary)"}
          />
        </motion.button>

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

        {/* Floating Quick Actions */}
        <div className="product-quick-bar">
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenQuickView();
            }}
            className="quick-action-btn quick-action-ghost"
          >
            <Eye size={14} />
            <span className="quick-label-text">Quick View</span>
          </motion.button>

          {primaryMarketplace ? (
            <motion.a
              whileTap={{ scale: 0.94 }}
              href={primaryMarketplace.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="quick-action-btn quick-action-primary"
              style={{ textDecoration: "none" }}
              aria-label={`Buy ${product.name}`}
            >
              <ExternalLink size={13} />
              <span>Buy Now</span>
            </motion.a>
          ) : (
            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenQuickView();
              }}
              className="quick-action-btn quick-action-primary"
            >
              <ExternalLink size={13} />
              <span>Buy Now</span>
            </motion.button>
          )}
        </div>
      </div>

      {/* Product Card Body */}
      <div className="product-card-body">
        <div className="product-card-header">
          <div style={{ minWidth: 0 }}>
            <span className="product-card-category">
              {product.category?.name || "Atelier Edition"}
            </span>
            <h3 onClick={handleOpenQuickView} className="product-card-title">
              {product.name}
            </h3>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={displayPrice}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="tabular-nums product-card-price"
            >
              {formatRupees(displayPrice)}
            </motion.span>
          </AnimatePresence>
        </div>

        {/* Material / Warmth Metadata Line */}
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
                <motion.button
                  key={col.id}
                  type="button"
                  title={col.name}
                  aria-label={`Select color ${col.name}`}
                  whileTap={{ scale: 0.85 }}
                  onClick={() => {
                    setSelectedColorId(col.id);
                    setActiveImgIdx(0);
                  }}
                  className="swatch-btn"
                >
                  {isSelected && (
                    <motion.span
                      layoutId={`swatch-ring-${product.id}`}
                      className="swatch-active-ring"
                      transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    />
                  )}
                  <span className="swatch-dot" style={{ backgroundColor: col.hex }} />
                </motion.button>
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
      </div>
    </motion.article>
  );
}
