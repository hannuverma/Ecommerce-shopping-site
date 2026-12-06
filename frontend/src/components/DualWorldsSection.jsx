import { ArrowUpRight } from "lucide-react";

const CATEGORIES = [
  {
    type: "HANDBAG",
    title: "Handbags",
    description: "Totes, satchels, and everyday crossbody bags.",
    image: "/images/bag-tote-cognac.jpg",
  },
  {
    type: "COMFORTER",
    title: "Comforters",
    description: "Soft all-season and winter comforters in multiple sizes.",
    image: "/images/comforter-ivory-down.jpg",
  },
];

export default function DualWorldsSection({ onSelectWorld }) {
  return (
    <section style={{ paddingBlock: "clamp(1.75rem, 4vw, 3rem)" }}>
      <div className="section-container">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            marginBottom: "1.25rem",
            flexWrap: "wrap",
            gap: "0.75rem",
          }}
        >
          <div>
            <h2 style={{ fontSize: "clamp(1.4rem, 2.6vw, 1.95rem)", fontWeight: 700 }}>
              Shop by Category
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginTop: "0.2rem" }}>
              Pick a category to filter the catalog below.
            </p>
          </div>
        </div>

        <div className="dual-grid">
          {CATEGORIES.map((world) => (
            <div
              key={world.type}
              onClick={() => onSelectWorld(world.type)}
              className="world-card group"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectWorld(world.type);
                }
              }}
            >
              <img
                src={world.image}
                alt={world.title}
                className="editorial-img-zoom"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
              <div className="world-card-overlay">
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-end",
                    justifyContent: "space-between",
                    width: "100%",
                    gap: "0.75rem",
                  }}
                >
                  <div>
                    <h3 style={{ fontSize: "clamp(1.2rem, 2vw, 1.65rem)", fontWeight: 700, lineHeight: 1.2 }}>
                      {world.title}
                    </h3>
                    <p
                      style={{
                        fontSize: "0.86rem",
                        color: "rgba(255, 255, 255, 0.88)",
                        maxWidth: "38ch",
                        marginTop: "0.25rem",
                        lineHeight: 1.45,
                      }}
                    >
                      {world.description}
                    </p>
                  </div>

                  <div className="world-arrow-pill">
                    <ArrowUpRight size={18} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
