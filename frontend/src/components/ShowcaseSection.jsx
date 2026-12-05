import { motion } from "framer-motion";
import { Sparkles, ArrowRight, ExternalLink } from "lucide-react";
import { resolveImageUrl } from "../api/client";
import { getPrimaryMarketplace } from "../utils/marketplaces";
import { formatRupees } from "../utils/currency";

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
          {items.map((product, idx) => {
            const firstVariant = product.variants?.[0] || null;
            const displayPrice = firstVariant?.effective_price || product.base_price || "0.00";
            const primaryMarketplace = getPrimaryMarketplace(product);
            const imageUrl =
              resolveImageUrl(product.primary_image) ||
              resolveImageUrl(product.images?.[0]?.image_url) ||
              (product.product_type === "COMFORTER"
                ? "/images/comforter-ivory-down.jpg"
                : "/images/bag-tote-cognac.jpg");

            return (
              <motion.article
                key={product.id}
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
                  onClick={() => onQuickView(product)}
                >
                  <span className="showcase-index-pill">
                    <span>{String(idx + 1).padStart(2, "0")}</span>
                    <span>· {product.product_type === "COMFORTER" ? "Bedding" : "Handbag"}</span>
                  </span>
                  <img
                    src={imageUrl}
                    alt={product.name}
                    className="editorial-img-zoom"
                  />
                </div>

                <div className="product-card-body">
                  <div className="product-card-header">
                    <div style={{ minWidth: 0 }}>
                      <span className="product-card-category">
                        {product.category?.name || "Atelier Edition"}
                      </span>
                      <h3
                        onClick={() => onQuickView(product)}
                        className="product-card-title"
                      >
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
                        onClick={() => onQuickView(product)}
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
                      onClick={() => onQuickView(product)}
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
          })}
        </div>
      </div>
    </section>
  );
}
