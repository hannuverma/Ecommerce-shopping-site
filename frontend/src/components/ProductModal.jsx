import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Truck,
  ExternalLink,
} from "lucide-react";
import { getPrimaryMarketplace } from "../utils/marketplaces";
import { formatRupees } from "../utils/currency";
import {
  getImagesForColor,
  getProductColorOptions,
  getProductSizeOptions,
  resolveActiveVariant,
} from "../utils/productMedia";

function ProductModalDialog({ product, initialColorId, onClose }) {
  const variants = product.variants || [];
  const colorOptions = getProductColorOptions(product);
  const sizeOptions = getProductSizeOptions(product);

  const [selectedColorId, setSelectedColorId] = useState(
    () =>
      (initialColorId &&
        colorOptions.some((c) => c.id === initialColorId) &&
        initialColorId) ||
      variants[0]?.color_detail?.id ||
      colorOptions[0]?.id ||
      null
  );
  const [selectedSizeId, setSelectedSizeId] = useState(
    () => variants[0]?.size_detail?.id || sizeOptions[0]?.id || null
  );
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [openAccordion, setOpenAccordion] = useState("specs");

  const activeVariant = resolveActiveVariant(variants, selectedColorId, selectedSizeId);
  const effectiveColorId = activeVariant?.color_detail?.id || selectedColorId || null;
  const effectiveSizeId = activeVariant?.size_detail?.id || selectedSizeId || null;
  const activeColorObj =
    colorOptions.find((c) => c.id === effectiveColorId) || colorOptions[0] || null;
  const activeSizeObj =
    sizeOptions.find((s) => s.id === effectiveSizeId) || sizeOptions[0] || null;

  const price = activeVariant?.effective_price || product.base_price || "0.00";
  const primaryMarketplace = getPrimaryMarketplace(product);
  const galleryImages = getImagesForColor(product, effectiveColorId);
  const safeImgIdx = Math.min(activeImgIdx, Math.max(galleryImages.length - 1, 0));
  const currentImage = galleryImages[safeImgIdx];

  const handleSelectColor = (colorId) => {
    setSelectedColorId(colorId);
    setActiveImgIdx(0);
    if (variants.length > 0) {
      const hasCurrentSize = variants.some(
        (v) => v.color_detail?.id === colorId && v.size_detail?.id === effectiveSizeId
      );
      if (!hasCurrentSize) {
        const firstForColor = variants.find((v) => v.color_detail?.id === colorId);
        if (firstForColor?.size_detail?.id) {
          setSelectedSizeId(firstForColor.size_detail.id);
        }
      }
    }
  };

  const handleSelectSize = (sizeId) => {
    setSelectedSizeId(sizeId);
    const hasCurrentColor = variants.some(
      (v) => v.color_detail?.id === effectiveColorId && v.size_detail?.id === sizeId
    );
    if (!hasCurrentColor) {
      const match = variants.find((v) => v.size_detail?.id === sizeId);
      if (match?.color_detail?.id) {
        setSelectedColorId(match.color_detail.id);
        setActiveImgIdx(0);
      }
    }
  };

  const handleCycleImage = useCallback(
    (delta) => {
      if (galleryImages.length <= 1) return;
      setActiveImgIdx(
        (prev) => (prev + delta + galleryImages.length) % galleryImages.length
      );
    },
    [galleryImages.length]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowLeft") handleCycleImage(-1);
      if (e.key === "ArrowRight") handleCycleImage(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleCycleImage]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={onClose}
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 42 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 36 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="detail-modal-card"
      >
        <div className="sheet-handle-pill" aria-hidden="true" />

        {/* Close Button */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          style={{
            position: "absolute",
            top: "1rem",
            right: "1rem",
            zIndex: 20,
            width: "38px",
            height: "38px",
            borderRadius: "50%",
            backgroundColor: "rgba(250, 247, 242, 0.92)",
            backdropFilter: "blur(8px)",
            border: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <X size={18} />
        </motion.button>

        {/* Left / Top Visual Gallery Column (strictly scoped to selected color) */}
        <div className="detail-modal-visual">
          <div className="detail-modal-stage">
            <AnimatePresence mode="wait" initial={false}>
              <motion.img
                key={`${effectiveColorId || "default"}-${currentImage?.id || currentImage?.url}`}
                src={currentImage?.url}
                alt={currentImage?.alt || product.name}
                initial={{ opacity: 0.35 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0.35 }}
                transition={{ duration: 0.2 }}
              />
            </AnimatePresence>

            {activeColorObj && (
              <span className="detail-modal-color-pill">
                <span
                  className="detail-modal-color-pill-dot"
                  style={{ backgroundColor: activeColorObj.hex }}
                  aria-hidden="true"
                />
                <span>{activeColorObj.name}</span>
              </span>
            )}

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => handleCycleImage(-1)}
                  aria-label="Previous photo"
                  className="detail-modal-nav-btn detail-modal-nav-prev"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => handleCycleImage(1)}
                  aria-label="Next photo"
                  className="detail-modal-nav-btn detail-modal-nav-next"
                >
                  <ChevronRight size={18} />
                </button>
                <span className="detail-modal-counter tabular-nums">
                  {safeImgIdx + 1} / {galleryImages.length}
                </span>
              </>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div
              className="detail-modal-thumbs"
              role="tablist"
              aria-label={`${activeColorObj?.name || "Product"} photos`}
            >
              {galleryImages.map((img, idx) => {
                const isActive = idx === safeImgIdx;
                return (
                  <button
                    key={img.id || idx}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveImgIdx(idx)}
                    className={`detail-modal-thumb ${isActive ? "active" : ""}`}
                    title={img.alt || activeColorObj?.name || product.name}
                  >
                    <img src={img.url} alt={img.alt || product.name} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right / Bottom Info & Amazon-Style Color & Size Controls */}
        <div className="detail-modal-content">
          <span
            style={{
              fontSize: "0.7rem",
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: "var(--accent-cognac)",
              fontWeight: 600,
            }}
          >
            {product.product_type === "COMFORTER" ? "Bedding Sanctuary" : "Leathergoods"} ·{" "}
            {product.category?.name || "Atelier"}
          </span>

          <h2
            style={{
              fontSize: "clamp(1.6rem, 2.6vw, 2.35rem)",
              fontWeight: 400,
              marginTop: "0.35rem",
              lineHeight: 1.15,
            }}
          >
            {product.name}
          </h2>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={price}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="tabular-nums"
              style={{
                fontSize: "1.4rem",
                fontWeight: 500,
                marginTop: "0.65rem",
                color: "var(--text-primary)",
              }}
            >
              {formatRupees(price, { alwaysDecimals: true })}
            </motion.div>
          </AnimatePresence>

          {product.description && (
            <p
              style={{
                fontSize: "0.9rem",
                color: "var(--text-secondary)",
                marginTop: "0.9rem",
                lineHeight: 1.65,
              }}
            >
              {product.description}
            </p>
          )}

          {/* Color Swatch Selector */}
          {colorOptions.length > 0 && (
            <div style={{ marginTop: "1.35rem" }}>
              <div className="modal-option-header">
                <span>
                  Color:{" "}
                  <strong style={{ color: "var(--text-primary)" }}>
                    {activeColorObj?.name || "Classic"}
                  </strong>
                </span>
                {activeVariant && (
                  <span
                    style={{
                      color: activeVariant.stock > 0 ? "var(--accent-sage)" : "#b54b4b",
                      fontWeight: 500,
                      textTransform: "none",
                      letterSpacing: "normal",
                    }}
                  >
                    {activeVariant.stock > 0 ? `${activeVariant.stock} in stock` : "Sold out"}
                  </span>
                )}
              </div>

              <div className="modal-color-grid">
                {colorOptions.map((col) => {
                  const selected = col.id === effectiveColorId;
                  return (
                    <motion.button
                      key={col.id}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={() => handleSelectColor(col.id)}
                      className={`modal-color-chip ${selected ? "active" : ""}`}
                      aria-pressed={selected}
                    >
                      {col.thumbUrl ? (
                        <img
                          src={col.thumbUrl}
                          alt={col.name}
                          className="modal-color-chip-thumb"
                        />
                      ) : (
                        <span
                          className="modal-color-chip-dot"
                          style={{ backgroundColor: col.hex }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="modal-color-chip-meta">
                        <span
                          className="modal-color-chip-mini-dot"
                          style={{ backgroundColor: col.hex }}
                          aria-hidden="true"
                        />
                        <span>{col.name}</span>
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size Selector */}
          {sizeOptions.length > 0 && (
            <div style={{ marginTop: "1.1rem" }}>
              <div className="modal-option-header">
                <span>
                  Size:{" "}
                  <strong style={{ color: "var(--text-primary)" }}>
                    {activeSizeObj?.name || "Standard"}
                  </strong>
                </span>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {sizeOptions.map((size) => {
                  const selected = size.id === effectiveSizeId;
                  const availableInCurrentColor =
                    !effectiveColorId ||
                    variants.some(
                      (v) =>
                        v.color_detail?.id === effectiveColorId &&
                        v.size_detail?.id === size.id
                    );

                  return (
                    <motion.button
                      key={size.id}
                      whileTap={{ scale: 0.95 }}
                      type="button"
                      onClick={() => handleSelectSize(size.id)}
                      aria-pressed={selected}
                      title={
                        availableInCurrentColor
                          ? size.name
                          : `${size.name} (switches color)`
                      }
                      className={`modal-size-pill ${selected ? "active" : ""} ${
                        !availableInCurrentColor ? "cross-color" : ""
                      }`}
                    >
                      {size.name}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Single Buy Redirect Action */}
          <div style={{ marginTop: "1.6rem" }}>
            {primaryMarketplace ? (
              <motion.a
                whileTap={{ scale: 0.97 }}
                href={primaryMarketplace.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary btn-sheen"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  height: "48px",
                  paddingInline: "1.25rem",
                  textDecoration: "none",
                }}
              >
                <span>Buy Now — {formatRupees(price, { alwaysDecimals: true })}</span>
                <ExternalLink size={15} />
              </motion.a>
            ) : (
              <button
                type="button"
                disabled
                className="btn-secondary"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  height: "48px",
                  opacity: 0.7,
                  cursor: "not-allowed",
                }}
              >
                Purchase link coming soon
              </button>
            )}
          </div>

          {/* Trust Perks */}
          <div className="trust-perks-row">
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
              <Truck size={15} /> Verified partner checkout
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
              <ShieldCheck size={15} /> Official Zylnora authentic listing
            </span>
          </div>

          {/* Accordions for Specs & Care */}
          <div style={{ marginTop: "0.85rem" }}>
            {[
              {
                id: "specs",
                title:
                  product.product_type === "COMFORTER"
                    ? "Fill & Construction Specs"
                    : "Dimensions & Hardware",
                content:
                  product.product_type === "COMFORTER"
                    ? [
                        product.material && `Shell: ${product.material}`,
                        product.fill_material && `Fill: ${product.fill_material}`,
                        product.warmth_rating && `Warmth Rating: ${product.warmth_rating}`,
                        product.thread_count && `Thread Count: ${product.thread_count} TC`,
                      ]
                        .filter(Boolean)
                        .join(" • ")
                    : [
                        product.material && `Material: ${product.material}`,
                        product.dimensions && `Dimensions: ${product.dimensions}`,
                        product.closure_type && `Closure: ${product.closure_type}`,
                      ]
                        .filter(Boolean)
                        .join(" • "),
              },
              {
                id: "care",
                title: "Atelier Care Instructions",
                content:
                  product.care_instructions || "Handle with care using gentle natural cleaners.",
              },
            ].map((acc) => {
              const isOpen = openAccordion === acc.id;
              return (
                <div key={acc.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(isOpen ? null : acc.id)}
                    style={{
                      width: "100%",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      paddingBlock: "0.85rem",
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      textAlign: "left",
                    }}
                  >
                    <span>{acc.title}</span>
                    <motion.span animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.25 }}>
                      <ChevronDown size={16} />
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        style={{ overflow: "hidden" }}
                      >
                        <p
                          style={{
                            fontSize: "0.84rem",
                            color: "var(--text-secondary)",
                            paddingBottom: "1rem",
                            lineHeight: 1.6,
                          }}
                        >
                          {acc.content || "Details crafted to studio standards."}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function ProductModal({ product, initialColorId = null, onClose }) {
  useEffect(() => {
    if (!product) return undefined;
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
  }, [product, onClose]);

  return (
    <AnimatePresence>
      {product && (
        <ProductModalDialog
          key={product.id}
          product={product}
          initialColorId={initialColorId}
          onClose={onClose}
        />
      )}
    </AnimatePresence>
  );
}
