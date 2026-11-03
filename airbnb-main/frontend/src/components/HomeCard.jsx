import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function HomeCard({ home, isFav, onToggleFav, onRate }) {
  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const cPhoto = home.photoUrl || (home.photos && home.photos[0]) || "";

  const hostIdStr = home.host?._id ? home.host._id.toString() : (home.host ? home.host.toString() : null);
  const isHomeOwner = Boolean(user && hostIdStr && hostIdStr === user._id.toString());

  const cardRevCount =
    (home.reviews && home.reviews.length) ||
    (home.ratingsCount && home.ratingsCount > 0 ? home.ratingsCount : 0);
  const displayScore =
    cardRevCount > 0 ? (home.rating ? Number(home.rating).toFixed(2) : "0.00") : "0.00";

  const handleHeartClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoggedIn) {
      navigate("/login");
      return;
    }
    if (user && user.userType === "host") {
      return;
    }
    if (onToggleFav) {
      onToggleFav(home._id);
    }
  };

  const handleRatingClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isHomeOwner) {
      alert("You are the host of this home. Hosts cannot rate their own property listings.");
      return;
    }
    if (onRate) {
      onRate(home);
    }
  };

  return (
    <div className={`airbnb-card ${home.isBanned ? "is-banned-card" : ""}`}>
      {/* Photo Media Box */}
      <div className={`card-media-wrapper ${home.isBanned ? "banned-media" : ""}`}>
        <Link to={`/home/${home._id}`}>
          {cPhoto ? (
            <img
              src={cPhoto}
              alt={home.houseName}
              className="card-media-img"
              loading="lazy"
            />
          ) : (
            <div className="card-media-empty">
              <div className="preview-empty-icon-wrap">
                <i className="fa-solid fa-house"></i>
              </div>
              <span className="preview-empty-title">{home.houseName}</span>
            </div>
          )}
        </Link>

        {/* Banned Alert Badge */}
        {home.isBanned ? (
          <div className="card-badge-banned-alert">
            <i className="fa-solid fa-ban"></i> This house banned by super admin
          </div>
        ) : (
          /* Guest Favorite Pill Badge */
          <div className="card-badge-guest-fav">
            <i className="fa-solid fa-award text-amber-500"></i> Guest favourite
          </div>
        )}

        {/* Category Tag */}
        <div className="card-badge-category">
          {home.category || "Rental Flat"}
        </div>

        {/* Wishlist Heart Button */}
        {(!user || user.userType === "guest") && (
          <button
            type="button"
            className={`btn-card-favourite ${isFav ? "is-fav" : ""}`}
            title={isFav ? "Remove from wishlist" : "Save to wishlist"}
            aria-label={isFav ? "Remove from wishlist" : "Save to wishlist"}
            onClick={handleHeartClick}
          >
            <i
              className={isFav ? "fa-solid fa-heart" : "fa-regular fa-heart"}
              style={{ color: isFav ? "#FF385C" : "#222222" }}
            ></i>
          </button>
        )}
      </div>

      {/* Card Details */}
      <div className="card-details-wrapper">
        {/* Location & Rating */}
        <div className="card-header-row">
          <h3 className="card-location-title" title={home.location}>
            {home.location}
          </h3>
          <div
            className="card-rating-badge card-rating-interactive"
            onClick={handleRatingClick}
            title={isHomeOwner ? "Your Hosted Property" : "Click to rate this stay"}
          >
            <i className="fa-solid fa-star text-amber-500"></i>
            <span>{displayScore}</span>
            {!isHomeOwner && <span className="rate-badge-hint">Rate</span>}
          </div>
        </div>

        {/* Property Name / Title */}
        <p className="card-property-desc">{home.houseName}</p>

        {/* Capacity snippet */}
        <p className="text-xs text-gray-500">
          {home.bedrooms || 2} beds · Hosted by {home.hostName || "Superhost"}
        </p>

        {/* Price & Cancellation */}
        <div className="card-price-row">
          <div>
            <span className="card-price-text">${home.price}</span>
            <span className="card-price-period"> night</span>
          </div>
          <span className="text-[11px] text-gray-500">Free cancellation</span>
        </div>

        {/* Buttons */}
        <div className="card-action-btns">
          {home.isBanned ? (
            <span
              className="btn-card-banned-locked"
              title="This property has been banned by Super Admin and cannot be reserved."
            >
              <i className="fa-solid fa-ban"></i>
              <span>Banned by Super Admin</span>
            </span>
          ) : isHomeOwner ? (
            <span
              className="btn-card-owner-locked"
              title="You are the host of this home. Hosts cannot reserve their own property."
            >
              <i className="fa-solid fa-lock"></i>
              <span>Your Home</span>
            </span>
          ) : user && user.userType === "host" ? (
            <span
              className="btn-card-owner-locked"
              title="Host accounts cannot reserve properties. Manage listings in your Host Dashboard."
            >
              <i className="fa-solid fa-lock"></i>
              <span>Host View</span>
            </span>
          ) : !isLoggedIn ? (
            <Link
              to={`/login?redirect=${encodeURIComponent(`/reserve/${home._id}`)}`}
              className="btn-card-reserve"
            >
              Reserve
            </Link>
          ) : (
            <Link to={`/reserve/${home._id}`} className="btn-card-reserve">
              Reserve
            </Link>
          )}
          <Link to={`/home/${home._id}`} className="btn-card-details">
            View Details
          </Link>
        </div>
      </div>
    </div>
  );
}
