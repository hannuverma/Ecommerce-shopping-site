import { useState } from "react";
import { motion } from "framer-motion";
import { Lock, ArrowLeft, LogOut, ShieldAlert } from "lucide-react";
import { authApi } from "../api/client";
import AdminDashboardModal from "./AdminDashboardModal";

export default function AdminRoutePage({
  user,
  authChecking,
  showcaseSettings,
  onAuthSuccess,
  onLogout,
  onRefreshStore,
  onSyncStoreSnapshot,
  onNavigateStore,
  onNotify,
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (authChecking) {
    return (
      <div className="admin-gate-wrapper">
        <div className="admin-gate-card" style={{ textAlign: "center" }}>
          <div
            className="skeleton-shimmer"
            style={{ width: "48px", height: "48px", borderRadius: "50%", margin: "0 auto 1rem" }}
          />
          <h2 style={{ fontSize: "1.65rem", fontWeight: 400 }}>Zylnora Owner Portal</h2>
          <p style={{ fontSize: "0.88rem", color: "var(--text-secondary)", marginTop: "0.4rem" }}>
            Verifying encrypted session...
          </p>
        </div>
      </div>
    );
  }

  if (user?.is_staff) {
    return (
      <AdminDashboardModal
        isOpen
        isRouteView
        onClose={onNavigateStore}
        user={user}
        showcaseSettings={showcaseSettings}
        onRefreshStore={onRefreshStore}
        onSyncStoreSnapshot={onSyncStoreSnapshot}
        onNotify={onNotify}
        onLogout={onLogout}
      />
    );
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const loginRes = await authApi.login(email, password);
      const profile = loginRes?.user || (await authApi.whoami());
      onAuthSuccess(profile);
      if (!profile?.is_staff) {
        setError("Signed in, but this account does not have owner/staff permissions.");
      }
    } catch (err) {
      setError(err.data?.detail || err.message || "Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-gate-wrapper">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="admin-gate-card"
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
          <span
            style={{
              fontSize: "0.68rem",
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: "var(--accent-cognac)",
              fontWeight: 600,
            }}
          >
            Zylnora · /admin
          </span>
          <button
            type="button"
            onClick={onNavigateStore}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              fontSize: "0.78rem",
              color: "var(--text-secondary)",
            }}
          >
            <ArrowLeft size={14} />
            <span>Storefront</span>
          </button>
        </div>

        {user ? (
          <div style={{ textAlign: "center", paddingBlock: "0.5rem" }}>
            <div
              style={{
                width: "54px",
                height: "54px",
                borderRadius: "50%",
                backgroundColor: "rgba(181, 75, 75, 0.1)",
                color: "#b54b4b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 1rem",
              }}
            >
              <ShieldAlert size={24} />
            </div>
            <h1 style={{ fontSize: "1.85rem", fontWeight: 400 }}>Owner Access Required</h1>
            <p style={{ fontSize: "0.88rem", color: "var(--text-secondary)", marginTop: "0.5rem", lineHeight: 1.6 }}>
              You are currently signed in as <strong>{user.email}</strong>, which does not have owner admin privileges.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem", marginTop: "1.5rem" }}>
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={onLogout}
                className="btn-primary btn-sheen"
                style={{ width: "100%" }}
              >
                <LogOut size={15} />
                <span>Sign Out &amp; Use Owner Account</span>
              </motion.button>
              <button
                type="button"
                onClick={onNavigateStore}
                className="btn-secondary"
                style={{ width: "100%" }}
              >
                Return to Zylnora Storefront
              </button>
            </div>
          </div>
        ) : (
          <>
            <div style={{ marginBottom: "1.4rem" }}>
              <div
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "12px",
                  backgroundColor: "var(--bg-secondary)",
                  color: "var(--accent-cognac)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: "0.85rem",
                }}
              >
                <Lock size={19} />
              </div>
              <h1 style={{ fontSize: "2rem", fontWeight: 400 }}>Zylnora Owner Sign In</h1>
              <p style={{ fontSize: "0.86rem", color: "var(--text-secondary)", marginTop: "0.3rem" }}>
                Sign in with your staff or superuser credentials to manage products, showcase items, and announcements.
              </p>
            </div>

            <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
              <div>
                <label className="admin-label">Owner Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@zylnora.com"
                  className="admin-input"
                />
              </div>

              <div>
                <label className="admin-label">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="admin-input"
                />
              </div>

              {error && (
                <p
                  style={{
                    fontSize: "0.8rem",
                    color: "#b54b4b",
                    backgroundColor: "rgba(181,75,75,0.08)",
                    padding: "0.6rem 0.85rem",
                    borderRadius: "10px",
                  }}
                >
                  {error}
                </p>
              )}

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={submitting}
                className="btn-primary btn-sheen"
                style={{ width: "100%", marginTop: "0.25rem" }}
              >
                {submitting ? "Signing in..." : "Enter Owner Studio"}
              </motion.button>
            </form>
          </>
        )}
      </motion.div>
    </div>
  );
}
