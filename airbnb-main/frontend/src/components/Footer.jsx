import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Footer() {
  const { user, isLoggedIn } = useAuth();

  return (
    <footer className="airbnb-global-footer">
      <div className="airbnb-footer-container">
        <div className="footer-left-col">
          <Link to="/" className="footer-brand-logo">
            <i className="fa-solid fa-house-chimney"></i>
            <span>staynest</span>
          </Link>
          <div className="footer-copyright-links">
            <span>© 2026 StayNest, Inc.</span>
            <span>·</span>
            <a href="#">Privacy</a>
            <span>·</span>
            <a href="#">Terms</a>
            <span>·</span>
            <a href="#">Sitemap</a>
          </div>
        </div>
        <div className="footer-right-col">
          <span className="footer-locale-btn">
            <i className="fa-solid fa-globe"></i> English (US)
          </span>
          <span className="footer-locale-btn">$ USD</span>
          {(!isLoggedIn || (user && user.userType === "host")) && (
            <Link to={!isLoggedIn ? "/login?redirect=%2Fhost%2FaddHome&mode=host" : "/host/addHome"} className="hover:text-rose-500 transition-colors" style={{ textDecoration: "none", color: "inherit", fontWeight: 600 }}>
              Become a Host
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}
