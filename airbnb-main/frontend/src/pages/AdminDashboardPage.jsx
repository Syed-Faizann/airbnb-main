import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import adminService from "../services/adminService";
import AccessRestricted from "../components/AccessRestricted";

export default function AdminDashboardPage({ initialTab }) {
  const { user, isLoggedIn, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Tab navigation: 'dashboard' | 'users' | 'listings' | 'bookings' | 'revenue' | 'settings'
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

  // Search & filters
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all"); // 'all' | 'host' | 'guest' | 'superadmin'
  const [period, setPeriod] = useState("3 Months");

  // Admin Data state
  const [stats, setStats] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [allListings, setAllListings] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [actionMessage, setActionMessage] = useState(null);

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

  // Fetch all administrative metrics & directory
  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [statsRes, usersRes, homesRes, bookingsRes] = await Promise.all([
        adminService.getStats().catch(() => ({})),
        adminService.getUsers().catch(() => ({})),
        adminService.getHomes().catch(() => ({})),
        adminService.getBookings().catch(() => ({}))
      ]);

      if (statsRes && statsRes.success) {
        setStats(statsRes.stats);
      }
      if (usersRes && usersRes.success) {
        setAllUsers(usersRes.users || []);
      }
      if (homesRes && homesRes.success) {
        setAllListings(homesRes.homes || []);
      }
      if (bookingsRes && bookingsRes.success) {
        setAllBookings(bookingsRes.bookings || []);
      }
    } catch (err) {
      console.error("Failed to load admin data:", err);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && isLoggedIn && user?.userType === "superadmin") {
      loadAdminData();
    }
  }, [authLoading, isLoggedIn, user, loadAdminData]);

  // User Actions: Ban / Unban
  const handleToggleBanUser = async (userId, userEmail, currentlyBanned) => {
    const actionText = currentlyBanned ? "lift the ban on" : "ban";
    if (!window.confirm(`Are you sure you want to ${actionText} user ${userEmail}?`)) {
      return;
    }
    try {
      const res = await adminService.toggleBanUser(userId);
      if (res.success) {
        setActionMessage({
          type: "success",
          text: currentlyBanned
            ? `User ${userEmail} ban lifted successfully.`
            : `User ${userEmail} has been banned.`
        });
        loadAdminData();
      }
    } catch (err) {
      setActionMessage({ type: "error", text: err.message || `Failed to ${actionText} user.` });
    }
  };

  // Listing Actions: Ban / Unban
  const handleToggleBanListing = async (homeId, title, currentlyBanned) => {
    const actionText = currentlyBanned ? "lift the ban on" : "ban";
    if (!window.confirm(`Are you sure you want to ${actionText} listing "${title}"?`)) {
      return;
    }
    try {
      const res = await adminService.toggleBanHome(homeId);
      if (res.success) {
        setActionMessage({
          type: "success",
          text: currentlyBanned
            ? `Listing "${title}" ban lifted successfully.`
            : `Listing "${title}" has been banned. Guests will see "This house banned by super admin" on cards.`
        });
        loadAdminData();
      }
    } catch (err) {
      setActionMessage({ type: "error", text: err.message || `Failed to ${actionText} listing.` });
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return allUsers.filter((u) => {
      const matchesSearch =
        searchQuery === "" ||
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole = roleFilter === "all" || u.userType === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [allUsers, searchQuery, roleFilter]);

  // Filtered Listings
  const filteredListings = useMemo(() => {
    return allListings.filter((h) => {
      return (
        searchQuery === "" ||
        h.houseName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        h.location?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        h.category?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [allListings, searchQuery]);

  // Filtered Bookings
  const filteredBookings = useMemo(() => {
    return allBookings.filter((b) => {
      const homeName = b.home?.houseName || "Stay";
      return (
        searchQuery === "" ||
        homeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.guestName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.guestEmail?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b._id.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [allBookings, searchQuery]);

  // KPI Calculations
  const hostsCount = allUsers.filter((u) => u.userType === "host").length;
  const guestsCount = allUsers.filter((u) => u.userType === "guest").length;
  const bannedUsersCount = allUsers.filter((u) => u.isBanned).length;
  const bannedListingsCount = allListings.filter((h) => h.isBanned).length;

  const totalRevenueVal = useMemo(() => {
    if (stats?.bookings?.totalVolume) return Number(stats.bookings.totalVolume);
    return allBookings.reduce((sum, b) => sum + (Number(b.totalPrice) || 0), 0);
  }, [stats, allBookings]);

  // StayNest Platform Earnings: 17% commission (14% guest fee + 3% host fee)
  const totalPlatformEarnings = useMemo(() => {
    if (stats?.bookings?.totalPlatformEarnings) return Number(stats.bookings.totalPlatformEarnings);
    return allBookings
      .filter((b) => b.status === "Confirmed")
      .reduce((sum, b) => {
        if (b.platformFee !== undefined && b.platformFee > 0) return sum + b.platformFee;
        const base = b.basePrice || Math.round((Number(b.totalPrice) || 0) / 1.14);
        return sum + Math.round(base * 0.17 * 100) / 100;
      }, 0);
  }, [stats, allBookings]);

  // Total Host Disbursements: 97% of base sent via Stripe Connect
  const totalHostDisbursed = useMemo(() => {
    return allBookings
      .filter((b) => b.status === "Confirmed")
      .reduce((sum, b) => {
        if (b.hostPayout !== undefined && b.hostPayout > 0) return sum + b.hostPayout;
        const base = b.basePrice || Math.round((Number(b.totalPrice) || 0) / 1.14);
        const fee = b.hostFee !== undefined && b.hostFee > 0 ? b.hostFee : Math.round(base * 0.03 * 100) / 100;
        return sum + Math.max(0, base - fee);
      }, 0);
  }, [allBookings]);

  // Chart & Demographics Calculations
  const confirmedBookingsCount = useMemo(() => {
    return allBookings.filter((b) => b.status === "Confirmed").length;
  }, [allBookings]);

  const guestPercentage = useMemo(() => {
    return allUsers.length > 0 ? Math.round((guestsCount / allUsers.length) * 100) : 67;
  }, [allUsers, guestsCount]);

  const hostPercentage = useMemo(() => {
    return allUsers.length > 0 ? Math.round((hostsCount / allUsers.length) * 100) : 17;
  }, [allUsers, hostsCount]);

  const completionRate = useMemo(() => {
    return allBookings.length > 0 ? Math.round((confirmedBookingsCount / allBookings.length) * 100) : 100;
  }, [allBookings, confirmedBookingsCount]);

  // Loading state
  if (authLoading) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <i className="fa-solid fa-circle-notch fa-spin text-5xl text-rose-500"></i>
      </div>
    );
  }

  // Auth Guard
  if (!isLoggedIn || !user || user.userType !== "superadmin") {
    return (
      <AccessRestricted
        title="Super Admin Console is restricted"
        subtitle="This portal requires verified Super Administrator privileges. Guests and Hosts are not authorized to view platform management metrics or access user moderation controls."
        badge="Access Restricted · Super Admin Only"
        icon="fa-solid fa-shield-halved"
        mode="auth"
        primaryText="Log In as Super Admin"
        primaryTo="/login?redirect=/admin/dashboard"
        secondaryText="Explore Stays as Guest"
        secondaryTo="/home-list"
      />
    );
  }

  return (
    <div className="admin-page-bg">
      {/* Toast Alert Message */}
      {actionMessage && (
        <div className={`admin-toast-alert ${actionMessage.type}`} style={{ position: "fixed", top: "20px", right: "20px", zIndex: 1000 }}>
          <i className={`fa-solid ${actionMessage.type === "success" ? "fa-circle-check" : "fa-triangle-exclamation"}`}></i>
          <span>{actionMessage.text}</span>
          <button type="button" onClick={() => setActionMessage(null)} className="admin-toast-close">
            &times;
          </button>
        </div>
      )}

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
        {/* LEFT SIDEBAR                                                 */}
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
                <span className="brand-badge">SUPER ADMIN</span>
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
              className={`admin-nav-item ${activeTab === "users" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("users");
                setSearchQuery("");
                setMobileMenuOpen(false);
              }}
            >
              <i className="fa-solid fa-users"></i>
              <span>Users Directory</span>
              <span className="admin-count-pill">{allUsers.length}</span>
              {activeTab === "users" && <span className="admin-active-dot"></span>}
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
              <span className="admin-count-pill">{allListings.length}</span>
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
              <span>Reservations</span>
              <span className="admin-count-pill">{allBookings.length}</span>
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
              <span>Platform Revenue</span>
              <span className="admin-count-pill" style={{ background: "#FFF1F2", color: "#E11D48" }}>
                +${Math.round(totalPlatformEarnings).toLocaleString()}
              </span>
              {activeTab === "revenue" && <span className="admin-active-dot"></span>}
            </button>

            <button
              type="button"
              className={`admin-nav-item ${activeTab === "settings" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("settings");
                setSearchQuery("");
                setMobileMenuOpen(false);
              }}
            >
              <i className="fa-solid fa-gear"></i>
              <span>Settings & Auth</span>
              {activeTab === "settings" && <span className="admin-active-dot"></span>}
            </button>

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
                <span className="brand-badge">ADMIN</span>
              </div>
            </div>

            {/* Search Input */}
            <div className="admin-search-wrapper">
              <i className="fa-solid fa-magnifying-glass admin-search-icon"></i>
              <input
                type="text"
                placeholder={
                  activeTab === "users"
                    ? "Search users by name or email..."
                    : activeTab === "listings"
                    ? "Search stays by title, city, or style..."
                    : activeTab === "bookings"
                    ? "Search reservations by guest or stay..."
                    : activeTab === "revenue"
                    ? "Search ledger by guest, host, booking ID, or property..."
                    : "Search platform metrics, users, stays..."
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

            {/* Quick Action Pills & Profile */}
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
                onClick={() => alert("All backend services and platform databases are fully operational.")}
              >
                <i className="fa-regular fa-bell"></i>
                <span className="admin-notif-dot"></span>
              </button>

              {/* Super Admin Profile Pill */}
              <div className="admin-profile-pill">
                <div className="admin-profile-avatar">
                  {user?.profilePic ? (
                    <img src={user.profilePic} alt="Admin" />
                  ) : (
                    <span>SA</span>
                  )}
                </div>
                <div className="admin-profile-text">
                  <span className="admin-name">{user?.firstName || "Super"} {user?.lastName || "Admin"}</span>
                  <span className="admin-role-badge">ROOT ADMIN</span>
                </div>
              </div>
            </div>
          </header>

          {/* ============================================================ */}
          {/* TAB 1: LISTINGS & STAYS (MATCHING USER REFERENCE IMAGE!)     */}
          {/* ============================================================ */}
          {activeTab === "listings" && (
            <div className="admin-tab-content fade-in">
              <div style={{ marginBottom: "16px" }}>
                <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0F172A", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
                  Published Stays & Homes
                </h1>
                <p style={{ fontSize: "0.88rem", color: "#64748B", margin: 0 }}>
                  Supervise active inventory, nightly pricing, and community moderation.
                </p>
              </div>

              {filteredListings.length === 0 ? (
                <div className="dashboard-empty-card" style={{ background: "#FFFFFF", borderRadius: "20px", padding: "48px 24px" }}>
                  <div className="empty-icon-circle" style={{ background: "#FFF1F2", color: "#E11D48" }}>
                    <i className="fa-solid fa-house-chimney-crack"></i>
                  </div>
                  <h3 style={{ fontSize: "1.3rem", fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>
                    No listings found
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "#6B7280", maxWidth: "480px", margin: "0 auto" }}>
                    No properties match your current search criteria.
                  </p>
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
                      {filteredListings.map((home) => {
                        const isBanned = Boolean(home.isBanned);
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
                                    Host: {home.hostName || "Host"}
                                  </span>
                                  {isBanned && (
                                    <span style={{ fontSize: "0.72rem", color: "#E11D48", fontWeight: 700, display: "block" }}>
                                      (Banned by Super Admin)
                                    </span>
                                  )}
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

                                {isBanned ? (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleBanListing(home._id, home.houseName, true)}
                                    style={{
                                      background: "#ECFDF5",
                                      border: "1px solid #A7F3D0",
                                      color: "#059669",
                                      borderRadius: "8px",
                                      padding: "5px 12px",
                                      fontSize: "0.78rem",
                                      fontWeight: 700,
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "5px"
                                    }}
                                    title="Lift ban on this listing"
                                  >
                                    <i className="fa-solid fa-shield-check text-xs"></i> Unban
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleBanListing(home._id, home.houseName, false)}
                                    style={{
                                      background: "#FFF1F2",
                                      border: "1px solid #FECDD3",
                                      color: "#E11D48",
                                      borderRadius: "8px",
                                      padding: "5px 12px",
                                      fontSize: "0.78rem",
                                      fontWeight: 700,
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "5px"
                                    }}
                                    title="Ban this listing"
                                  >
                                    <i className="fa-solid fa-trash-can text-xs"></i> Ban Stay
                                  </button>
                                )}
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
          {/* TAB 2: USERS DIRECTORY                                       */}
          {/* ============================================================ */}
          {activeTab === "users" && (
            <div className="admin-tab-content fade-in">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
                <div>
                  <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0F172A", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
                    Platform Users Directory
                  </h1>
                  <p style={{ fontSize: "0.88rem", color: "#64748B", margin: 0 }}>
                    Manage user accounts, review roles, and enforce moderation bans.
                  </p>
                </div>

                <div className="admin-role-chips">
                  <button
                    type="button"
                    className={`role-chip-btn ${roleFilter === "all" ? "active" : ""}`}
                    onClick={() => setRoleFilter("all")}
                  >
                    All ({allUsers.length})
                  </button>
                  <button
                    type="button"
                    className={`role-chip-btn ${roleFilter === "host" ? "active" : ""}`}
                    onClick={() => setRoleFilter("host")}
                  >
                    Hosts ({hostsCount})
                  </button>
                  <button
                    type="button"
                    className={`role-chip-btn ${roleFilter === "guest" ? "active" : ""}`}
                    onClick={() => setRoleFilter("guest")}
                  >
                    Guests ({guestsCount})
                  </button>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="dashboard-empty-card" style={{ background: "#FFFFFF", borderRadius: "20px", padding: "48px 24px" }}>
                  <div className="empty-icon-circle" style={{ background: "#EEF2FF", color: "#4F46E5" }}>
                    <i className="fa-solid fa-user-slash"></i>
                  </div>
                  <h3 style={{ fontSize: "1.3rem", fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>
                    No users found
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "#6B7280", maxWidth: "480px", margin: "0 auto" }}>
                    No user accounts match your search query.
                  </p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table-styled">
                    <thead>
                      <tr>
                        <th>USER</th>
                        <th>EMAIL</th>
                        <th>ACCOUNT ROLE</th>
                        <th>HOSTED STAYS</th>
                        <th>BOOKINGS</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => {
                        const isSuper = u.userType === "superadmin";
                        const isHost = u.userType === "host";
                        const isBanned = Boolean(u.isBanned);
                        const initials = `${(u.firstName || "U")[0]}${(u.lastName || "")[0] || ""}`.toUpperCase();

                        return (
                          <tr key={u._id}>
                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                <div
                                  className="admin-avatar-mini"
                                  style={{
                                    background: isSuper ? "#FFF1F2" : isHost ? "#EDE9FE" : "#ECFDF5",
                                    color: isSuper ? "#E11D48" : isHost ? "#7C3AED" : "#059669"
                                  }}
                                >
                                  {u.profilePic ? (
                                    <img src={u.profilePic} alt={u.firstName} />
                                  ) : (
                                    <span>{initials}</span>
                                  )}
                                </div>
                                <div>
                                  <strong style={{ color: "#0F172A", display: "block" }}>
                                    {u.firstName} {u.lastName || ""}
                                  </strong>
                                  {isBanned && (
                                    <span style={{ fontSize: "0.72rem", color: "#E11D48", fontWeight: 700 }}>
                                      (Banned User)
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td>
                              <span style={{ color: "#475569" }}>{u.email}</span>
                            </td>

                            <td>
                              <span
                                style={{
                                  fontSize: "0.72rem",
                                  fontWeight: 800,
                                  textTransform: "uppercase",
                                  padding: "3px 9px",
                                  borderRadius: "6px",
                                  background: isSuper ? "#FFF1F2" : isHost ? "#EDE9FE" : "#ECFDF5",
                                  color: isSuper ? "#E11D48" : isHost ? "#7C3AED" : "#059669"
                                }}
                              >
                                {u.userType}
                              </span>
                            </td>

                            <td>
                              <span style={{ color: "#0F172A", fontWeight: 500 }}>
                                {u.hostedHomesCount ?? 0} listings
                              </span>
                            </td>

                            <td>
                              <span style={{ color: "#0F172A", fontWeight: 500 }}>
                                {u.bookingsCount ?? 0} trips
                              </span>
                            </td>

                            <td>
                              {isSuper ? (
                                <span style={{ color: "#94A3B8", fontSize: "0.8rem", fontWeight: 700 }}>
                                  Protected
                                </span>
                              ) : isBanned ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleBanUser(u._id, u.email, true)}
                                  style={{
                                    background: "#ECFDF5",
                                    border: "1px solid #A7F3D0",
                                    color: "#059669",
                                    borderRadius: "8px",
                                    padding: "5px 12px",
                                    fontSize: "0.78rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px"
                                  }}
                                  title="Lift ban on this user"
                                >
                                  <i className="fa-solid fa-shield-check text-xs"></i> Unban
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleBanUser(u._id, u.email, false)}
                                  style={{
                                    background: "#FFF1F2",
                                    border: "1px solid #FECDD3",
                                    color: "#E11D48",
                                    borderRadius: "8px",
                                    padding: "5px 12px",
                                    fontSize: "0.78rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px"
                                  }}
                                  title="Ban this user"
                                >
                                  <i className="fa-solid fa-trash-can text-xs"></i> Delete / Ban
                                </button>
                              )}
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
          {/* TAB 3: GUEST RESERVATIONS & STAYS                            */}
          {/* ============================================================ */}
          {activeTab === "bookings" && (
            <div className="admin-tab-content fade-in">
              <div style={{ marginBottom: "16px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                <div>
                  <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0F172A", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
                    Platform Reservations & Stays
                  </h1>
                  <p style={{ fontSize: "0.88rem", color: "#64748B", margin: 0 }}>
                    Super Admin supervision of reserved stays, traveler parties, and stay timelines.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("revenue")}
                  className="btn-admin-action-secondary"
                  style={{ color: "#E11D48", borderColor: "#FECDD3", background: "#FFF1F2" }}
                >
                  <i className="fa-solid fa-sack-dollar"></i> View Platform Revenue
                </button>
              </div>

              {filteredBookings.length === 0 ? (
                <div className="dashboard-empty-card" style={{ background: "#FFFFFF", borderRadius: "20px", padding: "48px 24px" }}>
                  <div className="empty-icon-circle" style={{ background: "#ECFDF5", color: "#059669" }}>
                    <i className="fa-solid fa-receipt"></i>
                  </div>
                  <h3 style={{ fontSize: "1.3rem", fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>
                    No bookings found
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "#6B7280", maxWidth: "480px", margin: "0 auto" }}>
                    No reservations match your current search query.
                  </p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table-styled">
                    <thead>
                      <tr>
                        <th>BOOKING ID</th>
                        <th>GUEST</th>
                        <th>PROPERTY & HOST</th>
                        <th>RESERVED DATES</th>
                        <th>NIGHTS & GUESTS</th>
                        <th>TOTAL CHARGED</th>
                        <th>STATUS</th>
                        <th>PROTECTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => {
                        const shortId = `#${b._id.slice(-8).toUpperCase()}`;
                        const isConfirmed = b.status === "Confirmed";
                        const sDate = b.checkIn ? new Date(b.checkIn).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
                        const eDate = b.checkOut ? new Date(b.checkOut).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
                        const nNights = b.nights || 1;
                        const hostName = b.home?.host?.firstName
                          ? `${b.home.host.firstName} ${b.home.host.lastName || ""}`
                          : (b.home?.hostName || "Host");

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
                                <div className="admin-avatar-mini" style={{ background: "#EEF2FF", color: "#4F46E5" }}>
                                  {(b.guestName || "G").slice(0, 2).toUpperCase()}
                                </div>
                                <div>
                                  <strong style={{ color: "#0F172A", display: "block" }}>
                                    {b.guestName || "Guest"}
                                  </strong>
                                  <span style={{ fontSize: "0.78rem", color: "#64748B" }}>
                                    {b.guestEmail || "No email"}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td>
                              <div>
                                <strong style={{ color: "#0F172A", display: "block" }}>
                                  {b.home?.houseName || "Rental Flat"}
                                </strong>
                                <span style={{ fontSize: "0.78rem", color: "#64748B" }}>
                                  Host: {hostName}
                                </span>
                              </div>
                            </td>

                            <td>
                              <strong style={{ color: "#0F172A" }}>{sDate} &mdash; {eDate}</strong>
                            </td>

                            <td>
                              <span style={{ fontWeight: 600 }}>{nNights} nights &middot; {b.guests || 2} guests</span>
                            </td>

                            <td>
                              <strong style={{ color: "#0F172A", fontSize: "0.95rem" }}>
                                ${b.totalPrice || 0}
                              </strong>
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
          {/* TAB 4: PLATFORM REVENUE & STRIPE SPLIT LEDGER (SUPER ADMIN)  */}
          {/* ============================================================ */}
          {activeTab === "revenue" && (
            <div className="admin-tab-content fade-in">
              <div style={{ marginBottom: "20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "16px" }}>
                <div>
                  <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0F172A", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
                    Platform Revenue & Stripe Connect Ledger
                  </h1>
                  <p style={{ fontSize: "0.88rem", color: "#64748B", margin: 0 }}>
                    Super Admin audit of StayNest's 17% commission earnings, 97% host payouts, and verified Stripe transactions.
                  </p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <a
                    href="https://dashboard.stripe.com/test/payments"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-stripe-portal"
                    style={{ padding: "8px 16px", fontSize: "0.85rem" }}
                  >
                    <i className="fa-solid fa-arrow-up-right-from-square" style={{ fontSize: "0.95rem" }}></i>
                    <span>Open Payment Portal ↗</span>
                  </a>
                </div>
              </div>

              {/* 4 Financial KPI Cards */}
              <div className="metrics-grid-four" style={{ marginBottom: "24px" }}>
                <div className="metric-card-box">
                  <div className="metric-icon-wrap" style={{ background: "#FFF1F2", color: "#E11D48" }}>
                    <i className="fa-solid fa-house-chimney"></i>
                  </div>
                  <div className="metric-info">
                    <div className="metric-num-val" style={{ color: "#E11D48" }}>
                      +${Math.round(totalPlatformEarnings).toLocaleString()}
                    </div>
                    <div className="metric-label-txt">StayNest Earnings (17%)</div>
                    <div className="metric-sub-note" style={{ color: "#E11D48" }}>
                      <i className="fa-solid fa-arrow-trend-up"></i> 14% Guest Fee + 3% Host Fee
                    </div>
                  </div>
                </div>

                <div className="metric-card-box">
                  <div className="metric-icon-wrap" style={{ background: "#EFF6FF", color: "#2563EB" }}>
                    <i className="fa-solid fa-chart-line"></i>
                  </div>
                  <div className="metric-info">
                    <div className="metric-num-val">
                      ${Math.round(totalRevenueVal).toLocaleString()}
                    </div>
                    <div className="metric-label-txt">Gross Processed Volume</div>
                    <div className="metric-sub-note" style={{ color: "#2563EB" }}>
                      <i className="fa-solid fa-receipt"></i> Total Guest Charges Paid
                    </div>
                  </div>
                </div>

                <div className="metric-card-box">
                  <div className="metric-icon-wrap" style={{ background: "#ECFDF5", color: "#059669" }}>
                    <i className="fa-solid fa-wallet"></i>
                  </div>
                  <div className="metric-info">
                    <div className="metric-num-val" style={{ color: "#059669" }}>
                      ${Math.round(totalHostDisbursed).toLocaleString()}
                    </div>
                    <div className="metric-label-txt">Host Disbursements</div>
                    <div className="metric-sub-note" style={{ color: "#059669" }}>
                      <i className="fa-solid fa-building-columns"></i> 97% Transferred to Hosts
                    </div>
                  </div>
                </div>

                <div className="metric-card-box">
                  <div className="metric-icon-wrap" style={{ background: "#F5F3FF", color: "#7C3AED" }}>
                    <i className="fa-solid fa-scale-balanced"></i>
                  </div>
                  <div className="metric-info">
                    <div className="metric-num-val" style={{ color: "#7C3AED" }}>
                      17.0%
                    </div>
                    <div className="metric-label-txt">Platform Net Margin</div>
                    <div className="metric-sub-note" style={{ color: "#059669" }}>
                      <i className="fa-solid fa-circle-check"></i> Automated Split Engine
                    </div>
                  </div>
                </div>
              </div>

              {/* Commission Split Architecture Banner */}
              <div className="revenue-split-banner">
                <div className="revenue-split-steps">
                  <span style={{ fontWeight: 800, color: "#0F172A" }}>StayNest Commission Architecture:</span>
                  <span className="revenue-step-pill base">
                    <i className="fa-solid fa-moon"></i> Base Rate: $300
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
                <div style={{ fontSize: "0.78rem", color: "#E11D48", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
                  <i className="fa-solid fa-scale-balanced text-base"></i> Live Financial Split Ledger
                </div>
              </div>

              {/* Itemized Financial Ledger Table */}
              {filteredBookings.length === 0 ? (
                <div className="dashboard-empty-card" style={{ background: "#FFFFFF", borderRadius: "20px", padding: "48px 24px" }}>
                  <div className="empty-icon-circle" style={{ background: "#FFF1F2", color: "#E11D48" }}>
                    <i className="fa-solid fa-receipt"></i>
                  </div>
                  <h3 style={{ fontSize: "1.3rem", fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>
                    No revenue transactions found
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "#6B7280", maxWidth: "480px", margin: "0 auto" }}>
                    Completed guest reservations will automatically display here with itemized card details, host disbursements, and direct Stripe Portal links.
                  </p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table-styled">
                    <thead>
                      <tr>
                        <th>BOOKING ID & DATE</th>
                        <th>PROPERTY & HOST</th>
                        <th>GUEST</th>
                        <th>GUEST CHARGED</th>
                        <th>HOST DISBURSED</th>
                        <th>STAYNEST REVENUE</th>
                        <th>PAYMENT METHOD</th>
                        <th>STRIPE PORTAL</th>
                        <th>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => {
                        const shortId = `#${b._id.slice(-8).toUpperCase()}`;
                        const bookingDate = new Date(b.createdAt || Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                        const nNights = b.nights || 1;
                        const base = b.basePrice || (b.pricePerNight ? b.pricePerNight * nNights : Math.round((b.totalPrice || 0) / 1.14));
                        const guestFeeVal = b.guestFee !== undefined && b.guestFee > 0 ? b.guestFee : Math.round(base * 0.14 * 100) / 100;
                        const hostFeeVal = b.hostFee !== undefined && b.hostFee > 0 ? b.hostFee : Math.round(base * 0.03 * 100) / 100;
                        const hostPayoutVal = b.hostPayout !== undefined && b.hostPayout > 0 ? b.hostPayout : Math.max(0, base - hostFeeVal);
                        const platformEarnVal = b.platformFee !== undefined && b.platformFee > 0 ? b.platformFee : Math.round((guestFeeVal + hostFeeVal) * 100) / 100;
                        const guestTotalPaid = b.totalPrice || (base + guestFeeVal);
                        const cardBrand = b.cardBrand || "Visa";
                        const cardLast4 = b.cardLast4 || "4242";
                        const cardExp = `${b.cardExpMonth || 12}/${b.cardExpYear ? String(b.cardExpYear).slice(-2) : "28"}`;
                        const stripeUrl = b.stripeDashboardUrl || `https://dashboard.stripe.com/test/payments/${b.stripePaymentIntentId || ""}`;
                        const hostName = b.home?.host?.firstName
                          ? `${b.home.host.firstName} ${b.home.host.lastName || ""}`
                          : (b.home?.hostName || "Host");

                        return (
                          <tr key={b._id}>
                            <td style={{ whiteSpace: "nowrap" }}>
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                                  <span style={{ fontFamily: "monospace", fontWeight: 700, color: "#475569", fontSize: "0.82rem" }}>
                                    {shortId}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyBookingId(shortId)}
                                    title="Copy Booking ID"
                                    style={{
                                      background: "transparent",
                                      border: "none",
                                      cursor: "pointer",
                                      color: copiedId === shortId ? "#059669" : "#94A3B8",
                                      padding: "1px 3px",
                                      fontSize: "0.75rem"
                                    }}
                                  >
                                    {copiedId === shortId ? (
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
                              <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: "240px" }}>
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
                                  <span style={{ fontSize: "0.78rem", color: "#64748B" }}>Host: {hostName}</span>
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
                              <strong style={{ color: "#0F172A", fontSize: "0.95rem" }}>${guestTotalPaid}</strong>
                            </td>

                            <td style={{ whiteSpace: "nowrap" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                <strong style={{ color: "#059669", fontSize: "0.95rem" }}>${hostPayoutVal}</strong>
                                <span style={{ fontSize: "0.65rem", fontWeight: 800, background: "#ECFDF5", color: "#059669", padding: "1px 5px", borderRadius: "4px" }}>
                                  97%
                                </span>
                              </div>
                            </td>

                            <td style={{ whiteSpace: "nowrap" }}>
                              <span
                                style={{
                                  background: "#FFF1F2",
                                  color: "#E11D48",
                                  fontWeight: 800,
                                  fontSize: "0.85rem",
                                  padding: "4px 10px",
                                  borderRadius: "6px",
                                  display: "inline-block"
                                }}
                              >
                                +${platformEarnVal}
                              </span>
                            </td>

                            <td style={{ whiteSpace: "nowrap" }}>
                              <div className="card-badge-chip">
                                <i className={`card-brand-icon ${cardBrand.toLowerCase() === "mastercard" ? "fa-brands fa-cc-mastercard text-orange-600" : "fa-brands fa-cc-visa text-blue-600"}`}></i>
                                <span className="card-last4">&bull;&bull;&bull;&bull; {cardLast4}</span>
                                <span className="card-exp">{cardExp}</span>
                              </div>
                            </td>

                            <td style={{ whiteSpace: "nowrap" }}>
                              <a
                                href={stripeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-stripe-portal"
                                title="Open transaction in Payment Portal"
                              >
                                <i className="fa-solid fa-arrow-up-right-from-square text-xs"></i>
                                <span>Portal ↗</span>
                              </a>
                            </td>

                            <td style={{ whiteSpace: "nowrap" }}>
                              <span className="badge-booking-confirmed">
                                <i className="fa-solid fa-circle-check text-xs"></i> Captured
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
          {/* TAB 5: DASHBOARD OVERVIEW                                    */}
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
                      <p className="admin-card-sub">Booking trends & reservation volume</p>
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
                      <h3 className="admin-card-title">Platform Gross Volume</h3>
                      <p className="admin-card-sub">Completed Stays & Stored Value</p>
                    </div>
                  </div>

                  {/* Summary Metric Badges */}
                  <div className="admin-perf-metrics-row">
                    <div className="perf-metric-item">
                      <span className="perf-num">${Math.round(totalRevenueVal).toLocaleString()}</span>
                      <span className="perf-label">Gross Vol</span>
                    </div>
                    <div className="perf-metric-item">
                      <span className="perf-num">${Math.round(totalPlatformEarnings).toLocaleString()}</span>
                      <span className="perf-label">17% Service Fee</span>
                    </div>
                    <div className="perf-metric-item">
                      <span className="perf-num">{allListings.length}</span>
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
                      <h3 className="admin-card-title">User Demographics & Roles</h3>
                      <p className="admin-card-sub">Active account registrations & traveler types</p>
                    </div>
                    <button type="button" className="btn-outline-pill text-xs" onClick={() => setActiveTab("users")}>
                      View Directory →
                    </button>
                  </div>

                  <div className="admin-visitors-row">
                    {/* Guest Section */}
                    <div className="visitor-metric-col">
                      <div className="visitor-header">
                        <div className="visitor-icon guest">
                          <i className="fa-solid fa-person-walking-luggage"></i>
                        </div>
                        <div>
                          <span className="visitor-type-label">Guest Travelers</span>
                          <span className="visitor-main-val">{guestsCount} Guests</span>
                        </div>
                      </div>
                      <div className="visitor-spark-wrap">
                        <svg className="spark-svg" viewBox="0 0 100 30">
                          <path d="M 0 25 Q 25 15, 50 18 T 100 5" fill="none" stroke="#10B981" strokeWidth="2.5" />
                        </svg>
                        <span className="visitor-up-pill">
                          <i className="fa-solid fa-arrow-up"></i> {guestPercentage}%
                        </span>
                      </div>
                      <span className="visitor-caption">Explore & book homes worldwide</span>
                    </div>

                    <div className="visitor-divider"></div>

                    {/* Host Section */}
                    <div className="visitor-metric-col">
                      <div className="visitor-header">
                        <div className="visitor-icon host">
                          <i className="fa-solid fa-house-chimney-user"></i>
                        </div>
                        <div>
                          <span className="visitor-type-label">Host Partners</span>
                          <span className="visitor-main-val">{hostsCount} Hosts</span>
                        </div>
                      </div>
                      <div className="visitor-spark-wrap">
                        <svg className="spark-svg" viewBox="0 0 100 30">
                          <path d="M 0 20 Q 30 24, 60 12 T 100 6" fill="none" stroke="#3B82F6" strokeWidth="2.5" />
                        </svg>
                        <span className="visitor-up-pill blue">
                          <i className="fa-solid fa-arrow-up"></i> {hostPercentage}%
                        </span>
                      </div>
                      <span className="visitor-caption">Publishes listings & hosts travelers</span>
                    </div>

                    <div className="visitor-divider"></div>

                    {/* Super Admin Section */}
                    <div className="visitor-metric-col">
                      <div className="visitor-header">
                        <div className="visitor-icon admin">
                          <i className="fa-solid fa-shield-halved"></i>
                        </div>
                        <div>
                          <span className="visitor-type-label">Super Administrators</span>
                          <span className="visitor-main-val">1 Admin</span>
                        </div>
                      </div>
                      <div className="visitor-spark-wrap">
                        <svg className="spark-svg" viewBox="0 0 100 30">
                          <path d="M 0 15 L 100 15" fill="none" stroke="#E11D48" strokeWidth="2.5" strokeDasharray="4,4" />
                        </svg>
                        <span className="visitor-up-pill rose">
                          <i className="fa-solid fa-check"></i> Root
                        </span>
                      </div>
                      <span className="visitor-caption">Full system access & moderation</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* BOTTOM ROW: Donut / Radial Gauges (Left) + Top Performers (Right) */}
              <div className="admin-grid-bottom">
                {/* CARD 4: Radial Progress Rings matching reference image */}
                <div className="admin-card admin-card-gauges">
                  <div className="admin-card-header">
                    <h3 className="admin-card-title">Community & Health Ratios</h3>
                    <p className="admin-card-sub">Real-time platform distribution</p>
                  </div>

                  <div className="admin-gauges-row">
                    {/* Ring 1: Guest Demographics */}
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
                            strokeDashoffset={251.2 - (251.2 * guestPercentage) / 100}
                          />
                        </svg>
                        <div className="radial-center-text">
                          <span className="radial-pct">{guestPercentage}%</span>
                        </div>
                      </div>
                      <span className="gauge-label">Guests Share</span>
                      <span className="gauge-val">{guestsCount} Travelers</span>
                    </div>

                    {/* Ring 2: Host Share */}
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
                            strokeDashoffset={251.2 - (251.2 * hostPercentage) / 100}
                          />
                        </svg>
                        <div className="radial-center-text">
                          <span className="radial-pct">{hostPercentage}%</span>
                        </div>
                      </div>
                      <span className="gauge-label">Hosts Share</span>
                      <span className="gauge-val">{hostsCount} Host Partners</span>
                    </div>

                    {/* Ring 3: Booking Completion */}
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
                            strokeDashoffset={251.2 - (251.2 * completionRate) / 100}
                          />
                        </svg>
                        <div className="radial-center-text">
                          <span className="radial-pct">{completionRate}%</span>
                        </div>
                      </div>
                      <span className="gauge-label">Trip Completion</span>
                      <span className="gauge-val">{confirmedBookingsCount} Confirmed</span>
                    </div>
                  </div>
                </div>

                {/* CARD 5: Top Listings & Quick Stats */}
                <div className="admin-card admin-card-top-items">
                  <div className="admin-card-header">
                    <h3 className="admin-card-title">Top Rated Stays</h3>
                    <button type="button" className="btn-outline-pill text-xs" onClick={() => setActiveTab("listings")}>
                      All Stays →
                    </button>
                  </div>

                  <div className="admin-top-list">
                    {(stats?.listings?.topListings || allListings.slice(0, 3)).map((h, i) => (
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

          {/* TAB 5: SETTINGS & AUTH                                       */}
          {/* ============================================================ */}
          {activeTab === "settings" && (
            <div className="admin-tab-content fade-in">
              <div style={{ marginBottom: "16px" }}>
                <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0F172A", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
                  Super Admin Security & Credentials
                </h1>
                <p style={{ fontSize: "0.88rem", color: "#64748B", margin: 0 }}>
                  Active session details, system clearance, and platform settings.
                </p>
              </div>

              <div className="admin-table-wrap" style={{ padding: "28px", maxWidth: "600px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "20px" }}>
                  <div
                    style={{
                      width: "56px",
                      height: "56px",
                      borderRadius: "16px",
                      background: "var(--airbnb-gradient)",
                      color: "white",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.5rem"
                    }}
                  >
                    <i className="fa-solid fa-shield-halved"></i>
                  </div>
                  <div>
                    <h3 style={{ fontSize: "1.2rem", fontWeight: 800, color: "#0F172A", margin: 0 }}>
                      {user.firstName} {user.lastName || "Admin"}
                    </h3>
                    <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#E11D48" }}>
                      Root Platform Administrator
                    </span>
                  </div>
                </div>

                <div style={{ borderTop: "1px solid #E2E8F0", paddingTop: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div>
                    <span style={{ fontSize: "0.75rem", color: "#64748B", fontWeight: 700, textTransform: "uppercase" }}>
                      Authorized Email
                    </span>
                    <div style={{ fontSize: "0.92rem", fontWeight: 600, color: "#0F172A" }}>{user.email}</div>
                  </div>
                  <div>
                    <span style={{ fontSize: "0.75rem", color: "#64748B", fontWeight: 700, textTransform: "uppercase" }}>
                      Role Clearance
                    </span>
                    <div style={{ fontSize: "0.92rem", fontWeight: 600, color: "#059669" }}>
                      Super Admin (Platform Moderation & Security)
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: "24px", paddingTop: "16px", borderTop: "1px solid #E2E8F0" }}>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="btn-action-ban"
                    style={{ padding: "10px 20px" }}
                  >
                    <i className="fa-solid fa-arrow-right-from-bracket"></i> Sign Out of Super Admin
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
