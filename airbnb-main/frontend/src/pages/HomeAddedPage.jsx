import React from "react";
import { Link, useLocation } from "react-router-dom";

export default function HomeAddedPage() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);

  const queryHome = {
    _id: searchParams.get("id") || "",
    houseName: searchParams.get("title") || "Santorini Cliffside Cave Villa",
    location: searchParams.get("location") || "Oia, Santorini, Greece",
    category: searchParams.get("category") || "City Flats",
    price: searchParams.get("price") || 350,
    rating: searchParams.get("rating") || 4.95,
    bedrooms: searchParams.get("bedrooms") || 2,
    bathrooms: searchParams.get("bathrooms") || 1,
    maxGuests: searchParams.get("maxGuests") || 4,
    photoUrl: searchParams.get("photo") || "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=600",
    photos: []
  };

  const home = location.state?.home || queryHome;

  const primaryPhoto =
    home.photoUrl ||
    (home.photos && home.photos[0]) ||
    "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=600";

  return (
    <main className="home-added-page">
      <div className="home-added-card">
        {/* Centered Celebration Checkmark */}
        <div className="home-added-icon-wrap">
          <i className="fa-solid fa-check"></i>
        </div>

        {/* Title & Status Badge */}
        <div style={{ textAlign: "center" }}>
          <span className="home-added-badge">
            <i className="fa-solid fa-sparkles"></i> Listing Published Live
          </span>
          <h1 className="home-added-title">
            Your flat is officially listed!
          </h1>
          <p className="home-added-subtitle">
            Guests worldwide can now discover and book your stay. Your reservation calendar is active.
          </p>
        </div>

        {/* Listing Snapshot Preview Card */}
        <div className="home-added-preview">
          {primaryPhoto ? (
            <img
              src={primaryPhoto}
              alt={home.houseName}
              className="home-added-thumb"
            />
          ) : (
            <div className="home-added-thumb" style={{ display: "flex", alignItems: "center", justifyContent: "center", color: "#94A3B8", fontSize: "24px" }}>
              <i className="fa-solid fa-house"></i>
            </div>
          )}

          <div className="home-added-preview-info">
            <h3 className="home-added-stay-title" title={home.houseName}>
              {home.houseName}
            </h3>
            <p className="home-added-stay-loc">
              <i className="fa-solid fa-location-dot" style={{ color: "#FF385C" }}></i>
              <span>{home.location}</span>
            </p>
            <div className="home-added-stay-meta">
              <span className="home-added-price">
                ${home.price}{" "}
                <span className="home-added-price-sub">/ night</span>
              </span>
              <span className="home-added-rating">
                <i className="fa-solid fa-star"></i>
                {home.rating ? Number(home.rating).toFixed(2) : "4.95"}
              </span>
              <span className="home-added-category-pill">
                {home.category || "City Flats"}
              </span>
            </div>
          </div>
        </div>

        {/* Key Features & Benefits Checklist */}
        <div className="home-added-benefits">
          <div className="home-added-benefit-item">
            <div className="home-added-benefit-icon" style={{ background: "#ECFDF5", color: "#059669" }}>
              <i className="fa-solid fa-shield-halved"></i>
            </div>
            <span>
              Protected by <strong>StayCover for Hosts</strong> automatically ($3M liability coverage)
            </span>
          </div>

          <div className="home-added-benefit-item">
            <div className="home-added-benefit-icon" style={{ background: "#EFF6FF", color: "#2563EB" }}>
              <i className="fa-solid fa-calendar-check"></i>
            </div>
            <span>Instant reservation enabled with standard 48h cancellation protection</span>
          </div>

          <div className="home-added-benefit-item">
            <div className="home-added-benefit-icon" style={{ background: "#FEF3C7", color: "#D97706" }}>
              <i className="fa-solid fa-bell"></i>
            </div>
            <span>You will receive instant alerts for incoming guest reservations</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="home-added-actions">
          {home._id ? (
            <Link to={`/home/${home._id}`} className="home-added-btn-primary">
              <i className="fa-solid fa-eye"></i> View Your Live Listing
            </Link>
          ) : (
            <Link to="/home-list" className="home-added-btn-primary">
              <i className="fa-solid fa-compass"></i> View All Listings
            </Link>
          )}

          <Link to="/host/host-home-list" className="home-added-btn-secondary">
            <i className="fa-solid fa-chart-line"></i> Go to Host Dashboard
          </Link>

          <Link to="/host/addHome" className="home-added-link-another">
            + Post another flat or house
          </Link>
        </div>
      </div>
    </main>
  );
}
