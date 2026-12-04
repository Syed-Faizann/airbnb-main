import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import hostService from "../services/hostService";
import { useAuth } from "../context/AuthContext";
import AccessRestricted from "../components/AccessRestricted";

export default function HostDashboardPage({ initialTab }) {
  const { user, isLoggedIn, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Tab navigation: 'dashboard' | 'listings' | 'bookings' | 'revenue' | 'reviews' | 'settings'
  const derivedTab = initialTab || (location.pathname.includes("/revenue") ? "revenue" : (searchParams.get("tab") || "listings"));
  const [activeTab, setActiveTab] = useState(derivedTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    } else if (location.pathname.includes("/revenue")) {
      setActiveTab("revenue");
    }
    setMobileMenuOpen(false);
  }, [initialTab, location.pathname]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [period, setPeriod] = useState("3 Months");

  // Host Data state
  const [homes, setHomes] = useState([]);
  const [hostBookings, setHostBookings] = useState([]);
  const [hostReviews, setHostReviews] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  // Copy Booking ID state
  const [copiedId, setCopiedId] = useState(null);

  const handleCopyBookingId = (ref) => {
    if (!ref) return;
    navigator.clipboard.writeText(ref);
    setCopiedId(ref);
    setTimeout(() => {
      setCopiedId((prev) => (prev === ref ? null : prev));
    }, 2500);
  };

  const fetchHostData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await hostService.getHostHomes();
      setHomes(data.registerHomes || []);
      setHostBookings(data.hostBookings || []);
      setHostReviews(data.hostReviews || []);
      setAnalytics(data.analytics || null);
    } catch (err) {
      console.error("Error fetching host homes:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && isLoggedIn && user?.userType === "host") {
      fetchHostData();
    }
  }, [authLoading, isLoggedIn, user, fetchHostData]);

  const handleDeleteHome = async (id, title) => {
    if (!window.confirm(`Are you sure you want to permanently delete "${title}"?`)) {
      return;
    }
    try {
      await hostService.deleteHome(id);
      fetchHostData();
    } catch (err) {
      console.error("Error deleting home:", err);
      alert(err.message || "Failed to delete listing");
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  // Filtered Listings
  const filteredHomes = useMemo(() => {
    return homes.filter((h) => {
      return (
        searchQuery === "" ||
        h.houseName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        h.location?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        h.category?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [homes, searchQuery]);

  // Filtered Bookings
  const filteredBookings = useMemo(() => {
    return hostBookings.filter((b) => {
      const homeName = b.home?.houseName || "";
      return (
        searchQuery === "" ||
        homeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.guestName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.guestEmail?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [hostBookings, searchQuery]);

  // KPI & Financial Calculations
  const totalListingsCount = analytics?.totalListings ?? homes.length;
  const activeResCount =
    analytics?.activeReservationsCount ??
    hostBookings.filter((b) => b.status === "Confirmed").length;
  const revenueVal = analytics?.totalRevenue ?? analytics?.estMonthlyRevenue ?? 0;
  const avgRatingVal =
    analytics?.avgRating && Number(analytics.avgRating) > 0
      ? Number(analytics.avgRating).toFixed(2)
      : "5.00";
  const totalReviewsCount = analytics?.totalReviewsCount ?? hostReviews.length;

  const confirmedHostBookings = useMemo(() => {
    return hostBookings.filter((b) => b.status === "Confirmed");
  }, [hostBookings]);

  const totalHostPayoutVal = useMemo(() => {
    return confirmedHostBookings.reduce((acc, b) => {
      if (b.hostPayout !== undefined && b.hostPayout > 0) return acc + b.hostPayout;
      const base = b.basePrice || (b.pricePerNight ? b.pricePerNight * (b.nights || 1) : Math.round((b.totalPrice || 0) / 1.14));
      const fee = b.hostFee !== undefined && b.hostFee > 0 ? b.hostFee : Math.round(base * 0.03 * 100) / 100;
      return acc + Math.max(0, base - fee);
    }, 0);
  }, [confirmedHostBookings]);

  const totalGrossVolumeVal = useMemo(() => {
    return confirmedHostBookings.reduce((acc, b) => acc + (Number(b.totalPrice) || 0), 0);
  }, [confirmedHostBookings]);

  const totalHostFeesVal = useMemo(() => {
    return confirmedHostBookings.reduce((acc, b) => {
      if (b.hostFee !== undefined && b.hostFee > 0) return acc + b.hostFee;
      const base = b.basePrice || (b.pricePerNight ? b.pricePerNight * (b.nights || 1) : Math.round((b.totalPrice || 0) / 1.14));
      return acc + Math.round(base * 0.03 * 100) / 100;
    }, 0);
  }, [confirmedHostBookings]);

  // Host Charts & Performance Calculations
  const totalNightsHosted = useMemo(() => {
    return confirmedHostBookings.reduce((sum, b) => sum + (Number(b.nights) || 1), 0);
  }, [confirmedHostBookings]);

  const totalGuestsHosted = useMemo(() => {
    return confirmedHostBookings.reduce((sum, b) => sum + (Number(b.guests) || 1), 0);
  }, [confirmedHostBookings]);

  const occupancyRate = useMemo(() => {
    return Math.min(100, Math.round(((totalNightsHosted || 3) / (Math.max(1, homes.length) * 30)) * 100)) || 65;
  }, [totalNightsHosted, homes.length]);

  const confirmationRate = useMemo(() => {
    return hostBookings.length > 0 ? Math.round((confirmedHostBookings.length / hostBookings.length) * 100) : 100;
  }, [hostBookings, confirmedHostBookings]);

  const superhostScore = useMemo(() => {
    return Math.min(100, Math.round((Number(avgRatingVal) / 5) * 100)) || 98;
  }, [avgRatingVal]);

  // Loading state
  if (authLoading) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <i className="fa-solid fa-circle-notch fa-spin text-5xl text-rose-500"></i>
      </div>
    );
  }

  // Auth Guards
  if (!isLoggedIn || !user) {
    return (
      <AccessRestricted
        title="Sign in to access Host Operations"
        subtitle="You need to be signed in with a Host account to view property listings, track guest reservations, and monitor revenue analytics."
        badge="Sign In Required"
        mode="auth"
        primaryText="Log In as Host"
        primaryTo="/login"
        secondaryText="Create Host Account"
        secondaryTo="/signup"
      />
    );
  }

  if (user.userType === "superadmin") {
    return (
      <AccessRestricted
        title="Host Operations is restricted for Super Admin"
        subtitle="Super Administrator accounts oversee platform inventory and users. Personal host operations are disabled. Please use the Super Admin Console to manage properties and view platform analytics."
        badge="Access Restricted · Super Admin"
        icon="fa-solid fa-shield-halved"
        mode="superadmin"
        primaryText="Go to Super Admin Console"
        primaryTo="/admin/dashboard"
        secondaryText="Explore All Vacation Stays"
        secondaryTo="/home-list"
      />
    );
  }

  if (user.userType === "guest") {
    return (
      <AccessRestricted
        title="Host Operations Dashboard is restricted"
        subtitle="You are currently signed in with a Traveler/Guest account. The Host Operations Console, property management tools, and reservation rosters require a Host account."
        badge="Access Restricted · Guest Account"
        mode="host"
        primaryText="Explore All Vacation Stays"
        primaryTo="/home-list"
        secondaryText="Sign in with Host Account"
        secondaryTo="/login"
      />
    );
  }

  const hostInitials = `${(user.firstName || "H")[0]}${(user.lastName || "")[0] || ""}`.toUpperCase();

  return (
    <div className="admin-page-bg">
      <div className="admin-shell-container">
        {/* Mobile Backdrop Overlay */}
        {mobileMenuOpen && (
          <div
            className="admin-sidebar-overlay"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* ============================================================ */}
        {/* LEFT SIDEBAR (EXACT SUPER ADMIN DASHBOARD DESIGN)            */}
        {/* ============================================================ */}
        <aside className={`admin-sidebar ${mobileMenuOpen ? "open" : ""}`}>
          {/* Logo / Brand Header */}
          <div className="admin-brand-header">
            <Link to="/" title="Go to StayNest Homepage" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "12px", flex: 1, minWidth: 0 }}>
              <div className="admin-logo-icon">
                <i className="fa-solid fa-house-chimney"></i>
              </div>
              <div className="admin-brand-text">
                <span className="brand-title">staynest</span>
                <span className="brand-badge" style={{ color: "#FDA4AF" }}>HOST OPERATIONS</span>
              </div>
            </Link>
            <button
              type="button"
              className="admin-sidebar-close-btn"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="admin-nav-menu">
            <button
              type="button"
              className={`admin-nav-item ${activeTab === "dashboard" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("dashboard");
                setSearchQuery("");
                setMobileMenuOpen(false);
              }}
            >
              <i className="fa-solid fa-table-columns"></i>
              <span>Dashboard</span>
              {activeTab === "dashboard" && <span className="admin-active-dot"></span>}
            </button>

            <button
              type="button"
              className={`admin-nav-item ${activeTab === "listings" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("listings");
                setSearchQuery("");
                setMobileMenuOpen(false);
              }}
            >
              <i className="fa-solid fa-house-chimney"></i>
              <span>Listings & Stays</span>
              <span className="admin-count-pill">{homes.length}</span>
              {activeTab === "listings" && <span className="admin-active-dot"></span>}
            </button>

            <button
              type="button"
              className={`admin-nav-item ${activeTab === "bookings" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("bookings");
                setSearchQuery("");
                setMobileMenuOpen(false);
              }}
            >
              <i className="fa-solid fa-calendar-check"></i>
              <span>Guest Reservations</span>
              <span className="admin-count-pill">{hostBookings.length}</span>
              {activeTab === "bookings" && <span className="admin-active-dot"></span>}
            </button>

            <button
              type="button"
              className={`admin-nav-item ${activeTab === "revenue" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("revenue");
                setSearchQuery("");
                setMobileMenuOpen(false);
              }}
            >
              <i className="fa-solid fa-sack-dollar"></i>
              <span>Revenue & Payouts</span>
              <span className="admin-count-pill" style={{ background: "#ECFDF5", color: "#059669" }}>
                ${Math.round(totalHostPayoutVal).toLocaleString()}
              </span>
              {activeTab === "revenue" && <span className="admin-active-dot"></span>}
            </button>

            <button
              type="button"
              className={`admin-nav-item ${activeTab === "reviews" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("reviews");
                setSearchQuery("");
                setMobileMenuOpen(false);
              }}
            >
              <i className="fa-solid fa-star"></i>
              <span>Reviews & Ratings</span>
              <span className="admin-count-pill">{hostReviews.length}</span>
              {activeTab === "reviews" && <span className="admin-active-dot"></span>}
            </button>

            <Link
              to="/host/addHome"
              className="admin-nav-item"
              style={{ textDecoration: "none", color: "#FDA4AF" }}
              onClick={() => setMobileMenuOpen(false)}
            >
              <i className="fa-solid fa-plus-circle"></i>
              <span>+ Add New Listing</span>
            </Link>

            <Link
              to="/"
              className="admin-nav-item"
              style={{ textDecoration: "none", marginTop: "auto" }}
              onClick={() => setMobileMenuOpen(false)}
            >
              <i className="fa-solid fa-arrow-left"></i>
              <span>Back to Main Site</span>
            </Link>
          </nav>

          {/* Sidebar Bottom: Rounded Logout Button */}
          <div className="admin-sidebar-footer">
            <button
              type="button"
              className="admin-logout-btn"
              onClick={() => {
                setMobileMenuOpen(false);
                handleLogout();
              }}
            >
              <i className="fa-solid fa-arrow-right-from-bracket"></i>
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* ============================================================ */}
        {/* MAIN CONTENT PANE                                            */}
        {/* ============================================================ */}
        <main className="admin-main-pane">
          {/* Top Bar matching reference */}
          <header className="admin-top-bar">
            {/* Mobile Toggle Button & Brand Badge */}
            <div className="admin-top-bar-left">
              <button
                type="button"
                className="admin-mobile-toggle-btn"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                title="Toggle menu"
                aria-label="Toggle navigation menu"
              >
                <i className={`fa-solid ${mobileMenuOpen ? "fa-xmark" : "fa-bars"}`}></i>
              </button>
              <div className="admin-mobile-brand">
                <span className="brand-title">staynest</span>
                <span className="brand-badge" style={{ background: "#FFF1F2", color: "#E11D48", border: "1px solid #FECDD3" }}>
                  HOST
                </span>
              </div>
            </div>

            {/* Search Input */}
            <div className="admin-search-wrapper">
              <i className="fa-solid fa-magnifying-glass admin-search-icon"></i>
              <input
                type="text"
                placeholder={
                  activeTab === "listings"
                    ? "Search stays by title, city, or style..."
                    : activeTab === "bookings"
                    ? "Search reservations by guest or stay..."
                    : activeTab === "revenue"
                    ? "Search payouts by guest, booking ID, or property..."
                    : "Search your properties, bookings, or reviews..."
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="admin-search-input"
              />
              {searchQuery && (
                <button type="button" className="admin-search-clear" onClick={() => setSearchQuery("")}>
                  &times;
                </button>
              )}
            </div>

            {/* Quick Actions & Profile */}
            <div className="admin-top-actions">
              <Link to="/" className="admin-public-site-btn" title="View StayNest Public Site">
                <i className="fa-solid fa-arrow-up-right-from-square"></i>
                <span>Live Site</span>
              </Link>

              <div className="admin-period-badge">
                <i className="fa-regular fa-calendar-days"></i>
                <select value={period} onChange={(e) => setPeriod(e.target.value)} className="admin-period-select">
                  <option value="Last 30 Days">Last 30 Days</option>
                  <option value="3 Months">3 Months</option>
                  <option value="6 Months">6 Months</option>
                  <option value="All Time">All Time</option>
                </select>
              </div>

              <button
                type="button"
                className="admin-icon-btn"
                title="System Notifications"
                onClick={() => alert("Host notifications are active.")}
              >
                <i className="fa-regular fa-bell"></i>
                <span className="admin-notif-dot"></span>
              </button>

              {/* Host Profile Pill */}
              <div className="admin-profile-pill">
                <div className="admin-profile-avatar" style={{ background: "var(--airbnb-gradient)" }}>
                  {user?.profilePic ? (
                    <img src={user.profilePic} alt={user.firstName} />
                  ) : (
                    <span>{hostInitials}</span>
                  )}
                </div>
                <div className="admin-profile-text">
                  <span className="admin-name">{user?.firstName} {user?.lastName || ""}</span>
                  <span className="admin-role-badge" style={{ background: "#FFF1F2", color: "#E11D48" }}>HOST ADMIN</span>
                </div>
              </div>
            </div>
          </header>

          {/* ============================================================ */}
          {/* TAB 1: LISTINGS & STAYS (MATCHING REFERENCE IMAGE EXACTLY!)  */}
          {/* ============================================================ */}
          {activeTab === "listings" && (
            <div className="admin-tab-content fade-in">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
                <div>
                  <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0F172A", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
                    Published Stays & Homes
                  </h1>
                  <p style={{ fontSize: "0.88rem", color: "#64748B", margin: 0 }}>
                    Supervise active inventory, nightly pricing, and guest reviews.
                  </p>
                </div>

                <Link
                  to="/host/addHome"
                  style={{
                    background: "var(--airbnb-gradient)",
                    color: "#FFFFFF",
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    padding: "10px 20px",
                    borderRadius: "9999px",
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    boxShadow: "0 4px 14px rgba(255, 56, 92, 0.3)",
                    whiteSpace: "nowrap"
                  }}
                >
                  <i className="fa-solid fa-plus text-xs"></i>
                  <span>+ Add New Property</span>
                </Link>
              </div>

              {filteredHomes.length === 0 ? (
                <div className="dashboard-empty-card" style={{ background: "#FFFFFF", borderRadius: "20px", padding: "48px 24px" }}>
                  <div className="empty-icon-circle" style={{ background: "#FFF1F2", color: "#E11D48" }}>
                    <i className="fa-solid fa-house-chimney-window"></i>
                  </div>
                  <h3 style={{ fontSize: "1.3rem", fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>
                    No properties published yet
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "#6B7280", maxWidth: "480px", margin: "0 auto 24px" }}>
                    Get started by listing your first vacation rental. Share photos, set nightly pricing, and welcome guests worldwide.
                  </p>
                  <Link
                    to="/host/addHome"
                    style={{
                      background: "var(--airbnb-gradient)",
                      color: "#FFFFFF",
                      fontSize: "0.88rem",
                      fontWeight: 700,
                      padding: "12px 24px",
                      borderRadius: "9999px",
                      textDecoration: "none",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px"
                    }}
                  >
                    <i className="fa-solid fa-plus mr-1"></i> Post Your First Rental Flat
                  </Link>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table-styled">
                    <thead>
                      <tr>
                        <th>PROPERTY</th>
                        <th>CATEGORY</th>
                        <th>LOCATION</th>
                        <th>PRICE / NIGHT</th>
                        <th>RATING</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredHomes.map((home) => {
                        const photoSrc =
                          home.photoUrl ||
                          (home.photos && home.photos[0]) ||
                          "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=400&q=80";
                        const revCount = home.reviews?.length ?? (home.ratingsCount || 0);

                        return (
                          <tr key={home._id}>
                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                <img
                                  src={photoSrc}
                                  alt={home.houseName}
                                  style={{ width: "54px", height: "44px", borderRadius: "10px", objectFit: "cover" }}
                                />
                                <div>
                                  <strong style={{ color: "#0F172A", display: "block", fontSize: "0.92rem" }}>
                                    {home.houseName}
                                  </strong>
                                  <span style={{ fontSize: "0.78rem", color: "#64748B" }}>
                                    Host: {home.hostName || `${user.firstName} (Host)`}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td>
                              <span
                                style={{
                                  fontSize: "0.75rem",
                                  fontWeight: 700,
                                  background: "#F1F5F9",
                                  color: "#475569",
                                  padding: "4px 10px",
                                  borderRadius: "6px"
                                }}
                              >
                                {home.category || "City Flats"}
                              </span>
                            </td>

                            <td>
                              <span style={{ color: "#475569", fontSize: "0.88rem" }}>{home.location}</span>
                            </td>

                            <td>
                              <strong style={{ color: "#0F172A", fontSize: "0.95rem" }}>
                                ${home.price}
                              </strong>
                            </td>

                            <td>
                              <span style={{ color: "#D97706", fontWeight: 700, fontSize: "0.88rem" }}>
                                ★ {home.rating && Number(home.rating) > 0 ? Number(home.rating).toFixed(1) : "5.0"}
                                <span style={{ fontSize: "0.74rem", color: "#94A3B8", marginLeft: "4px" }}>
                                  ({revCount})
                                </span>
                              </span>
                            </td>

                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                <Link
                                  to={`/home/${home._id}`}
                                  style={{
                                    fontSize: "0.85rem",
                                    color: "#475569",
                                    fontWeight: 600,
                                    textDecoration: "none"
                                  }}
                                  title="View Public Stay Page"
                                >
                                  View
                                </Link>

                                <Link
                                  to={`/host/edit-home/${home._id}`}
                                  style={{
                                    fontSize: "0.85rem",
                                    color: "#4F46E5",
                                    fontWeight: 600,
                                    textDecoration: "none"
                                  }}
                                  title="Edit Listing Details"
                                >
                                  Edit
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteHome(home._id, home.houseName)}
                                  style={{
                                    background: "#FFF1F2",
                                    border: "1px solid #FECDD3",
                                    color: "#E11D48",
                                    borderRadius: "8px",
                                    width: "32px",
                                    height: "32px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    cursor: "pointer",
                                    transition: "all 0.15s ease"
                                  }}
                                  title="Delete Listing"
                                >
                                  <i className="fa-solid fa-trash-can text-xs"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 2: DASHBOARD OVERVIEW (ANALYTICS & KPI METRICS)          */}
          {/* ============================================================ */}
          {activeTab === "dashboard" && (
            <div className="admin-tab-content fade-in">
              {/* TOP ROW: Analytics Bar Chart (Left) + Performance Wave (Right) */}
              <div className="admin-grid-top">
                {/* CARD 1: Monthly Analytics Bar Chart */}
                <div className="admin-card admin-card-analytics">
                  <div className="admin-card-header">
                    <div className="admin-card-title-group">
                      <h3 className="admin-card-title">Analytics</h3>
                      <p className="admin-card-sub">Host booking trends & reservation volume</p>
                    </div>
                    <span className="admin-badge-pill">
                      <i className="fa-regular fa-calendar text-xs"></i> 3 Months
                    </span>
                  </div>

                  {/* SVG Bar Chart matching reference image with dashed threshold line */}
                  <div className="admin-chart-stage">
                    <svg className="admin-svg-bars" viewBox="0 0 540 200" preserveAspectRatio="none">
                      {/* Dashed Benchmark Target Line */}
                      <line x1="20" y1="50" x2="520" y2="50" stroke="#F59E0B" strokeWidth="2" strokeDasharray="5,5" />

                      {/* Bar Group: August */}
                      <rect x="50" y="110" width="16" height="70" rx="4" fill="#E2E8F0" />
                      <rect x="72" y="90" width="16" height="90" rx="4" fill="#E2E8F0" />
                      
                      {/* Bar Group: September */}
                      <rect x="135" y="80" width="16" height="100" rx="4" fill="#E2E8F0" />
                      <rect x="157" y="40" width="18" height="140" rx="4" fill="#FF385C" opacity="0.85" />
                      
                      {/* Bar Group: October */}
                      <rect x="220" y="100" width="16" height="80" rx="4" fill="#E2E8F0" />
                      <rect x="242" y="115" width="16" height="65" rx="4" fill="#E2E8F0" />

                      {/* Bar Group: November (Peak Highlighted) */}
                      <rect x="305" y="25" width="20" height="155" rx="4" fill="#FF385C" />
                      <rect x="330" y="55" width="18" height="125" rx="4" fill="#FF5A5F" opacity="0.8" />

                      {/* Bar Group: December */}
                      <rect x="390" y="120" width="16" height="60" rx="4" fill="#E2E8F0" />
                      <rect x="412" y="105" width="16" height="75" rx="4" fill="#E2E8F0" />

                      {/* Bar Group: January */}
                      <rect x="470" y="70" width="18" height="110" rx="4" fill="#FF385C" opacity="0.9" />
                      <rect x="494" y="110" width="16" height="70" rx="4" fill="#E2E8F0" />
                    </svg>

                    {/* Month labels at bottom matching reference */}
                    <div className="admin-bar-labels">
                      <span>October</span>
                      <span>November</span>
                      <span>December</span>
                    </div>
                  </div>
                </div>

                {/* CARD 2: Overview Performance with Wave Line Chart */}
                <div className="admin-card admin-card-performance">
                  <div className="admin-card-header">
                    <div className="admin-card-title-group">
                      <h3 className="admin-card-title">Host Revenue Performance</h3>
                      <p className="admin-card-sub">Completed Stays & Stored Value</p>
                    </div>
                  </div>

                  {/* Summary Metric Badges */}
                  <div className="admin-perf-metrics-row">
                    <div className="perf-metric-item">
                      <span className="perf-num">${Math.round(totalHostPayoutVal).toLocaleString()}</span>
                      <span className="perf-label">Net Payout</span>
                    </div>
                    <div className="perf-metric-item">
                      <span className="perf-num">${Math.round(totalHostFeesVal).toLocaleString()}</span>
                      <span className="perf-label">3% Service Fee</span>
                    </div>
                    <div className="perf-metric-item">
                      <span className="perf-num">{homes.length}</span>
                      <span className="perf-label">Active Stays</span>
                    </div>
                  </div>

                  {/* Smooth Wave Curve matching reference image */}
                  <div className="admin-wave-stage">
                    <svg className="admin-svg-wave" viewBox="0 0 320 90" preserveAspectRatio="none">
                      <path
                        d="M 10 65 Q 40 40, 70 50 T 130 55 T 190 20 T 250 45 T 310 30"
                        fill="none"
                        stroke="#FF385C"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>

                  {/* Period Filter Tabs matching reference buttons */}
                  <div className="admin-perf-tabs">
                    <button type="button" className="perf-tab-btn">Yearly</button>
                    <button type="button" className="perf-tab-btn active">Monthly</button>
                    <button type="button" className="perf-tab-btn">Daily</button>
                  </div>
                </div>
              </div>

              {/* MIDDLE ROW: Visitors & User Types */}
              <div className="admin-grid-middle">
                {/* CARD 3: Visitors & User Types */}
                <div className="admin-card admin-card-visitors">
                  <div className="admin-card-header">
                    <div>
                      <h3 className="admin-card-title">Guest Demographics & Activity</h3>
                      <p className="admin-card-sub">Active reservations & traveler details</p>
                    </div>
                    <button type="button" className="btn-outline-pill text-xs" onClick={() => setActiveTab("bookings")}>
                      View Reservations →
                    </button>
                  </div>

                  <div className="admin-visitors-row">
                    {/* Guest Reservations Section */}
                    <div className="visitor-metric-col">
                      <div className="visitor-header">
                        <div className="visitor-icon guest">
                          <i className="fa-solid fa-person-walking-luggage"></i>
                        </div>
                        <div>
                          <span className="visitor-type-label">Guest Reservations</span>
                          <span className="visitor-main-val">{activeResCount} Reserved</span>
                        </div>
                      </div>
                      <div className="visitor-spark-wrap">
                        <svg className="spark-svg" viewBox="0 0 100 30">
                          <path d="M 0 25 Q 25 15, 50 18 T 100 5" fill="none" stroke="#10B981" strokeWidth="2.5" />
                        </svg>
                        <span className="visitor-up-pill">
                          <i className="fa-solid fa-arrow-up"></i> {confirmationRate}%
                        </span>
                      </div>
                      <span className="visitor-caption">Confirmed traveler itineraries</span>
                    </div>

                    <div className="visitor-divider"></div>

                    {/* Travelers Hosted Section */}
                    <div className="visitor-metric-col">
                      <div className="visitor-header">
                        <div className="visitor-icon host">
                          <i className="fa-solid fa-users"></i>
                        </div>
                        <div>
                          <span className="visitor-type-label">Travelers Hosted</span>
                          <span className="visitor-main-val">{totalGuestsHosted || 2} Guests</span>
                        </div>
                      </div>
                      <div className="visitor-spark-wrap">
                        <svg className="spark-svg" viewBox="0 0 100 30">
                          <path d="M 0 20 Q 30 24, 60 12 T 100 6" fill="none" stroke="#3B82F6" strokeWidth="2.5" />
                        </svg>
                        <span className="visitor-up-pill blue">
                          <i className="fa-solid fa-arrow-up"></i> 24%
                        </span>
                      </div>
                      <span className="visitor-caption">Travelers staying across your flats</span>
                    </div>

                    <div className="visitor-divider"></div>

                    {/* Payout Reliability Section */}
                    <div className="visitor-metric-col">
                      <div className="visitor-header">
                        <div className="visitor-icon admin">
                          <i className="fa-solid fa-building-columns"></i>
                        </div>
                        <div>
                          <span className="visitor-type-label">Bank Payout Status</span>
                          <span className="visitor-main-val">Connected</span>
                        </div>
                      </div>
                      <div className="visitor-spark-wrap">
                        <svg className="spark-svg" viewBox="0 0 100 30">
                          <path d="M 0 15 L 100 15" fill="none" stroke="#10B981" strokeWidth="2.5" />
                        </svg>
                        <span className="visitor-up-pill" style={{ background: "#ECFDF5", color: "#059669" }}>
                          <i className="fa-solid fa-check"></i> Active
                        </span>
                      </div>
                      <span className="visitor-caption">Direct bank transfer payouts</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* BOTTOM ROW: Donut / Radial Gauges (Left) + Top Performers (Right) */}
              <div className="admin-grid-bottom">
                {/* CARD 4: Radial Progress Rings */}
                <div className="admin-card admin-card-gauges">
                  <div className="admin-card-header">
                    <h3 className="admin-card-title">Listing Health & Performance Ratios</h3>
                    <p className="admin-card-sub">Real-time calendar efficiency and review satisfaction</p>
                  </div>

                  <div className="admin-gauges-row">
                    {/* Ring 1: Occupancy Rate */}
                    <div className="admin-gauge-item">
                      <div className="admin-radial-ring gold">
                        <svg viewBox="0 0 100 100" className="radial-svg">
                          <circle cx="50" cy="50" r="40" className="radial-bg" />
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            className="radial-fill gold"
                            strokeDasharray="251.2"
                            strokeDashoffset={251.2 - (251.2 * occupancyRate) / 100}
                          />
                        </svg>
                        <div className="radial-center-text">
                          <span className="radial-pct">{occupancyRate}%</span>
                        </div>
                      </div>
                      <span className="gauge-label">Occupancy Rate</span>
                      <span className="gauge-val">{totalNightsHosted || 3} Nights Booked</span>
                    </div>

                    {/* Ring 2: Confirmation Rate */}
                    <div className="admin-gauge-item">
                      <div className="admin-radial-ring purple">
                        <svg viewBox="0 0 100 100" className="radial-svg">
                          <circle cx="50" cy="50" r="40" className="radial-bg" />
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            className="radial-fill purple"
                            strokeDasharray="251.2"
                            strokeDashoffset={251.2 - (251.2 * confirmationRate) / 100}
                          />
                        </svg>
                        <div className="radial-center-text">
                          <span className="radial-pct">{confirmationRate}%</span>
                        </div>
                      </div>
                      <span className="gauge-label">Confirmation Rate</span>
                      <span className="gauge-val">{activeResCount} Confirmed Stays</span>
                    </div>

                    {/* Ring 3: Superhost Score */}
                    <div className="admin-gauge-item">
                      <div className="admin-radial-ring teal">
                        <svg viewBox="0 0 100 100" className="radial-svg">
                          <circle cx="50" cy="50" r="40" className="radial-bg" />
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            className="radial-fill teal"
                            strokeDasharray="251.2"
                            strokeDashoffset={251.2 - (251.2 * superhostScore) / 100}
                          />
                        </svg>
                        <div className="radial-center-text">
                          <span className="radial-pct">{superhostScore}%</span>
                        </div>
                      </div>
                      <span className="gauge-label">Superhost Score</span>
                      <span className="gauge-val">{avgRatingVal} ★ ({totalReviewsCount} Reviews)</span>
                    </div>
                  </div>
                </div>

                {/* CARD 5: Top Listings & Quick Stats */}
                <div className="admin-card admin-card-top-items">
                  <div className="admin-card-header">
                    <h3 className="admin-card-title">Your Published Stays</h3>
                    <button type="button" className="btn-outline-pill text-xs" onClick={() => setActiveTab("listings")}>
                      All Stays →
                    </button>
                  </div>

                  <div className="admin-top-list">
                    {homes.slice(0, 3).map((h, i) => (
                      <div key={h._id || i} className="admin-top-item">
                        <div className="top-item-thumb">
                          <img
                            src={h.photoUrl || (h.photos && h.photos[0]) || "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=100"}
                            alt={h.houseName}
                          />
                        </div>
                        <div className="top-item-info">
                          <span className="top-item-title">{h.houseName}</span>
                          <span className="top-item-loc">{h.location}</span>
                        </div>
                        <div className="top-item-right">
                          <span className="top-item-price">${h.price}/night</span>
                          <span className="top-item-rating">★ {Number(h.rating || 5).toFixed(1)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 3: GUEST RESERVATIONS & ITINERARIES                      */}
          {/* ============================================================ */}
          {activeTab === "bookings" && (
            <div className="admin-tab-content fade-in">
              <div style={{ marginBottom: "16px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                <div>
                  <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0F172A", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
                    Guest Reservations & Stays
                  </h1>
                  <p style={{ fontSize: "0.88rem", color: "#64748B", margin: 0 }}>
                    Confirmed guest itineraries, reservation dates, and stay details for your listings.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("revenue")}
                  className="btn-admin-action-secondary"
                  style={{ color: "#059669", borderColor: "#A7F3D0", background: "#ECFDF5" }}
                >
                  <i className="fa-solid fa-sack-dollar"></i> View Payouts & Revenue
                </button>
              </div>

              {filteredBookings.length === 0 ? (
                <div className="dashboard-empty-card" style={{ background: "#FFFFFF", borderRadius: "20px", padding: "48px 24px" }}>
                  <div className="empty-icon-circle" style={{ background: "#ECFDF5", color: "#059669" }}>
                    <i className="fa-solid fa-calendar-xmark"></i>
                  </div>
                  <h3 style={{ fontSize: "1.3rem", fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>
                    No reservations found
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "#6B7280", maxWidth: "480px", margin: "0 auto" }}>
                    When guests book dates at your properties, their complete itinerary and traveler details will appear here.
                  </p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table-styled">
                    <thead>
                      <tr>
                        <th>BOOKING ID</th>
                        <th>GUEST</th>
                        <th>PROPERTY</th>
                        <th>RESERVED DATES</th>
                        <th>NIGHTS & GUESTS</th>
                        <th>TOTAL CHARGED</th>
                        <th>RESERVATION STATUS</th>
                        <th>PROTECTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => {
                        const sDate = new Date(b.checkIn).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                        const eDate = new Date(b.checkOut).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                        const nNights = b.nights || Math.max(1, Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / (1000 * 60 * 60 * 24)));
                        const isConfirmed = b.status === "Confirmed";
                        const shortId = `#${b._id.slice(-8).toUpperCase()}`;

                        return (
                          <tr key={b._id}>
                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                <span style={{ fontFamily: "monospace", fontWeight: 700, color: "#475569", fontSize: "0.85rem" }}>
                                  {shortId}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyBookingId(shortId)}
                                  title="Copy Booking ID"
                                  style={{
                                    background: copiedId === shortId ? "#ECFDF5" : "#F8FAFC",
                                    border: `1px solid ${copiedId === shortId ? "#10B981" : "#CBD5E1"}`,
                                    borderRadius: "4px",
                                    padding: "2px 5px",
                                    fontSize: "0.72rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    color: copiedId === shortId ? "#059669" : "#64748B"
                                  }}
                                >
                                  {copiedId === shortId ? (
                                    <i className="fa-solid fa-check text-emerald-600"></i>
                                  ) : (
                                    <i className="fa-regular fa-copy"></i>
                                  )}
                                </button>
                              </div>
                            </td>

                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                <div
                                  className="admin-avatar-mini"
                                  style={{ background: "#EEF2FF", color: "#4F46E5" }}
                                >
                                  {(b.guestName || "G").slice(0, 2).toUpperCase()}
                                </div>
                                <div>
                                  <strong style={{ color: "#0F172A", display: "block" }}>{b.guestName || "Guest"}</strong>
                                  <span style={{ fontSize: "0.78rem", color: "#64748B" }}>{b.guestEmail || "No email"}</span>
                                </div>
                              </div>
                            </td>

                            <td>
                              <strong style={{ color: "#0F172A" }}>{b.home?.houseName || "Rental Flat"}</strong>
                              <div style={{ fontSize: "0.78rem", color: "#64748B" }}>{b.home?.location}</div>
                            </td>

                            <td>
                              <strong style={{ color: "#0F172A" }}>{sDate} &mdash; {eDate}</strong>
                            </td>

                            <td>
                              <span style={{ fontWeight: 600 }}>{nNights} nights &middot; {b.guests || 2} guests</span>
                            </td>

                            <td>
                              <strong style={{ color: "#0F172A", fontSize: "0.95rem" }}>${b.totalPrice || 0}</strong>
                            </td>

                            <td>
                              <span className={isConfirmed ? "badge-booking-confirmed" : "badge-booking-cancelled"}>
                                {b.status}
                              </span>
                            </td>

                            <td>
                              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#059669", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                <i className="fa-solid fa-shield-halved"></i> StayCover
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 4: REVENUE & STRIPE PAYOUTS (DEDICATED FINANCIAL LEDGER)  */}
          {/* ============================================================ */}
          {activeTab === "revenue" && (
            <div className="admin-tab-content fade-in">
              <div style={{ marginBottom: "20px" }}>
                <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0F172A", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
                  Host Revenue & Payouts
                </h1>
                <p style={{ fontSize: "0.88rem", color: "#64748B", margin: 0 }}>
                  Transparent ledger tracking your 97% net earnings, 3% host service fee, and automated bank transfers.
                </p>
              </div>

              {/* 4 Financial KPI Cards */}
              <div className="metrics-grid-four" style={{ marginBottom: "24px" }}>
                <div className="metric-card-box">
                  <div className="metric-icon-wrap" style={{ background: "#ECFDF5", color: "#059669" }}>
                    <i className="fa-solid fa-sack-dollar"></i>
                  </div>
                  <div className="metric-info">
                    <div className="metric-num-val" style={{ color: "#059669" }}>
                      ${Math.round(totalHostPayoutVal).toLocaleString()}
                    </div>
                    <div className="metric-label-txt">Net Host Payouts</div>
                    <div className="metric-sub-note" style={{ color: "#059669" }}>
                      <i className="fa-solid fa-arrow-trend-up"></i> 97% of Base Nightly Rates
                    </div>
                  </div>
                </div>

                <div className="metric-card-box">
                  <div className="metric-icon-wrap" style={{ background: "#EFF6FF", color: "#2563EB" }}>
                    <i className="fa-solid fa-chart-line"></i>
                  </div>
                  <div className="metric-info">
                    <div className="metric-num-val">
                      ${Math.round(totalGrossVolumeVal).toLocaleString()}
                    </div>
                    <div className="metric-label-txt">Gross Stay Volume</div>
                    <div className="metric-sub-note" style={{ color: "#2563EB" }}>
                      <i className="fa-solid fa-receipt"></i> Total Guest Charges Paid
                    </div>
                  </div>
                </div>

                <div className="metric-card-box">
                  <div className="metric-icon-wrap" style={{ background: "#FFF1F2", color: "#E11D48" }}>
                    <i className="fa-solid fa-percentage"></i>
                  </div>
                  <div className="metric-info">
                    <div className="metric-num-val" style={{ color: "#E11D48" }}>
                      -${Math.round(totalHostFeesVal).toLocaleString()}
                    </div>
                    <div className="metric-label-txt">Host Service Fee (3%)</div>
                    <div className="metric-sub-note" style={{ color: "#E11D48" }}>
                      <i className="fa-solid fa-house-chimney"></i> Platform Operating Fee
                    </div>
                  </div>
                </div>

                <div className="metric-card-box">
                  <div className="metric-icon-wrap" style={{ background: "#F0FDF4", color: "#16A34A" }}>
                    <i className="fa-solid fa-building-columns"></i>
                  </div>
                  <div className="metric-info">
                    <div className="metric-num-val" style={{ color: "#16A34A", fontSize: "1.3rem" }}>
                      Connected
                    </div>
                    <div className="metric-label-txt">Bank Payout Status</div>
                    <div className="metric-sub-note" style={{ color: "#059669" }}>
                      <i className="fa-solid fa-circle-check"></i> Direct Bank Transfer Active
                    </div>
                  </div>
                </div>
              </div>

              {/* Commission Split Architecture Banner */}
              <div className="revenue-split-banner">
                <div className="revenue-split-steps">
                  <span style={{ fontWeight: 800, color: "#0F172A" }}>Payment Split Formula:</span>
                  <span className="revenue-step-pill base">
                    <i className="fa-solid fa-moon"></i> Base Rate ($300)
                  </span>
                  <span style={{ color: "#94A3B8" }}>+</span>
                  <span className="revenue-step-pill guest">
                    <i className="fa-solid fa-user-tag"></i> Guest Pays $342 (+14% fee)
                  </span>
                  <span style={{ color: "#94A3B8" }}>&rarr;</span>
                  <span className="revenue-step-pill host">
                    <i className="fa-solid fa-wallet"></i> Host Receives $291 (-3% fee)
                  </span>
                  <span style={{ color: "#94A3B8" }}>|</span>
                  <span className="revenue-step-pill admin">
                    <i className="fa-solid fa-house-chimney"></i> StayNest Retains $51 (17%)
                  </span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "#059669", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
                  <i className="fa-solid fa-bolt"></i> Stripe Connect Automated Transfer
                </div>
              </div>

              {/* Itemized Payout Ledger Table */}
              {filteredBookings.length === 0 ? (
                <div className="dashboard-empty-card" style={{ background: "#FFFFFF", borderRadius: "20px", padding: "48px 24px" }}>
                  <div className="empty-icon-circle" style={{ background: "#ECFDF5", color: "#059669" }}>
                    <i className="fa-solid fa-receipt"></i>
                  </div>
                  <h3 style={{ fontSize: "1.3rem", fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>
                    No revenue transactions yet
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "#6B7280", maxWidth: "480px", margin: "0 auto" }}>
                    Completed guest bookings will automatically show up here with card details, host payout amounts, and automated transfer status.
                  </p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table-styled">
                    <thead>
                      <tr>
                        <th>BOOKING ID & DATE</th>
                        <th>PROPERTY & STAY</th>
                        <th>GUEST</th>
                        <th>BASE RATE</th>
                        <th>HOST FEE (3%)</th>
                        <th>NET PAYOUT</th>
                        <th>PAYMENT METHOD</th>
                        <th>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => {
                        const bookingDate = new Date(b.createdAt || Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                        const nNights = b.nights || Math.max(1, Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / (1000 * 60 * 60 * 24)));
                        const base = b.basePrice || (b.pricePerNight ? b.pricePerNight * nNights : Math.round((b.totalPrice || 0) / 1.14));
                        const fee = b.hostFee !== undefined && b.hostFee > 0 ? b.hostFee : Math.round(base * 0.03 * 100) / 100;
                        const payout = b.hostPayout !== undefined && b.hostPayout > 0 ? b.hostPayout : Math.max(0, base - fee);
                        const cardBrand = b.cardBrand || "Visa";
                        const cardLast4 = b.cardLast4 || "4242";
                        const cardExp = `${b.cardExpMonth || 12}/${b.cardExpYear ? String(b.cardExpYear).slice(-2) : "28"}`;

                        return (
                          <tr key={b._id}>
                            <td style={{ whiteSpace: "nowrap" }}>
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                                  <span style={{ fontFamily: "monospace", fontWeight: 700, color: "#475569", fontSize: "0.82rem" }}>
                                    #{b._id.slice(-8).toUpperCase()}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyBookingId(`#${b._id.slice(-8).toUpperCase()}`)}
                                    title="Copy Booking ID"
                                    style={{
                                      background: "transparent",
                                      border: "none",
                                      cursor: "pointer",
                                      color: copiedId === `#${b._id.slice(-8).toUpperCase()}` ? "#059669" : "#94A3B8",
                                      padding: "1px 3px",
                                      fontSize: "0.75rem"
                                    }}
                                  >
                                    {copiedId === `#${b._id.slice(-8).toUpperCase()}` ? (
                                      <i className="fa-solid fa-check text-emerald-600"></i>
                                    ) : (
                                      <i className="fa-regular fa-copy"></i>
                                    )}
                                  </button>
                                </div>
                                <span style={{ fontSize: "0.75rem", color: "#94A3B8" }}>
                                  {bookingDate}
                                </span>
                              </div>
                            </td>

                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: "230px" }}>
                                <div style={{ width: "44px", height: "44px", borderRadius: "10px", overflow: "hidden", background: "#F1F5F9", flexShrink: 0 }}>
                                  <img
                                    src={(b.home?.photos && b.home.photos[0]) || b.home?.photoUrl || "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=120&q=80"}
                                    alt="Stay"
                                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                    onError={(e) => {
                                      e.target.src = "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=120&q=80";
                                    }}
                                  />
                                </div>
                                <div>
                                  <strong style={{ color: "#0F172A", display: "block", fontSize: "0.92rem" }}>{b.home?.houseName || "Rental Flat"}</strong>
                                  <span style={{ fontSize: "0.78rem", color: "#64748B" }}>{b.home?.location}</span>
                                </div>
                              </div>
                            </td>

                            <td>
                              <div style={{ minWidth: "160px" }}>
                                <strong style={{ color: "#0F172A", display: "block" }}>{b.guestName || "Guest"}</strong>
                                <span style={{ fontSize: "0.75rem", color: "#64748B" }}>{b.guestEmail || "No email"}</span>
                              </div>
                            </td>

                            <td style={{ whiteSpace: "nowrap" }}>
                              <span style={{ fontWeight: 700, color: "#0F172A" }}>${base}</span>
                            </td>

                            <td style={{ whiteSpace: "nowrap" }}>
                              <span style={{ fontWeight: 700, color: "#E11D48" }}>-${fee}</span>
                            </td>

                            <td style={{ whiteSpace: "nowrap" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                <strong style={{ color: "#059669", fontSize: "1rem" }}>+${payout}</strong>
                                <span style={{ fontSize: "0.65rem", fontWeight: 800, background: "#ECFDF5", color: "#059669", padding: "1px 5px", borderRadius: "4px" }}>
                                  97%
                                </span>
                              </div>
                            </td>

                            <td style={{ whiteSpace: "nowrap" }}>
                              <div className="card-badge-chip">
                                <i className={`card-brand-icon ${cardBrand.toLowerCase() === "mastercard" ? "fa-brands fa-cc-mastercard text-orange-600" : "fa-brands fa-cc-visa text-blue-600"}`}></i>
                                <span className="card-last4">&bull;&bull;&bull;&bull; {cardLast4}</span>
                                <span className="card-exp">{cardExp}</span>
                              </div>
                            </td>

                            <td style={{ whiteSpace: "nowrap" }}>
                              <span className={b.status === "Confirmed" ? "badge-booking-confirmed" : "badge-booking-cancelled"}>
                                {b.status === "Confirmed" ? "Transferred" : b.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 4: REVIEWS & RATINGS                                     */}
          {/* ============================================================ */}
          {activeTab === "reviews" && (
            <div className="admin-tab-content fade-in">
              <div style={{ marginBottom: "16px" }}>
                <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0F172A", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
                  Guest Reviews & Ratings
                </h1>
                <p style={{ fontSize: "0.88rem", color: "#64748B", margin: 0 }}>
                  Feedback, star ratings, and testimonials left by verified guests.
                </p>
              </div>

              {hostReviews.length === 0 ? (
                <div className="dashboard-empty-card" style={{ background: "#FFFFFF", borderRadius: "20px", padding: "48px 24px" }}>
                  <div className="empty-icon-circle" style={{ background: "#FEF3C7", color: "#D97706" }}>
                    <i className="fa-solid fa-star"></i>
                  </div>
                  <h3 style={{ fontSize: "1.3rem", fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>
                    No reviews yet
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "#6B7280", maxWidth: "480px", margin: "0 auto" }}>
                    Reviews will appear here as soon as guests complete their checkout and share their ratings.
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {hostReviews.map((rev, idx) => (
                    <div key={idx} className="admin-table-wrap" style={{ padding: "20px 24px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <div className="admin-avatar-mini" style={{ background: "#EDE9FE", color: "#7C3AED" }}>
                            {(rev.guestName || "G").slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <strong style={{ color: "#0F172A", display: "block" }}>{rev.guestName || "Guest"}</strong>
                            <span style={{ fontSize: "0.78rem", color: "#64748B" }}>Property: {rev.homeName || "Stay"}</span>
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#D97706", fontWeight: 700 }}>
                          <i className="fa-solid fa-star text-xs"></i>
                          <span>{rev.rating ? Number(rev.rating).toFixed(1) : "5.0"}</span>
                        </div>
                      </div>

                      <p style={{ fontSize: "0.9rem", color: "#334155", margin: 0, lineHeight: 1.5 }}>
                        "{rev.comment || "Wonderful stay! The property was spotless, comfortable, and exactly as described."}"
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
