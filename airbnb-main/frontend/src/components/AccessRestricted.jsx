import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AccessRestricted({
  title = "This page is not accessible for you",
  subtitle = "Host accounts cannot access guest travel trips and itineraries. You can view all upcoming guest reservations and booked stays in your Host Dashboard.",
  badge = "Access Restricted · Host Account",
  icon = "fa-solid fa-lock",
  primaryText = "Go to Host Dashboard",
  primaryTo = "/host/host-home-list",
  secondaryText = "Explore All Stays",
  secondaryTo = "/home-list",
  mode = "guest" // "guest" | "host" | "auth"
}) {
  const { user, isLoggedIn } = useAuth();

  // If user is not logged in at all, auto-switch to "auth" mode unless overridden
  const effectiveMode = !isLoggedIn || !user ? "auth" : mode;

  return (
    <div className="access-restricted-wrapper">
      <div className="access-restricted-card">
        {/* Centered Circular Icon Badge */}
        <div className={`access-restricted-icon-bubble ${effectiveMode === "superadmin" ? "superadmin" : ""}`}>
          <i className={effectiveMode === "auth" ? "fa-solid fa-user-lock" : effectiveMode === "superadmin" ? "fa-solid fa-shield-halved" : icon}></i>
        </div>

        {/* Small Status Pill */}
        <div className={`access-restricted-pill ${effectiveMode === "superadmin" ? "superadmin" : ""}`}>
          <i className="fa-solid fa-lock" style={{ fontSize: "10px" }}></i>
          <span>{badge}</span>
        </div>

        {/* Headline */}
        <h1 className="access-restricted-title">{title}</h1>

        {/* Subtitle */}
        <p className="access-restricted-sub">{subtitle}</p>

        {/* Explanation Alert Box */}
        <div className={`access-restricted-banner ${effectiveMode === "superadmin" ? "superadmin" : ""}`}>
          <i className="fa-solid fa-shield-halved"></i>
          <div>
            {effectiveMode === "auth" ? (
              <>
                <strong>Authentication Required:</strong> You are currently browsing as an unauthenticated guest visitor.
                Please log in with your credentials or create a new account to publish listings, manage reservations, or access your itineraries.
              </>
            ) : effectiveMode === "superadmin" ? (
              <>
                <strong>Super Administrator Restriction:</strong> You are currently signed in as{" "}
                <strong>{user?.firstName ? `${user.firstName} ${user.lastName || ""}` : "Super Admin"}</strong> (
                <strong>ROOT SUPER ADMIN ACCOUNT: {user?.email}</strong>). Super administrator accounts oversee platform
                moderation, accounts, and financial volume. Personal travel bookings, guest trips, and personal host publishing are disabled for this account.
              </>
            ) : effectiveMode === "host" ? (
              <>
                <strong>Account Role Restriction:</strong> You are currently signed in as{" "}
                <strong>{user?.firstName ? `${user.firstName} ${user.lastName || ""}` : "Guest"}</strong> (
                <strong>GUEST / TRAVELER ACCOUNT</strong>). Host operations, listing management, and property publishing require a Host account.
              </>
            ) : (
              <>
                <strong>Account Role Restriction:</strong> You are currently signed in as{" "}
                <strong>{user?.firstName ? `${user.firstName} ${user.lastName || ""}` : "Host"}</strong> (
                <strong>HOST ACCOUNT</strong>). Host accounts are configured for listing properties, managing calendars,
                and tracking payouts. Guest features such as booking stays, viewing travel itineraries, and saving wishlists
                require a traveler/guest account.
              </>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="access-restricted-actions">
          <Link to={primaryTo} className="btn-restricted-primary">
            <i className={effectiveMode === "auth" ? "fa-solid fa-right-to-bracket" : effectiveMode === "superadmin" ? "fa-solid fa-table-columns" : "fa-solid fa-chart-line"}></i>
            <span>{primaryText}</span>
          </Link>

          <Link to={secondaryTo} className="btn-restricted-secondary">
            <i className="fa-solid fa-compass"></i>
            <span>{secondaryText}</span>
          </Link>
        </div>

        {/* Footer info */}
        <div className="access-restricted-footer">
          {isLoggedIn && user ? (
            <>
              <span>
                Signed in as <strong>{user?.email}</strong> ({user?.userType})
              </span>
              <span>&middot;</span>
              {user.userType === "superadmin" ? (
                <Link to="/admin/dashboard" style={{ color: "#E11D48", fontWeight: 700, textDecoration: "none" }}>
                  Super Admin Console
                </Link>
              ) : user.userType === "host" ? (
                <Link to="/host/addHome" style={{ color: "#E11D48", fontWeight: 700, textDecoration: "none" }}>
                  + Post Listing
                </Link>
              ) : (
                <Link to="/home-list" style={{ color: "#E11D48", fontWeight: 700, textDecoration: "none" }}>
                  Explore Stays
                </Link>
              )}
            </>
          ) : (
            <>
              <span>Need an account?</span>
              <span>&middot;</span>
              <Link to="/signup" style={{ color: "#E11D48", fontWeight: 700, textDecoration: "none" }}>
                Create Free Account
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
