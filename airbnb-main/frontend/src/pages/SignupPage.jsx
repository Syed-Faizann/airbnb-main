import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const redirectUrl = searchParams.get("redirect") || "/";
  const mode = searchParams.get("mode");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [userType, setUserType] = useState(
    mode === "host" || searchParams.get("userType") === "host" ? "host" : "guest"
  );
  const [terms, setTerms] = useState(false);

  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);

    if (password !== confirmPassword) {
      setErrors(["Passwords do not match"]);
      return;
    }

    if (!terms) {
      setErrors(["You must agree to the StayNest Terms of Service"]);
      return;
    }

    setSubmitting(true);
    try {
      const data = await signup({
        firstName,
        lastName,
        email,
        password,
        confirmPassword,
        userType,
        terms
      });

      if (data.success) {
        navigate(`/login?redirect=${encodeURIComponent(redirectUrl)}${mode ? `&mode=${mode}` : ""}&registered=true`, {
          state: { registered: true, email }
        });
      } else {
        setErrors(data.errors || [data.error || "Signup failed"]);
      }
    } catch (err) {
      if (err.data && err.data.errors) {
        setErrors(err.data.errors);
      } else {
        setErrors([err.message || "Something went wrong during sign up."]);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card" style={{ maxWidth: "520px" }}>
        {/* Brand Logo */}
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
          <h1 className="auth-title">Create your account</h1>
          <p className="auth-subtitle">Join StayNest to book dream vacations or host your rental flat</p>
        </div>

        {/* Contextual Notice */}
        {redirectUrl.includes("/reserve/") && (
          <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: "12px", padding: "12px 16px", marginBottom: "16px", color: "#1E40AF", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "10px" }}>
            <i className="fa-solid fa-calendar-check" style={{ color: "#3B82F6", fontSize: "1.1rem" }}></i>
            <div>
              <strong>Sign up to Reserve</strong>
              <div style={{ fontSize: "0.78rem", color: "#3B82F6" }}>Create your account to complete your stay reservation!</div>
            </div>
          </div>
        )}
        {(redirectUrl.includes("/host/addHome") || mode === "host") && (
          <div style={{ background: "#FFF1F2", border: "1px solid #FECDD3", borderRadius: "12px", padding: "12px 16px", marginBottom: "16px", color: "#9F1239", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "10px" }}>
            <i className="fa-solid fa-house-chimney" style={{ color: "#E11D48", fontSize: "1.1rem" }}></i>
            <div>
              <strong>Sign up as Host</strong>
              <div style={{ fontSize: "0.78rem", color: "#E11D48" }}>Create your Host account to start posting and hosting properties!</div>
            </div>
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
          {/* First & Last Name */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="firstName">First name</label>
              <div className="input-with-icon-wrapper">
                <span className="input-icon">
                  <i className="fa-solid fa-user"></i>
                </span>
                <input
                  type="text"
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Jane"
                  required
                  className="form-control"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="lastName">Last name</label>
              <div className="input-with-icon-wrapper">
                <span className="input-icon">
                  <i className="fa-solid fa-user"></i>
                </span>
                <input
                  type="text"
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Doe"
                  required
                  className="form-control"
                />
              </div>
            </div>
          </div>

          {/* Email */}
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

          {/* Password */}
          <div className="form-group">
            <label className="form-label" htmlFor="password">Password (min 8 chars)</label>
            <div className="input-with-icon-wrapper">
              <span className="input-icon">
                <i className="fa-solid fa-lock"></i>
              </span>
              <input
                type="password"
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 chars, 1 uppercase & 1 number"
                required
                className="form-control"
              />
            </div>
          </div>

          {/* Confirm Password */}
          <div className="form-group">
            <label className="form-label" htmlFor="confirmPassword">Confirm password</label>
            <div className="input-with-icon-wrapper">
              <span className="input-icon">
                <i className="fa-solid fa-lock"></i>
              </span>
              <input
                type="password"
                id="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                required
                className="form-control"
              />
            </div>
          </div>

          {/* User Role Choice */}
          <div className="form-group">
            <label className="form-label">I want to primarily</label>
            <div className="user-type-selector">
              <label
                className={`user-type-card-label ${userType === "guest" ? "selected" : ""}`}
                onClick={() => setUserType("guest")}
              >
                <input
                  type="radio"
                  name="userType"
                  value="guest"
                  checked={userType === "guest"}
                  onChange={() => setUserType("guest")}
                  style={{ display: "none" }}
                />
                <i className="fa-solid fa-compass" style={{ fontSize: "1.25rem", color: "#FF385C" }}></i>
                <span style={{ fontSize: "13px", fontWeight: 700, color: "#222222" }}>Book as Guest</span>
                <span style={{ fontSize: "11px", color: "#717171" }}>Find vacation stays</span>
              </label>

              <label
                className={`user-type-card-label ${userType === "host" ? "selected" : ""}`}
                onClick={() => setUserType("host")}
              >
                <input
                  type="radio"
                  name="userType"
                  value="host"
                  checked={userType === "host"}
                  onChange={() => setUserType("host")}
                  style={{ display: "none" }}
                />
                <i className="fa-solid fa-house-chimney" style={{ fontSize: "1.25rem", color: "#7C3AED" }}></i>
                <span style={{ fontSize: "13px", fontWeight: 700, color: "#222222" }}>Host my Place</span>
                <span style={{ fontSize: "11px", color: "#717171" }}>Post flats & houses</span>
              </label>
            </div>
          </div>

          {/* Terms & Conditions */}
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", margin: "4px 0" }}>
            <input
              type="checkbox"
              id="terms"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              required
              style={{ marginTop: "3px" }}
            />
            <label htmlFor="terms" style={{ fontSize: "12px", color: "#717171", lineHeight: 1.4 }}>
              I agree to the <a href="#" style={{ color: "#FF385C" }}>StayNest Terms of Service</a>,{" "}
              <a href="#" style={{ color: "#FF385C" }}>Payments Terms</a>, and{" "}
              <a href="#" style={{ color: "#FF385C" }}>Privacy Policy</a>.
            </label>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={submitting}
            className="btn-book-now text-sm py-3 mt-2"
            style={{ width: "100%", padding: "12px 20px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
          >
            <span>{submitting ? "Creating account..." : "Create Account"}</span>
            <i className="fa-solid fa-arrow-right text-xs"></i>
          </button>
        </form>

        {/* Footer Switcher */}
        <p style={{ textAlign: "center", fontSize: "12px", color: "#717171", marginTop: "20px" }}>
          Already have an account?{" "}
          <Link
            to={`/login?redirect=${encodeURIComponent(redirectUrl)}${mode ? `&mode=${mode}` : ""}`}
            style={{ color: "#FF385C", fontWeight: 700, textDecoration: "none" }}
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
