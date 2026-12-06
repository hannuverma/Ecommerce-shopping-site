import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, Heart, Menu, X, SlidersHorizontal } from "lucide-react";

const NAV_ITEMS = [
  { id: "ALL", label: "All" },
  { id: "HANDBAG", label: "Handbags" },
  { id: "COMFORTER", label: "Comforters" },
  { id: "ABOUT", label: "About" },
];

export default function Navbar({
  activeType,
  onSelectType,
  wishlistCount,
  onFocusSearch,
  onOpenAdmin,
  user,
  announcements = [],
  announcementEnabled = true,
}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState("ALL");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  const handleNavClick = (item) => {
    setActiveNav(item.id);
    setMobileMenuOpen(false);
    if (item.id === "ABOUT") {
      setTimeout(() => {
        document.getElementById("atelier")?.scrollIntoView({ behavior: "smooth" });
      }, 80);
    } else {
      onSelectType(item.id);
      setTimeout(() => {
        document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
      }, 80);
    }
  };

  const activeAnnouncements = announcements.filter((a) => a.is_active !== false);
  const showAnnouncementBar = announcementEnabled && activeAnnouncements.length > 0;
  const isOwner = Boolean(user?.is_staff);

  return (
    <>
      {showAnnouncementBar && (
        <div className="announcement-bar">
          <div className="marquee-track">
            {[0, 1].map((dup) => (
              <div key={dup} style={{ display: "flex" }}>
                {activeAnnouncements.map((item) => (
                  <span key={`${dup}-${item.id}`} className="announcement-item">
                    {item.text} <span className="announcement-dot" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Header */}
      <header className={`site-header ${scrolled ? "scrolled" : ""}`}>
        <div className="section-container nav-inner">
          {/* Left Navigation (Desktop) */}
          <nav className="nav-links" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const isSelected =
                item.id === "ABOUT"
                  ? activeNav === "ABOUT"
                  : activeType === item.id && activeNav !== "ABOUT";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item)}
                  className={`nav-link-btn ${isSelected ? "active" : ""}`}
                >
                  {item.label}
                  {isSelected && <span className="nav-active-bar" />}
                </button>
              );
            })}
          </nav>

          {/* Left Mobile Menu Trigger */}
          <button
            type="button"
            className="icon-pill-btn mobile-menu-btn"
            aria-label="Open Navigation Menu"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu size={20} strokeWidth={1.8} />
          </button>

          {/* Center Brand */}
          <a href="#top" className="brand-logo" onClick={() => setActiveNav("ALL")}>
            <span className="brand-title">Zylnora</span>
          </a>

          {/* Right Utility Actions */}
          <div className="nav-actions">
            {isOwner && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="icon-pill-btn"
                title="Open Store Admin"
                style={{
                  backgroundColor: "var(--bg-secondary)",
                  border: "1px solid var(--border-strong)",
                  fontWeight: 600,
                }}
              >
                <SlidersHorizontal size={15} strokeWidth={1.8} />
                <span className="admin-nav-btn-label" style={{ fontSize: "0.78rem" }}>
                  Admin
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onFocusSearch}
              className="icon-pill-btn"
              aria-label="Search catalog"
              title="Search catalog"
            >
              <Search size={18} strokeWidth={1.8} />
            </button>

            <div
              className="icon-pill-btn wishlist-nav-btn"
              title="Saved items"
              style={{ cursor: "default" }}
            >
              <Heart
                size={18}
                strokeWidth={1.8}
                fill={wishlistCount > 0 ? "var(--text-primary)" : "none"}
                color="currentColor"
              />
              {wishlistCount > 0 && (
                <span className="tabular-nums" style={{ fontSize: "0.76rem", fontWeight: 600 }}>
                  {wishlistCount}
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Clean Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="mobile-menu-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
          >
            <div className="mobile-menu-header">
              <span className="brand-title" style={{ fontSize: "1.1rem" }}>
                Zylnora
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close Menu"
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "8px",
                  backgroundColor: "var(--bg-secondary)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="mobile-menu-body">
              <div>
                {NAV_ITEMS.map((item) => {
                  const isSelected =
                    item.id === "ABOUT"
                      ? activeNav === "ABOUT"
                      : activeType === item.id && activeNav !== "ABOUT";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item)}
                      className={`mobile-menu-link ${isSelected ? "active" : ""}`}
                    >
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mobile-menu-footer">
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAdmin();
                    }}
                    className="btn-primary"
                    style={{ width: "100%" }}
                  >
                    <SlidersHorizontal size={16} />
                    <span>Open Store Admin</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onFocusSearch();
                  }}
                  className="btn-secondary"
                  style={{ width: "100%" }}
                >
                  <Search size={16} />
                  <span>Search Products</span>
                </button>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.75rem 1rem",
                    borderRadius: "10px",
                    border: "1px solid var(--border-subtle)",
                    fontSize: "0.82rem",
                    color: "var(--text-secondary)",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                    <Heart
                      size={15}
                      fill={wishlistCount > 0 ? "var(--text-primary)" : "none"}
                    />
                    <span>Saved Wishlist</span>
                  </span>
                  <strong style={{ color: "var(--text-primary)" }}>{wishlistCount} items</strong>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
