import { useState } from "react";
import { ArrowRight, Check, SlidersHorizontal } from "lucide-react";

export default function Footer({ onSelectType, onOpenAdmin, user }) {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
    setTimeout(() => setSubscribed(false), 3200);
  };

  return (
    <footer
      style={{
        backgroundColor: "#111827",
        color: "#f9fafb",
        paddingBlock: "clamp(2.25rem, 5vw, 3.5rem) 1.75rem",
      }}
    >
      <div className="section-container">
        <div className="footer-grid">
          <div>
            <div style={{ fontSize: "1.25rem", fontWeight: 700, letterSpacing: "0.06em" }}>
              ZYLNORA
            </div>
            <p
              style={{
                fontSize: "0.85rem",
                color: "rgba(249, 250, 251, 0.7)",
                marginTop: "0.65rem",
                maxWidth: "34ch",
                lineHeight: 1.55,
              }}
            >
              Handbags and comforters for everyday use, available directly through partner marketplaces.
            </p>
          </div>

          <div>
            <div
              style={{
                fontSize: "0.78rem",
                fontWeight: 600,
                color: "#d1d5db",
                marginBottom: "0.8rem",
              }}
            >
              Categories
            </div>
            <ul
              style={{
                listStyle: "none",
                display: "flex",
                flexDirection: "column",
                gap: "0.55rem",
                fontSize: "0.86rem",
                color: "rgba(249, 250, 251, 0.85)",
              }}
            >
              <li>
                <button
                  type="button"
                  onClick={() => onSelectType("HANDBAG")}
                  className="link-underline"
                >
                  Handbags
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectType("COMFORTER")}
                  className="link-underline"
                >
                  Comforters
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectType("ALL")}
                  className="link-underline"
                >
                  All Products
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div
              style={{
                fontSize: "0.78rem",
                fontWeight: 600,
                color: "#d1d5db",
                marginBottom: "0.8rem",
              }}
            >
              Product Updates
            </div>
            <p
              style={{
                fontSize: "0.84rem",
                color: "rgba(249, 250, 251, 0.7)",
                marginBottom: "0.85rem",
              }}
            >
              Enter your email to get notified when new products or colors arrive.
            </p>
            <form onSubmit={handleSubscribe} className="footer-newsletter-form">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="footer-newsletter-input"
              />
              <button
                type="submit"
                aria-label="Subscribe"
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "8px",
                  backgroundColor: subscribed ? "#15803d" : "#ffffff",
                  color: subscribed ? "#ffffff" : "#111827",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {subscribed ? <Check size={16} /> : <ArrowRight size={16} />}
              </button>
            </form>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: "1.25rem",
            fontSize: "0.78rem",
            color: "rgba(249, 250, 251, 0.58)",
            gap: "0.75rem",
          }}
        >
          <span>© 2026 Zylnora. All rights reserved.</span>
          <button
            type="button"
            onClick={() => onOpenAdmin?.()}
            className="link-underline"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              color: "#e5e7eb",
              fontSize: "0.78rem",
            }}
          >
            <SlidersHorizontal size={12} />
            <span>{user?.is_staff ? "Store Admin" : "Admin Sign In"}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
