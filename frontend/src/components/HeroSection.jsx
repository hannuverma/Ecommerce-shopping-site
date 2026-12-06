import { ArrowRight } from "lucide-react";

export default function HeroSection({ onExploreType, showcaseSettings }) {
  const eyebrow = showcaseSettings?.hero_eyebrow || "Handbags & Comforters";

  return (
    <section id="top" className="hero-section">
      <div className="section-container hero-grid">
        <div>
          <div className="hero-eyebrow">
            <span>{eyebrow}</span>
          </div>

          <h1 className="hero-headline">
            Everyday Handbags &amp; Soft Comforters
          </h1>

          <p className="hero-copy">
            Browse practical totes, structured handbags, and comfortable comforters in multiple sizes and colors. Select any color to preview its photos and buy directly on Amazon, Flipkart, or Myntra.
          </p>

          <div className="hero-ctas">
            <button
              type="button"
              onClick={() => onExploreType("HANDBAG")}
              className="btn-primary"
            >
              <span>Shop Handbags</span>
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => onExploreType("COMFORTER")}
              className="btn-secondary"
            >
              <span>Shop Comforters</span>
            </button>
          </div>

          <div className="hero-stats">
            <div>
              <div className="hero-stat-num">Multiple Colors</div>
              <div className="hero-stat-label">Color-specific photo previews</div>
            </div>
            <div>
              <div className="hero-stat-num">Sizes &amp; Fits</div>
              <div className="hero-stat-label">Check availability per color</div>
            </div>
            <div>
              <div className="hero-stat-num">Direct Buy</div>
              <div className="hero-stat-label">Amazon, Flipkart &amp; Myntra links</div>
            </div>
          </div>
        </div>

        <div className="hero-visual-stage">
          <div className="hero-visual-frame">
            <img
              src="/images/hero-editorial.jpg"
              alt="Handbag and quilted comforter showcase"
              className="hero-visual-img"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
