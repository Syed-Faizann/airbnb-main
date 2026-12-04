import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

export default function NotFoundPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/home-list?search=${encodeURIComponent(searchTerm.trim())}`);
    } else {
      navigate("/home-list");
    }
  };

  return (
    <div className="not-found-page-wrapper">
      <div className="not-found-container fade-in">
        {/* Hero Section */}
        <div className="not-found-hero">
          {/* Giant 404 with Animated Map Pin */}
          <div className="not-found-giant-number">
            <span>4</span>
            <span className="not-found-number-icon">
              <i className="fa-solid fa-location-dot"></i>
            </span>
            <span>4</span>
          </div>

          <span className="not-found-code-pill">
            <i className="fa-solid fa-triangle-exclamation"></i> Page Not Found
          </span>

          <h1 className="not-found-title">
            We can't seem to find the page you're looking for.
          </h1>

          <p className="not-found-subtitle">
            The link you followed may be broken, or the stay may have been removed.
            Here are some helpful links to get your travel plans back on track:
          </p>

          {/* Quick Destination Search Bar */}
          <form onSubmit={handleSearch} className="not-found-search-bar">
            <i className="fa-solid fa-magnifying-glass text-gray-400 mr-2 text-sm"></i>
            <input
              type="text"
              placeholder="Search destinations (e.g. Kyoto, Manhattan, Santorini...)"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="not-found-search-input"
            />
            <button type="submit" className="not-found-search-btn" title="Search stays">
              <i className="fa-solid fa-arrow-right"></i>
            </button>
          </form>
        </div>

        {/* 4 Interactive StayNest Quick-Nav Cards */}
        <div className="not-found-cards-grid">
          <Link to="/home-list" className="not-found-card">
            <div className="not-found-card-icon stays">
              <i className="fa-solid fa-compass"></i>
            </div>
            <div className="not-found-card-title">
              <span>Explore Stays</span>
              <i className="fa-solid fa-chevron-right text-xs text-gray-400"></i>
            </div>
            <p className="not-found-card-desc">
              Browse top-rated designer flats, beachfront villas, and mansions worldwide.
            </p>
          </Link>

          <Link to="/bookings" className="not-found-card">
            <div className="not-found-card-icon trips">
              <i className="fa-solid fa-suitcase"></i>
            </div>
            <div className="not-found-card-title">
              <span>Trips & Bookings</span>
              <i className="fa-solid fa-chevron-right text-xs text-gray-400"></i>
            </div>
            <p className="not-found-card-desc">
              Manage your confirmed trips, itineraries, or reservation cancellation policies.
            </p>
          </Link>

          <Link to="/favourite-list" className="not-found-card">
            <div className="not-found-card-icon wishlist">
              <i className="fa-solid fa-heart"></i>
            </div>
            <div className="not-found-card-title">
              <span>Saved Wishlists</span>
              <i className="fa-solid fa-chevron-right text-xs text-gray-400"></i>
            </div>
            <p className="not-found-card-desc">
              Pick up right where you left off with your saved favorite getaway stays.
            </p>
          </Link>

          <Link to="/host/addHome" className="not-found-card">
            <div className="not-found-card-icon host">
              <i className="fa-solid fa-house-chimney"></i>
            </div>
            <div className="not-found-card-title">
              <span>List Your Home</span>
              <i className="fa-solid fa-chevron-right text-xs text-gray-400"></i>
            </div>
            <p className="not-found-card-desc">
              Join millions of hosts earning extra income by listing their space.
            </p>
          </Link>
        </div>

        {/* Primary Back Home Action */}
        <Link to="/" className="not-found-home-btn">
          <i className="fa-solid fa-house"></i>
          <span>Return to StayNest Home</span>
        </Link>
      </div>
    </div>
  );
}
