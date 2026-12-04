import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ProfilePicModal from "./ProfilePicModal";

export default function Navbar() {
  const { user, isLoggedIn, logout } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const dropdownRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  const pathname = location.pathname;

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close dropdown on route change
  useEffect(() => {
    setDropdownOpen(false);
  }, [location]);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <>
      <header className="airbnb-nav-header" style={{ position: "sticky", top: 0, zIndex: 1000 }}>
        <div className="airbnb-nav-container">
          {/* Logo */}
          <Link to="/" className="airbnb-logo-link">
            <div className="airbnb-logo-icon">
              <i className="fa-solid fa-house-chimney"></i>
            </div>
            <div className="airbnb-logo-text">
              staynest
              <span className="airbnb-logo-tag">Stays</span>
            </div>
          </Link>

          {/* StayNest Iconic Search Pill (Center) */}
          <Link to="/#explore-stays" className="airbnb-search-pill" aria-label="Search stays">
            {/* Desktop & Tablet Search Segment View */}
            <div className="search-pill-desktop">
              <span className="search-pill-segment">Anywhere</span>
              <span className="search-pill-divider"></span>
              <span className="search-pill-segment">Any week</span>
              <span className="search-pill-divider hide-tablet"></span>
              <span className="search-pill-segment hide-tablet" style={{ color: "var(--text-secondary)", fontWeight: 400 }}>
                Add guests
              </span>
            </div>

            {/* Mobile Search Compact View */}
            <div className="search-pill-mobile">
              <div className="search-pill-mobile-icon">
                <i className="fa-solid fa-magnifying-glass"></i>
              </div>
              <div className="search-pill-mobile-text">
                <span className="search-pill-mobile-title">Where to?</span>
                <span className="search-pill-mobile-sub">Anywhere · Any week · Add guests</span>
              </div>
            </div>

            <button type="button" className="search-pill-btn" aria-label="Search">
              <i className="fa-solid fa-magnifying-glass"></i>
            </button>
          </Link>

          {/* Right Navigation Actions */}
          <div className="airbnb-nav-actions">
            {isLoggedIn && user && user.userType === "superadmin" ? (
              <Link
                to="/admin/dashboard"
                className="btn-admin-nav-pill"
              >
                <i className="fa-solid fa-shield-halved text-xs mr-1.5" style={{ color: "#4F46E5" }}></i>
                <span>Super Admin Console</span>
              </Link>
            ) : isLoggedIn && user && user.userType === "host" ? (
              <>
                {/* Host Quick Links */}
                <Link
                  to="/host/host-home-list"
                  className={`btn-host-switch ${pathname.includes("/host/host-home-list") ? "font-bold" : ""}`}
                >
                  <i className="fa-solid fa-chart-line text-xs mr-1 text-gray-600"></i>
                  <span>Dashboard</span>
                </Link>
                <Link to="/host/addHome" className="btn-host-switch btn-host-accent">
                  <i className="fa-solid fa-plus text-xs mr-1"></i>
                  <span>Post Home</span>
                </Link>
              </>
            ) : !isLoggedIn ? (
              /* Become a Host CTA only for guests who are NOT logged in yet */
              <Link to="/login?redirect=%2Fhost%2FaddHome&mode=host" className="btn-host-switch">
                <span>List your home</span>
              </Link>
            ) : (
              /* Guest Links if Logged In as Guest */
              <>
                <Link to="/favourite-list" className="btn-host-switch" title="Wishlists">
                  <i
                    className="fa-solid fa-heart text-xs mr-1"
                    style={{ color: pathname === "/favourite-list" ? "#FF385C" : "#717171" }}
                  ></i>
                  <span>Wishlists</span>
                </Link>
                <Link to="/bookings" className="btn-host-switch" title="Trips">
                  <i
                    className="fa-solid fa-suitcase text-xs mr-1"
                    style={{ color: pathname === "/bookings" ? "#FF385C" : "#717171" }}
                  ></i>
                  <span>Trips</span>
                </Link>
              </>
            )}

            {/* User Menu Dropdown Pill Wrapper */}
            <div className="airbnb-user-menu-wrapper" ref={dropdownRef}>
              <button
                id="userMenuToggleBtn"
                type="button"
                className="airbnb-user-pill"
                aria-label="User navigation menu"
                onClick={() => setDropdownOpen(!dropdownOpen)}
              >
                <i className="fa-solid fa-bars" style={{ fontSize: "0.85rem", color: "#222222" }}></i>
                <div className={`user-avatar-badge ${isLoggedIn && user && user.userType === "host" ? "host" : ""}`}>
                  {isLoggedIn && user && user.profilePic ? (
                    <img
                      src={user.profilePic}
                      alt={user.firstName}
                      className="user-avatar-img"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : isLoggedIn && user && user.firstName ? (
                    user.firstName.charAt(0).toUpperCase()
                  ) : (
                    <i className="fa-solid fa-user" style={{ fontSize: "0.75rem" }}></i>
                  )}
                </div>
              </button>

              {/* Dropdown Menu (Clean White StayNest Card) */}
              <div id="userMenuDropdown" className={`airbnb-dropdown-menu ${dropdownOpen ? "" : "hidden"}`}>
                {isLoggedIn && user ? (
                  <>
                    <div className="dropdown-user-header">
                      <div className="dropdown-user-header-top">
                        <div className="dropdown-user-avatar-wrap">
                          <div
                            className={`user-avatar-badge dropdown-avatar-badge ${user.userType === "host" ? "host" : ""}`}
                          >
                            {user.profilePic ? (
                              <img
                                src={user.profilePic}
                                alt={user.firstName}
                                className="user-avatar-img"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : user.firstName ? (
                              user.firstName.charAt(0).toUpperCase()
                            ) : (
                              "U"
                            )}
                          </div>
                          <button
                            type="button"
                            className="avatar-camera-btn"
                            title="Update Profile Photo"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowProfileModal(true);
                              setDropdownOpen(false);
                            }}
                          >
                            <i className="fa-solid fa-camera"></i>
                          </button>
                        </div>
                        <div className="dropdown-user-info">
                          <p className="dropdown-user-sub">Signed in as</p>
                          <p className="dropdown-user-name">
                            {user.firstName} {user.lastName || ""}
                          </p>
                          <span
                            className="dropdown-user-badge"
                            style={{
                              backgroundColor: user.userType === "superadmin" ? "#FFF1F2" : user.userType === "host" ? "#F3E8FF" : "#FFE4E6",
                              color: user.userType === "superadmin" ? "#E11D48" : user.userType === "host" ? "#7E22CE" : "#BE123C",
                              border: user.userType === "superadmin" ? "1px solid #FECDD3" : user.userType === "host" ? "1px solid #E9D5FF" : "1px solid #FECDD3"
                            }}
                          >
                            {user.userType} account
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="dropdown-menu-item"
                      onClick={() => {
                        setShowProfileModal(true);
                        setDropdownOpen(false);
                      }}
                    >
                      <span className="dropdown-menu-item-icon">
                        <i className="fa-solid fa-camera" style={{ color: "#FF385C" }}></i>
                      </span>
                      <span>Update profile photo</span>
                    </button>

                    <Link
                      to="/home-list"
                      className="dropdown-menu-item"
                      onClick={() => setDropdownOpen(false)}
                    >
                      <span className="dropdown-menu-item-icon">
                        <i className="fa-solid fa-compass"></i>
                      </span>
                      <span>Explore all stays</span>
                    </Link>

                    {user.userType === "guest" && (
                      <>
                        <Link
                          to="/favourite-list"
                          className="dropdown-menu-item"
                          onClick={() => setDropdownOpen(false)}
                        >
                          <span className="dropdown-menu-item-icon">
                            <i className="fa-solid fa-heart" style={{ color: "#FF385C" }}></i>
                          </span>
                          <span>My Wishlists</span>
                        </Link>
                        <Link
                          to="/bookings"
                          className="dropdown-menu-item"
                          onClick={() => setDropdownOpen(false)}
                        >
                          <span className="dropdown-menu-item-icon">
                            <i className="fa-solid fa-suitcase" style={{ color: "#0284C7" }}></i>
                          </span>
                          <span>My Bookings / Trips</span>
                        </Link>
                      </>
                    )}

                    {user.userType === "host" && (
                      <>
                        <Link
                          to="/host/host-home-list"
                          className="dropdown-menu-item"
                          onClick={() => setDropdownOpen(false)}
                        >
                          <span className="dropdown-menu-item-icon">
                            <i className="fa-solid fa-house-chimney" style={{ color: "#D97706" }}></i>
                          </span>
                          <span>Host Dashboard</span>
                        </Link>
                        <Link
                          to="/host/addHome"
                          className="dropdown-menu-item"
                          onClick={() => setDropdownOpen(false)}
                        >
                          <span className="dropdown-menu-item-icon">
                            <i className="fa-solid fa-plus" style={{ color: "#E11D48" }}></i>
                          </span>
                          <span>Post New Listing</span>
                        </Link>
                      </>
                    )}

                    {user.userType === "superadmin" && (
                      <Link
                        to="/admin/dashboard"
                        className="dropdown-menu-item"
                        onClick={() => setDropdownOpen(false)}
                        style={{ background: "#FFF1F2", color: "#E11D48", fontWeight: 700 }}
                      >
                        <span className="dropdown-menu-item-icon">
                          <i className="fa-solid fa-shield-halved" style={{ color: "#E11D48" }}></i>
                        </span>
                        <span>Super Admin Dashboard</span>
                      </Link>
                    )}

                    <div className="dropdown-menu-divider"></div>

                    <button
                      type="button"
                      className="dropdown-menu-item logout-action"
                      onClick={handleLogout}
                    >
                      <span className="dropdown-menu-item-icon">
                        <i className="fa-solid fa-arrow-right-from-bracket"></i>
                      </span>
                      <span>Log out</span>
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/signup"
                      className="dropdown-menu-item highlight-bold"
                      onClick={() => setDropdownOpen(false)}
                    >
                      <span className="dropdown-menu-item-icon">
                        <i className="fa-solid fa-user-plus"></i>
                      </span>
                      <span>Sign up</span>
                    </Link>
                    <Link
                      to="/login"
                      className="dropdown-menu-item"
                      onClick={() => setDropdownOpen(false)}
                    >
                      <span className="dropdown-menu-item-icon">
                        <i className="fa-solid fa-arrow-right-to-bracket" style={{ color: "#FF385C" }}></i>
                      </span>
                      <span>Log in</span>
                    </Link>

                    <div className="dropdown-menu-divider"></div>

                    <Link
                      to={!isLoggedIn ? "/login?redirect=%2Fhost%2FaddHome&mode=host" : "/host/addHome"}
                      className="dropdown-menu-item"
                      onClick={() => setDropdownOpen(false)}
                    >
                      <span className="dropdown-menu-item-icon">
                        <i className="fa-solid fa-house"></i>
                      </span>
                      <span>List your home</span>
                    </Link>
                    <Link
                      to="/home-list"
                      className="dropdown-menu-item"
                      onClick={() => setDropdownOpen(false)}
                    >
                      <span className="dropdown-menu-item-icon">
                        <i className="fa-solid fa-circle-question"></i>
                      </span>
                      <span>Help Center</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (Visible strictly on mobile <= 768px via index.css) */}
      <nav className="airbnb-mobile-bottom-bar" aria-label="Mobile navigation">
        <Link
          to="/home-list"
          className={`mobile-bottom-tab ${
            pathname === "/" || pathname === "/home-list" ? "active" : ""
          }`}
        >
          <i className="fa-solid fa-magnifying-glass"></i>
          <span>Explore</span>
        </Link>

        {isLoggedIn && user && user.userType === "guest" ? (
          <>
            <Link
              to="/favourite-list"
              className={`mobile-bottom-tab ${pathname === "/favourite-list" ? "active" : ""}`}
            >
              <i className="fa-regular fa-heart"></i>
              <span>Wishlists</span>
            </Link>
            <Link
              to="/bookings"
              className={`mobile-bottom-tab ${pathname === "/bookings" ? "active" : ""}`}
            >
              <i className="fa-solid fa-suitcase"></i>
              <span>Trips</span>
            </Link>
          </>
        ) : isLoggedIn && user && user.userType === "host" ? (
          <>
            <Link
              to="/host/host-home-list"
              className={`mobile-bottom-tab ${pathname.includes("/host/host-home-list") ? "active" : ""}`}
            >
              <i className="fa-solid fa-chart-line"></i>
              <span>Dashboard</span>
            </Link>
            <Link
              to="/host/addHome"
              className={`mobile-bottom-tab ${pathname === "/host/addHome" ? "active" : ""}`}
            >
              <i className="fa-solid fa-plus-circle"></i>
              <span>Post Home</span>
            </Link>
          </>
        ) : (
          <>
            <Link
              to="/login"
              className={`mobile-bottom-tab ${pathname === "/login" ? "active" : ""}`}
            >
              <i className="fa-regular fa-heart"></i>
              <span>Wishlists</span>
            </Link>
            <Link to={!isLoggedIn ? "/login?redirect=%2Fhost%2FaddHome&mode=host" : "/host/addHome"} className="mobile-bottom-tab">
              <i className="fa-solid fa-house"></i>
              <span>Host</span>
            </Link>
          </>
        )}

        {/* Mobile Profile Tab that toggles the user menu dropdown */}
        <button
          type="button"
          id="mobileProfileTab"
          className={`mobile-bottom-tab ${
            pathname === "/login" || pathname === "/signup" ? "active" : ""
          }`}
          aria-label="User Profile"
          onClick={() => setDropdownOpen(!dropdownOpen)}
        >
          <i className="fa-regular fa-circle-user"></i>
          <span>{isLoggedIn && user ? "Profile" : "Log in"}</span>
        </button>
      </nav>

      {/* Profile Picture Upload & Management Modal */}
      <ProfilePicModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />
    </>
  );
}
