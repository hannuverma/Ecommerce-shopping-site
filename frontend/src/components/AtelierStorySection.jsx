import { PackageCheck, Layers, ExternalLink } from "lucide-react";

const HIGHLIGHTS = [
  {
    icon: Layers,
    title: "Quality Materials",
    copy: "Selected fabrics and leather finishes built for daily bags and comfortable home bedding.",
  },
  {
    icon: PackageCheck,
    title: "Multiple Colors & Sizes",
    copy: "Compare color photos directly on each product page and check available sizes before ordering.",
  },
  {
    icon: ExternalLink,
    title: "Trusted Marketplaces",
    copy: "Every Buy Now link takes you directly to the verified Amazon, Flipkart, or Myntra product page.",
  },
];

export default function AtelierStorySection() {
  return (
    <section
      id="atelier"
      style={{
        backgroundColor: "var(--bg-secondary)",
        paddingBlock: "clamp(2.25rem, 5vw, 3.75rem)",
        borderTop: "1px solid var(--border-subtle)",
        borderBottom: "1px solid var(--border-subtle)",
      }}
    >
      <div className="section-container">
        <div style={{ marginBottom: "1.5rem" }}>
          <h2 style={{ fontSize: "clamp(1.35rem, 2.5vw, 1.85rem)", fontWeight: 700 }}>
            Why Shop With Us
          </h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginTop: "0.25rem" }}>
            Simple browsing with direct checkout links to major marketplaces.
          </p>
        </div>

        <div className="pillars-grid">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="pillar-card">
                <div className="pillar-icon-box">
                  <Icon size={19} strokeWidth={1.8} />
                </div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 600 }}>
                  {item.title}
                </h3>
                <p
                  style={{
                    fontSize: "0.86rem",
                    color: "var(--text-secondary)",
                    marginTop: "0.45rem",
                    lineHeight: 1.55,
                  }}
                >
                  {item.copy}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
