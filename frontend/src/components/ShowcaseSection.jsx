import { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, ArrowRight, ExternalLink, ChevronLeft, ChevronRight } from "lucide-react";
import { getPrimaryMarketplace } from "../utils/marketplaces";
import { formatRupees } from "../utils/currency";
import {
  getImagesForColor,
  getProductColorOptions,
  resolveActiveVariant,
} from "../utils/productMedia";

function ShowcaseCard({ product, idx, onQuickView }) {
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
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.6,
        delay: (idx % 3) * 0.08,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="showcase-card group"
    >
      <div
        className="product-media"
        style={{ aspectRatio: "4 / 4.2" }}
        onClick={handleOpenQuickView}
      >
        <span className="showcase-index-pill">
          <span>{String(idx + 1).padStart(2, "0")}</span>
          <span>· {product.product_type === "COMFORTER" ? "Bedding" : "Handbag"}</span>
        </span>
        <img
          key={`${effectiveColorId || "default"}-${galleryImages[safeImgIdx]?.id || safeImgIdx}`}
          src={imageUrl}
          alt={product.name}
          className="editorial-img-zoom"
        />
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
              {galleryImages.slice(0, 6).map((img, i) => (
                <span
                  key={img.id || i}
                  className={`card-gallery-dot ${i === safeImgIdx ? "active" : ""}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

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
          <span className="tabular-nums product-card-price">
            {formatRupees(displayPrice)}
          </span>
        </div>

        <p className="product-card-meta">
          {product.material || product.fill_material || product.description}
        </p>

        {colorOptions.length > 0 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
              marginTop: "0.75rem",
            }}
          >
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
            <span className="product-variant-count">
              {colorOptions.find((c) => c.id === effectiveColorId)?.name}
            </span>
          </div>
        )}

        <div
          style={{
            marginTop: "auto",
            paddingTop: "1rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          {primaryMarketplace ? (
            <motion.a
              whileTap={{ scale: 0.96 }}
              href={primaryMarketplace.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary btn-sheen"
              style={{
                flex: 1,
                padding: "0.68rem 0.9rem",
                fontSize: "0.74rem",
                textDecoration: "none",
                justifyContent: "center",
              }}
            >
              <ExternalLink size={14} />
              <span>Buy Now</span>
            </motion.a>
          ) : (
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleOpenQuickView}
              className="btn-primary btn-sheen"
              style={{
                flex: 1,
                padding: "0.68rem 0.9rem",
                fontSize: "0.74rem",
                justifyContent: "center",
              }}
            >
              <ExternalLink size={14} />
              <span>Buy Now</span>
            </motion.button>
          )}
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={handleOpenQuickView}
            className="btn-secondary"
            aria-label={`View ${product.name}`}
            style={{ padding: "0.68rem 0.85rem", fontSize: "0.74rem" }}
          >
            <ArrowRight size={15} />
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}

export default function ShowcaseSection({
  products = [],
  showcaseSettings,
  onQuickView,
}) {
  const featured = products
    .filter((p) => p.is_featured)
    .sort((a, b) => (a.showcase_order ?? 0) - (b.showcase_order ?? 0));

  const items = featured.length > 0 ? featured : products.slice(0, 3);
  if (items.length === 0) return null;

  const heading = showcaseSettings?.showcase_heading || "Atelier Showcase";
  const subheading =
    showcaseSettings?.showcase_subheading ||
    "Signature seasonal pieces curated directly by the house.";

  return (
    <section id="showcase" className="showcase-section" aria-label="Featured Showcase">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            flexWrap: "wrap",
            gap: "1rem",
            marginBottom: "1.65rem",
          }}
        >
          <div>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                fontSize: "0.72rem",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: "var(--accent-cognac)",
                fontWeight: 600,
              }}
            >
              <Sparkles size={13} />
              <span>Spotlight Selection</span>
            </span>
            <h2
              style={{
                fontSize: "clamp(1.8rem, 3.4vw, 2.75rem)",
                fontWeight: 400,
                marginTop: "0.25rem",
              }}
            >
              {heading}
            </h2>
          </div>

          <p style={{ color: "var(--text-secondary)", maxWidth: "42ch", fontSize: "0.9rem" }}>
            {subheading}
          </p>
        </motion.div>

        <div className="showcase-grid">
          {items.map((product, idx) => (
            <ShowcaseCard
              key={product.id}
              product={product}
              idx={idx}
              onQuickView={onQuickView}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
