import React, { useState } from "react";
import { Link, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import authService from "../services/authService";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(location.state?.email || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState(
    location.state?.registered || searchParams.get("registered") === "true"
      ? "Account created successfully! Please log in with your credentials."
      : ""
  );

  // Forgot / Reset Password Modal State
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const redirectUrl = searchParams.get("redirect") || "/";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors([]);

    try {
      const data = await login(email, password);
      if (data.success) {
        if (data.user?.userType === "superadmin" || data.redirect === "/admin/dashboard") {
          navigate("/admin/dashboard");
        } else {
          navigate(redirectUrl);
        }
      } else {
        setErrors(data.errors || [data.error || "Login failed"]);
      }
    } catch (err) {
      if (err.data && err.data.errors) {
        setErrors(err.data.errors);
      } else {
        setErrors([err.message || "Invalid credentials. Please try again."]);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!resetEmail || !newPassword) return;
    setResetSubmitting(true);
    setResetError("");

    try {
      const res = await authService.resetPassword(resetEmail, newPassword);
      if (res && res.success) {
        setEmail(resetEmail);
        setPassword(newPassword);
        setSuccessMsg(res.message || "Password updated successfully! Please click Log in below.");
        setShowResetModal(false);
      } else {
        setResetError(res?.error || "Could not update password. Please check the email.");
      }
    } catch (err) {
      setResetError(err.message || "Failed to reset password.");
    } finally {
      setResetSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        {/* StayNest Logo & Brand */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", marginBottom: "24px" }}>
          <div
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "12px",
              background: "var(--airbnb-gradient)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontSize: "1.25rem",
              boxShadow: "0 4px 14px rgba(255, 56, 92, 0.25)"
            }}
          >
            <i className="fa-solid fa-house-chimney"></i>
          </div>
          <span style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--text-primary)", letterSpacing: "-0.03em" }}>
            staynest
          </span>
        </div>

        {/* Header */}
        <div className="auth-header">
          <h1 className="auth-title">Welcome back</h1>
          <p className="auth-subtitle">Log in to manage your bookings and host properties</p>
        </div>

        {/* Redirect Notice Badges */}
        {redirectUrl.includes("/reserve/") && (
          <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: "12px", padding: "12px 16px", marginBottom: "16px", color: "#1E40AF", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "10px" }}>
            <i className="fa-solid fa-calendar-check" style={{ color: "#3B82F6", fontSize: "1.1rem" }}></i>
            <div>
              <strong>Sign in to Reserve</strong>
              <div style={{ fontSize: "0.78rem", color: "#3B82F6" }}>You will be redirected straight to reserve your stay right after signing in.</div>
            </div>
          </div>
        )}
        {(redirectUrl.includes("/host/addHome") || searchParams.get("mode") === "host") && (
          <div style={{ background: "#FFF1F2", border: "1px solid #FECDD3", borderRadius: "12px", padding: "12px 16px", marginBottom: "16px", color: "#9F1239", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "10px" }}>
            <i className="fa-solid fa-house-chimney" style={{ color: "#E11D48", fontSize: "1.1rem" }}></i>
            <div>
              <strong>Sign in as Host to Post</strong>
              <div style={{ fontSize: "0.78rem", color: "#E11D48" }}>Log in with your Host account to list your rental property.</div>
            </div>
          </div>
        )}


        {/* Success Message */}
        {successMsg && (
          <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: "12px", padding: "12px 16px", marginBottom: "16px", color: "#166534", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "10px" }}>
            <i className="fa-solid fa-circle-check" style={{ color: "#22C55E", fontSize: "1.1rem" }}></i>
            <span>{successMsg}</span>
          </div>
        )}

        {/* Errors */}
        {errors.length > 0 && (
          <div style={{ background: "#FFF1F2", border: "1px solid #FECDD3", borderRadius: "12px", padding: "12px 16px", marginBottom: "16px", color: "#9F1239", fontSize: "0.85rem" }}>
            <ul style={{ paddingLeft: "18px", margin: 0 }}>
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email address</label>
            <div className="input-with-icon-wrapper">
              <span className="input-icon">
                <i className="fa-regular fa-envelope"></i>
              </span>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="form-control"
              />
            </div>
          </div>

          <div className="form-group">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
              <label className="form-label" htmlFor="password" style={{ marginBottom: 0 }}>Password</label>
              <button
                type="button"
                onClick={() => {
                  setResetEmail(email || "");
                  setNewPassword("");
                  setResetError("");
                  setShowResetModal(true);
                }}
                style={{ background: "none", border: "none", fontSize: "11px", color: "var(--airbnb-coral)", textDecoration: "none", cursor: "pointer", padding: 0, fontWeight: 600 }}
              >
                Forgot / Reset password?
              </button>
            </div>
            <div className="input-with-icon-wrapper" style={{ position: "relative" }}>
              <span className="input-icon">
                <i className="fa-solid fa-lock"></i>
              </span>
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="form-control"
                style={{ paddingRight: "40px" }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: "absolute",
                  right: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: "#94A3B8",
                  padding: "4px"
                }}
                title={showPassword ? "Hide password" : "Show password"}
              >
                <i className={showPassword ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"}></i>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-book-now text-sm py-3 mt-2"
            style={{ width: "100%", padding: "12px 20px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
          >
            <span>{submitting ? "Signing in..." : "Log in to StayNest"}</span>
            <i className="fa-solid fa-arrow-right text-xs"></i>
          </button>
        </form>

        {/* Social Logins */}
        <div className="auth-divider">or continue with</div>

        <button
          type="button"
          className="social-auth-btn"
          onClick={() => alert("Demo environment: please use standard email login.")}
        >
          <i className="fa-brands fa-google" style={{ color: "#EA4335" }}></i>
          <span>Continue with Google</span>
        </button>

        <button
          type="button"
          className="social-auth-btn"
          onClick={() => alert("Demo environment: please use standard email login.")}
        >
          <i className="fa-brands fa-apple" style={{ color: "#111827" }}></i>
          <span>Continue with Apple</span>
        </button>

        {/* Footer Switcher */}
        <p style={{ textAlign: "center", fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "24px" }}>
          Don't have a StayNest account?{" "}
          <Link
            to={`/signup?redirect=${encodeURIComponent(redirectUrl)}${searchParams.get("mode") ? `&mode=${searchParams.get("mode")}` : ""}`}
            style={{ color: "var(--airbnb-coral)", fontWeight: 700, textDecoration: "none" }}
          >
            Sign up
          </Link>
        </p>
      </div>

      {/* Forgot / Reset Password Modal */}
      {showResetModal && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 9999,
          padding: "16px"
        }}>
          <div style={{
            background: "#FFFFFF",
            borderRadius: "20px",
            padding: "24px",
            maxWidth: "420px",
            width: "100%",
            boxShadow: "0 20px 40px rgba(0,0,0,0.2)"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 700, margin: 0, color: "#111827" }}>
                <i className="fa-solid fa-key text-rose-500 mr-2"></i>Reset Your Password
              </h3>
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                style={{ background: "none", border: "none", cursor: "pointer", fontSize: "1.2rem", color: "#64748B" }}
              >
                &times;
              </button>
            </div>
            <p style={{ fontSize: "0.82rem", color: "#64748B", marginBottom: "16px" }}>
              Enter your account email and your new password to instantly update your credentials.
            </p>

            {resetError && (
              <div style={{ background: "#FFF1F2", border: "1px solid #FECDD3", borderRadius: "10px", padding: "10px 12px", marginBottom: "14px", color: "#9F1239", fontSize: "0.82rem" }}>
                {resetError}
              </div>
            )}

            <form onSubmit={handleResetSubmit}>
              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label className="form-label" style={{ fontSize: "0.8rem" }}>Account Email</label>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  required
                  placeholder="guest@gmail.com"
                  className="form-control"
                  style={{ fontSize: "0.85rem" }}
                />
              </div>
              <div className="form-group" style={{ marginBottom: "18px" }}>
                <label className="form-label" style={{ fontSize: "0.8rem" }}>New Password (min 6 characters)</label>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  placeholder="e.g. Guest123!"
                  className="form-control"
                  style={{ fontSize: "0.85rem" }}
                />
              </div>

              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="btn-card-details"
                  style={{ padding: "8px 16px", fontSize: "0.85rem" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetSubmitting}
                  className="btn-card-reserve"
                  style={{ padding: "8px 20px", fontSize: "0.85rem" }}
                >
                  {resetSubmitting ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
