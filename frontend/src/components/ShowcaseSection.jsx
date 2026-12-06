import { useState } from "react";
import { ArrowRight, ExternalLink, ChevronLeft, ChevronRight } from "lucide-react";
import { getPrimaryMarketplace } from "../utils/marketplaces";
import { formatRupees } from "../utils/currency";
import {
  getImagesForColor,
  getProductColorOptions,
  resolveActiveVariant,
} from "../utils/productMedia";

function ShowcaseCard({ product, onQuickView }) {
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
    <article className="showcase-card group">
      <div
        className="product-media"
        style={{ aspectRatio: "1 / 1.05" }}
        onClick={handleOpenQuickView}
      >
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
              {product.category?.name || "Featured"}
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
              marginTop: "0.7rem",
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

        <div className="product-card-actions" style={{ marginTop: "auto", paddingTop: "0.9rem" }}>
          {primaryMarketplace ? (
            <a
              href={primaryMarketplace.url}
              target="_blank"
              rel="noopener noreferrer"
              className="card-action-btn card-action-primary"
            >
              <ExternalLink size={14} />
              <span>Buy Now</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={handleOpenQuickView}
              className="card-action-btn card-action-primary"
            >
              <ExternalLink size={14} />
              <span>Buy Now</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenQuickView}
            className="card-action-btn card-action-ghost"
            aria-label={`View ${product.name}`}
          >
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </article>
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

  const heading = showcaseSettings?.showcase_heading || "Featured Products";
  const subheading =
    showcaseSettings?.showcase_subheading ||
    "Popular handbags and comforters available right now.";

  return (
    <section id="showcase" className="showcase-section" aria-label="Featured Products">
      <div className="section-container">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            flexWrap: "wrap",
            gap: "0.75rem",
            marginBottom: "1.35rem",
          }}
        >
          <div>
            <h2 style={{ fontSize: "clamp(1.4rem, 2.6vw, 1.95rem)", fontWeight: 700 }}>
              {heading}
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginTop: "0.2rem" }}>
              {subheading}
            </p>
          </div>
        </div>

        <div className="showcase-grid">
          {items.map((product) => (
            <ShowcaseCard
              key={product.id}
              product={product}
              onQuickView={onQuickView}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
