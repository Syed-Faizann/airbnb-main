import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate, useSearchParams } from "react-router-dom";
import homeService from "../services/homeService";
import favouriteService from "../services/favouriteService";
import RatingModal from "../components/RatingModal";
import { useAuth } from "../context/AuthContext";

function getAmenityIcon(name) {
  const lower = (name || "").toLowerCase();
  if (lower.includes("wi-fi") || lower.includes("wifi") || lower.includes("internet")) return "fa-solid fa-wifi";
  if (lower.includes("kitchen") || lower.includes("chef")) return "fa-solid fa-kitchen-set";
  if (lower.includes("workspace") || lower.includes("desk") || lower.includes("laptop")) return "fa-solid fa-laptop";
  if (lower.includes("pool")) return "fa-solid fa-water-ladder";
  if (lower.includes("tub") || lower.includes("jacuzzi")) return "fa-solid fa-hot-tub-person";
  if (lower.includes("conditioning") || lower.includes("ac") || lower.includes("cooling")) return "fa-solid fa-snowflake";
  if (lower.includes("mountain")) return "fa-solid fa-mountain";
  if (lower.includes("parking") || lower.includes("garage")) return "fa-solid fa-square-parking";
  if (lower.includes("tv") || lower.includes("streaming")) return "fa-solid fa-tv";
  if (lower.includes("washer") || lower.includes("dryer") || lower.includes("laundry")) return "fa-solid fa-shirt";
  if (lower.includes("smoke") || lower.includes("detector") || lower.includes("security")) return "fa-solid fa-shield-halved";
  if (lower.includes("coffee") || lower.includes("espresso")) return "fa-solid fa-mug-saucer";
  if (lower.includes("balcony") || lower.includes("patio")) return "fa-solid fa-cloud-sun";
  if (lower.includes("keypad") || lower.includes("lock") || lower.includes("check-in")) return "fa-solid fa-key";
  if (lower.includes("beach") || lower.includes("ocean")) return "fa-solid fa-umbrella-beach";
  return "fa-solid fa-circle-check";
}

const photoLabels = [
  "1. Cover Photo · Exterior",
  "2. Living / Space · Interior",
  "3. Room / Feature · Architecture & Amenities"
];

export default function HomeDetailsPage() {
  const { homeId } = useParams();
  const [searchParams] = useSearchParams();
  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const [home, setHome] = useState(null);
  const [existingBookings, setExistingBookings] = useState([]);
  const [isFav, setIsFav] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(searchParams.get("error") || "");

  // Gallery view mode: 'showcase' or 'grid'
  const [galleryMode, setGalleryMode] = useState("showcase");
  const [activeHeroIndex, setActiveHeroIndex] = useState(0);

  // Lightbox modal state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Rating modal state
  const [ratingModalOpen, setRatingModalOpen] = useState(false);

  const fetchDetails = async () => {
    setLoading(true);
    try {
      const data = await homeService.getHomeDetails(homeId);
      setHome(data.home);
      setExistingBookings(data.existingBookings || []);
      setIsFav(data.isFav || false);
      setIsOwner(data.isOwner || false);
    } catch (err) {
      console.error("Error fetching home details:", err);
      navigate("/home-list");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
    window.scrollTo(0, 0);
  }, [homeId]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    function handleKeyDown(e) {
      if (!lightboxOpen) return;
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowRight") cycleLightboxPhoto(1);
      if (e.key === "ArrowLeft") cycleLightboxPhoto(-1);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxOpen, lightboxIndex, home]);

  const handleToggleFav = async () => {
    if (!isLoggedIn) {
      navigate("/login");
      return;
    }
    if (user && user.userType === "host") return;

    try {
      if (isFav) {
        setIsFav(false);
        await favouriteService.removeFromFavourites(homeId);
      } else {
        setIsFav(true);
        await favouriteService.addToFavourites(homeId);
      }
    } catch (err) {
      console.error("Error toggling wishlist:", err);
      setIsFav(!isFav);
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    alert("Listing link copied to clipboard!");
  };

  const cycleHeroPhoto = (delta, total) => {
    setActiveHeroIndex((prev) => (prev + delta + total) % total);
  };

  const openLightbox = (idx) => {
    setLightboxIndex(idx);
    setLightboxOpen(true);
  };

  const cycleLightboxPhoto = (delta) => {
    if (!displayPhotos || displayPhotos.length === 0) return;
    setLightboxIndex((prev) => (prev + delta + displayPhotos.length) % displayPhotos.length);
  };

  const handleRatingSuccess = (data) => {
    if (data && data.home) {
      setHome(data.home);
    } else if (data && data.newRating) {
      setHome((prev) => ({
        ...prev,
        rating: Number(data.newRating),
        ratingsCount: data.ratingsCount,
        reviews: data.review ? [data.review, ...(prev.reviews || [])] : (prev.reviews || [])
      }));
    } else if (data && data.houseName) {
      setHome(data);
    }
    setRatingModalOpen(false);
  };

  if (loading || !home) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <i className="fa-solid fa-circle-notch fa-spin text-5xl text-rose-500"></i>
      </div>
    );
  }

  // Filter down to genuine uploaded photos
  let displayPhotos = [];
  if (Array.isArray(home.photos) && home.photos.length > 0) {
    displayPhotos = home.photos.filter((p) => p && typeof p === "string" && p.trim().length > 0);
  }
  if (displayPhotos.length === 0 && home.photoUrl && home.photoUrl.trim()) {
    displayPhotos.push(home.photoUrl.trim());
  }
  if (displayPhotos.length === 0) {
    displayPhotos.push("https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80");
  }

  const detailRevCount = (home.reviews && home.reviews.length) || (home.ratingsCount && home.ratingsCount > 0 ? home.ratingsCount : 0);
  const detailDisplayScore = detailRevCount > 0 ? (home.rating ? Number(home.rating).toFixed(2) : "0.00") : "0.00";

  const currentListingAmenities =
    home.amenities && home.amenities.length > 0
      ? home.amenities
      : [
          "Fast Wi-Fi (300 Mbps)",
          "Chef's Kitchen",
          "Dedicated Workspace",
          "Central Air Conditioning",
          "55\" 4K Smart TV with Streaming",
          "In-unit Washer & Dryer",
          "Free On-premises Parking",
          "Security & Smoke Detectors"
        ];

  // Price calculations
  const priceVal = Number(home.price) || 150;
  const nightsStay = 3;
  const baseCost = priceVal * nightsStay;
  const cleaningFee = 50;
  const serviceFee = 35;
  const totalCost = baseCost + cleaningFee + serviceFee;

  return (
    <>
      <main className="property-details-container">
        {/* Breadcrumb & Top Controls Bar */}
        <div className="property-breadcrumbs-bar">
          <div className="property-breadcrumbs-trail">
            <Link to="/home-list" className="crumb-link">
              <i className="fa-solid fa-arrow-left"></i> All Stays
            </Link>
            <span className="crumb-sep">/</span>
            <span className="crumb-loc">{home.location}</span>
            <span className="crumb-sep">/</span>
            <span className="crumb-title">{home.houseName}</span>
          </div>

          <div className="property-top-actions">
            {/* View Mode Switcher */}
            {displayPhotos.length >= 2 && (
              <div className="gallery-view-switcher">
                <button
                  type="button"
                  className={`view-switch-btn ${galleryMode === "showcase" ? "active" : ""}`}
                  onClick={() => setGalleryMode("showcase")}
                >
                  <i className="fa-solid fa-panorama"></i> Showcase
                </button>
                <button
                  type="button"
                  className={`view-switch-btn ${galleryMode === "grid" ? "active" : ""}`}
                  onClick={() => setGalleryMode("grid")}
                >
                  <i className="fa-solid fa-table-cells-large"></i> Split Grid
                </button>
              </div>
            )}

            <div className="property-top-actions-buttons">
              {/* Share button */}
              <button type="button" onClick={handleShare} className="btn-top-action">
                <i className="fa-solid fa-arrow-up-from-bracket"></i> Share
              </button>

              {/* Wishlist toggle */}
              {(!user || user.userType === "guest") && (
                <button
                  type="button"
                  onClick={handleToggleFav}
                  className={`btn-top-action ${isFav ? "saved" : ""}`}
                >
                  <i className={isFav ? "fa-solid fa-heart" : "fa-regular fa-heart"} style={isFav ? { color: "#E11D48" } : undefined}></i>{" "}
                  {isFav ? "Saved" : "Save"}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Host Booking / Action Alert Notification */}
        {errorMsg && (
          <div style={{ background: "#FFF1F2", border: "1px solid #FECDD3", borderRadius: "14px", padding: "14px 18px", marginBottom: "18px", display: "flex", alignItems: "center", gap: "12px", color: "#9F1239", fontSize: "0.9rem" }}>
            <i className="fa-solid fa-triangle-exclamation" style={{ fontSize: "1.2rem", color: "#E11D48", flexShrink: 0 }}></i>
            <div>
              <strong>Notice:</strong> {errorMsg}
            </div>
          </div>
        )}

        {/* Title & Meta Header */}
        <header className="property-hero-header">
          <h1 className="property-page-title">{home.houseName}</h1>

          <div className="property-meta-row">
            <span className="meta-star-rating">
              <i className="fa-solid fa-star text-xs" style={{ color: "#F59E0B" }}></i>
              <span>{detailDisplayScore}</span>
            </span>
            <span className="meta-dot-sep">·</span>
            <a href="#reviews-section" className="meta-link" style={{ textDecoration: "none", color: "#111827" }}>
              {detailRevCount} {detailRevCount === 1 ? "review" : "reviews"}
            </a>
            <span className="meta-dot-sep">·</span>
            <span className="meta-badge-fav">
              <i className="fa-solid fa-award" style={{ color: "#F59E0B" }}></i>{" "}
              {detailRevCount > 0 && home.rating >= 4.8 ? "Guest favourite" : "Popular stay"}
            </span>
            <span className="meta-dot-sep">·</span>
            <span className="meta-location">
              <i className="fa-solid fa-location-dot" style={{ color: "#FF385C" }}></i>
              {home.location}
            </span>
            <span className="meta-dot-sep">·</span>
            {isOwner ? (
              <span className="btn-rate-pill-hero" style={{ background: "#FEF3C7", borderColor: "#FDE68A", color: "#B45309", cursor: "default" }} title="Your Hosted Property - Hosts cannot rate their own listing">
                <i className="fa-solid fa-crown text-amber-500"></i> Your Listing
              </span>
            ) : (
              <button
                type="button"
                className="btn-rate-pill-hero"
                onClick={() => setRatingModalOpen(true)}
                title="Rate this stay"
              >
                <i className="fa-solid fa-star text-amber-500"></i> Rate stay
              </button>
            )}
          </div>
        </header>

        {/* Banned by Super Admin Banner */}
        {home.isBanned && (
          <div className="home-detail-banned-alert">
            <i className="fa-solid fa-ban text-2xl"></i>
            <div>
              <h4 className="font-bold text-base m-0">This house banned by super admin</h4>
              <p className="text-sm m-0 opacity-90">
                This property has been suspended by system administration. Reservations, check-in, and guest booking actions are currently disabled.
              </p>
            </div>
          </div>
        )}

        {/* GALLERY PRESENTATION SECTION */}

        {/* MODE 1: FEATURED MASTER SHOWCASE */}
        {galleryMode === "showcase" && (
          <section className="gallery-showcase-container active-mode">
            {/* Master Stage Box */}
            <div className="master-stage-box" onClick={() => openLightbox(activeHeroIndex)}>
              <img
                src={displayPhotos[activeHeroIndex]}
                alt={home.houseName}
                className="master-stage-img"
              />

              {/* Arrow Buttons */}
              {displayPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    className="hero-arrow-btn left"
                    onClick={(e) => {
                      e.stopPropagation();
                      cycleHeroPhoto(-1, displayPhotos.length);
                    }}
                    title="Previous photo"
                  >
                    <i className="fa-solid fa-chevron-left"></i>
                  </button>
                  <button
                    type="button"
                    className="hero-arrow-btn right"
                    onClick={(e) => {
                      e.stopPropagation();
                      cycleHeroPhoto(1, displayPhotos.length);
                    }}
                    title="Next photo"
                  >
                    <i className="fa-solid fa-chevron-right"></i>
                  </button>
                </>
              )}

              {/* Floating Badge */}
              <div className="hero-badge-pill">
                <i className="fa-solid fa-camera mr-1"></i>{" "}
                <span>
                  {activeHeroIndex + 1} of {displayPhotos.length} · {photoLabels[activeHeroIndex] || `Photo ${activeHeroIndex + 1}`}
                </span>
              </div>

              {/* Fullscreen Button */}
              <button
                type="button"
                className="hero-fullscreen-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  openLightbox(activeHeroIndex);
                }}
              >
                <i className="fa-solid fa-expand"></i> View Uncropped Fullscreen
              </button>
            </div>

            {/* 3 Interactive Cards Below */}
            {displayPhotos.length > 1 && (
              <div className="gallery-cards-row">
                {displayPhotos.map((pic, idx) => (
                  <div
                    key={idx}
                    className={`gallery-card-item ${idx === activeHeroIndex ? "active" : ""}`}
                    onClick={() => setActiveHeroIndex(idx)}
                    title={`Click to view ${photoLabels[idx] || `Photo ${idx + 1}`}`}
                  >
                    <img
                      src={pic}
                      alt={photoLabels[idx] || `Photo ${idx + 1}`}
                      className={`gallery-card-img ${idx === 2 ? "focal-room" : ""}`}
                    />
                    <div className="gallery-card-active-dot">
                      <i className="fa-solid fa-check"></i>
                    </div>
                    <span className="gallery-card-label">
                      {photoLabels[idx] || `Photo ${idx + 1}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* MODE 2: 3-PHOTO SPLIT GRID */}
        {galleryMode === "grid" && (
          <section className="gallery-grid-container active-mode">
            <div className="gallery-three-grid-fixed">
              {/* Main Hero Left */}
              <div className="grid-main-slot" onClick={() => openLightbox(0)}>
                <span className="hero-badge-pill">Cover Photo</span>
                <img src={displayPhotos[0]} alt={home.houseName} />
              </div>

              {/* Side Stack Right */}
              <div className="grid-side-col">
                <div className="grid-side-slot slot-living" onClick={() => openLightbox(1)}>
                  <span className="hero-badge-pill">Living / Space</span>
                  <img src={displayPhotos[1] || displayPhotos[0]} alt="Living space" />
                </div>

                <div className="grid-side-slot slot-room" onClick={() => openLightbox(2)}>
                  <span className="hero-badge-pill">Room / Feature</span>
                  <img src={displayPhotos[2] || displayPhotos[0]} alt="Room feature" />
                  <button
                    type="button"
                    className="hero-fullscreen-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      openLightbox(0);
                    }}
                  >
                    <i className="fa-solid fa-grip-vertical"></i> Show all {displayPhotos.length} photos
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 2-Column Split: Info Left + Booking Card Right */}
        <div className="property-split-layout">
          {/* Left Column: Detailed Information */}
          <div className="property-info-section">
            {/* Host Banner Card */}
            <div className="host-banner-card">
              <div style={{ flex: "1 1 auto", minWidth: 0 }}>
                <h2 className="host-banner-title">
                  Entire {home.category || "rental flat"} hosted by {home.hostName || "Alex (Superhost)"}
                </h2>
                <p className="host-banner-stats">
                  {home.maxGuests || 4} guests · {home.bedrooms || 2} bedrooms · {home.beds || home.bedrooms || 2} beds · {home.bathrooms || 1} private bath
                </p>
              </div>
              <div className="host-avatar-large">
                <i className="fa-solid fa-user"></i>
              </div>
            </div>

            {/* Dedicated Property Capacity Highlights */}
            <div className="property-specs-grid">
              <div className="property-spec-item">
                <div className="property-spec-icon" style={{ background: "#EEF2FF", color: "#4F46E5" }}>
                  <i className="fa-solid fa-users"></i>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="property-spec-badge">Guest Capacity</div>
                  <div className="property-spec-value">{home.maxGuests || 4} Guests Max</div>
                  <div className="property-spec-sub" style={{ color: "#059669" }}>Allowed to stay</div>
                </div>
              </div>

              <div className="property-spec-item">
                <div className="property-spec-icon" style={{ background: "#EFF6FF", color: "#2563EB" }}>
                  <i className="fa-solid fa-bed"></i>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="property-spec-badge">Bedrooms</div>
                  <div className="property-spec-value">
                    {home.bedrooms || 2} {home.bedrooms === 1 ? "Bedroom" : "Bedrooms"}
                  </div>
                  <div className="property-spec-sub" style={{ color: "#6B7280" }}>
                    {home.beds || home.bedrooms || 2} beds total
                  </div>
                </div>
              </div>

              <div className="property-spec-item">
                <div className="property-spec-icon" style={{ background: "#ECFDF5", color: "#059669" }}>
                  <i className="fa-solid fa-bath"></i>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="property-spec-badge">Bathrooms</div>
                  <div className="property-spec-value">
                    {home.bathrooms || 1} {home.bathrooms === 1 ? "Bathroom" : "Bathrooms"}
                  </div>
                  <div className="property-spec-sub" style={{ color: "#6B7280" }}>Full private bath</div>
                </div>
              </div>
            </div>

            {/* Highlight Perks */}
            <div className="highlight-perks-list">
              <div className="perk-item">
                <div className="perk-icon-box">
                  <i className="fa-solid fa-award"></i>
                </div>
                <div>
                  <h4 className="perk-title">Guest favourite property</h4>
                  <p className="perk-desc">
                    One of the most loved homes on StayNest based on traveler ratings, reviews, and reliability.
                  </p>
                </div>
              </div>

              <div className="perk-item">
                <div className="perk-icon-box">
                  <i className="fa-solid fa-laptop"></i>
                </div>
                <div>
                  <h4 className="perk-title">Dedicated workspace</h4>
                  <p className="perk-desc">
                    Comfortable ergonomic desk with 350 Mbps fiber Wi-Fi, perfect for business trips or remote work.
                  </p>
                </div>
              </div>

              <div className="perk-item">
                <div className="perk-icon-box">
                  <i className="fa-solid fa-key"></i>
                </div>
                <div>
                  <h4 className="perk-title">Self check-in with smart lock</h4>
                  <p className="perk-desc">
                    Check yourself in seamlessly with the digital door lock code provided upon booking.
                  </p>
                </div>
              </div>

              <div className="perk-item">
                <div className="perk-icon-box">
                  <i className="fa-solid fa-calendar-check"></i>
                </div>
                <div>
                  <h4 className="perk-title">Free cancellation before arrival date</h4>
                  <p className="perk-desc">
                    Change of plans? Receive a 100% full refund when you cancel anytime before your arrival check-in date. Non-refundable once arrival date is reached.
                  </p>
                </div>
              </div>
            </div>

            {/* About This Space */}
            <div className="property-section-block">
              <h3 className="section-block-title">About this space</h3>
              <p className="section-block-body">
                {home.description ||
                  "Welcome to this sun-lit, newly designed modern flat nestled in the heart of the city. Featuring high ceilings, custom wooden craftsmanship, air conditioning, and top-of-the-line appliances, this space offers the perfect balance of luxury and home comfort for business travelers or holiday seekers alike."}
              </p>
            </div>

            {/* Where You'll Sleep */}
            <div className="property-section-block">
              <h3 className="section-block-title">Where you'll sleep</h3>
              <div className="sleeping-grid">
                <div className="sleeping-card">
                  <i className="fa-solid fa-bed"></i>
                  <h4 className="sleeping-card-title">Bedroom 1 (Master)</h4>
                  <p className="sleeping-card-desc">1 King plush mattress, ensuite balcony</p>
                </div>
                <div className="sleeping-card">
                  <i className="fa-solid fa-bed"></i>
                  <h4 className="sleeping-card-title">Bedroom 2 (Guest Suite)</h4>
                  <p className="sleeping-card-desc">1 Queen bed & ergonomic workspace</p>
                </div>
              </div>
            </div>

            {/* Amenities Grid */}
            <div className="property-section-block">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                <h3 className="section-block-title" style={{ marginBottom: 0 }}>What this place offers</h3>
                <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#6B7280", background: "#F3F4F6", padding: "4px 10px", borderRadius: "999px" }}>
                  {currentListingAmenities.length} amenities provided
                </span>
              </div>
              <p style={{ fontSize: "0.85rem", color: "#717171", marginBottom: "16px" }}>
                Amenities selected by the host for this stay:
              </p>
              <div className="amenities-grid-clean">
                {currentListingAmenities.map((item, idx) => (
                  <div key={idx} className="amenity-row">
                    <i className={getAmenityIcon(item)}></i>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Reviews Showcase */}
            <div className="property-section-block" id="reviews-section">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <i className="fa-solid fa-star" style={{ color: "#111827", fontSize: "1.1rem" }}></i>
                  <h3 className="section-block-title" style={{ margin: 0 }}>
                    <span>{detailDisplayScore}</span> · <span>{detailRevCount} {detailRevCount === 1 ? "review" : "reviews"}</span>
                  </h3>
                </div>
                {isOwner ? (
                  <span className="btn-top-action" style={{ background: "#FEF3C7", borderColor: "#FDE68A", color: "#B45309", cursor: "default", display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "0.85rem", padding: "6px 14px", borderRadius: "9999px", fontWeight: 600 }}>
                    <i className="fa-solid fa-shield-halved text-amber-600"></i> Host View · You cannot rate your own listing
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn-top-action"
                    onClick={() => setRatingModalOpen(true)}
                    style={{ background: "#FFF1F2", borderColor: "#FECDD3", color: "#E11D48", cursor: "pointer" }}
                  >
                    <i className="fa-solid fa-star text-amber-500"></i> Rate this stay & Review
                  </button>
                )}
              </div>

              <div className="review-bars-grid">
                <div className="review-bar-item">
                  <span>Cleanliness</span>
                  <strong>{detailRevCount > 0 ? (home.rating ? Number(home.rating).toFixed(1) : "5.0") : "—"} ★</strong>
                </div>
                <div className="review-bar-item">
                  <span>Accuracy</span>
                  <strong>{detailRevCount > 0 ? "5.0" : "—"} ★</strong>
                </div>
                <div className="review-bar-item">
                  <span>Communication</span>
                  <strong>{detailRevCount > 0 ? (home.rating ? Number(home.rating).toFixed(1) : "5.0") : "—"} ★</strong>
                </div>
                <div className="review-bar-item">
                  <span>Location</span>
                  <strong>{detailRevCount > 0 ? "5.0" : "—"} ★</strong>
                </div>
              </div>

              <div className="review-cards-list">
                {home.reviews && home.reviews.length > 0 ? (
                  home.reviews.map((r, i) => (
                    <div key={i} className="guest-review-box">
                      <div className="guest-review-header">
                        <div className="guest-avatar-mini" style={{ background: "#FFF1F2", color: "#E11D48" }}>
                          {(r.author || "G").slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h5 className="guest-name">{r.author || "Verified Guest"}</h5>
                          <p className="guest-date">
                            Rated {Number(r.rating || 5).toFixed(1)} ★ ·{" "}
                            {new Date(r.createdAt || Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </p>
                        </div>
                      </div>
                      <p className="guest-comment">"{r.comment || "Wonderful stay! Highly recommended."}"</p>
                    </div>
                  ))
                ) : (
                  <div style={{ padding: "32px 20px", textAlign: "center", background: "#F9FAFB", border: "1px dashed #E5E7EB", borderRadius: "16px", width: "100%" }}>
                    <i className="fa-regular fa-comment-dots" style={{ fontSize: "2rem", color: "#9CA3AF", marginBottom: "8px", display: "block" }}></i>
                    <h4 style={{ fontSize: "1rem", fontWeight: 700, color: "#111827", margin: "0 0 4px" }}>No reviews yet (0.00 Rating)</h4>
                    <p style={{ fontSize: "0.85rem", color: "#6B7280", margin: "0 0 16px" }}>
                      This listing has 0 reviews right now. Ratings start at 0.00 until guests leave genuine feedback.
                    </p>
                    {isOwner ? (
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "0.85rem", color: "#92400E", background: "#FEF3C7", padding: "8px 16px", borderRadius: "9999px", fontWeight: 600 }}>
                        <i className="fa-solid fa-user-lock"></i> Hosts cannot review or rate their own properties
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn-top-action"
                        onClick={() => setRatingModalOpen(true)}
                        style={{ background: "#FFF1F2", borderColor: "#FECDD3", color: "#E11D48", cursor: "pointer", display: "inline-flex" }}
                      >
                        <i className="fa-solid fa-star text-amber-500"></i> Write the First Review
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Property Availability & Calendar Dates Section */}
            <div className="property-section-block">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
                <div>
                  <h3 className="section-block-title" style={{ margin: "0 0 4px" }}>Availability & Reserved Dates</h3>
                  <p style={{ fontSize: "0.85rem", color: "#6B7280", margin: 0 }}>
                    Bookings are confirmed in real-time. Grayed/flagged dates are unavailable.
                  </p>
                </div>
                {home.isBanned ? (
                  <span className="btn-top-action" style={{ background: "#FEE2E2", borderColor: "#FECACA", color: "#DC2626", cursor: "not-allowed" }}>
                    <i className="fa-solid fa-ban"></i> Banned by Super Admin
                  </span>
                ) : isOwner || (isLoggedIn && user && user.userType === "host") ? (
                  <span className="btn-top-action" style={{ background: "#F3F4F6", borderColor: "#E5E7EB", color: "#6B7280", cursor: "default" }}>
                    <i className="fa-solid fa-house-user text-amber-500"></i> Hosted Property
                  </span>
                ) : (
                  <Link
                    to={!isLoggedIn ? `/login?redirect=${encodeURIComponent(`/reserve/${home._id}`)}` : `/reserve/${home._id}`}
                    className="btn-top-action"
                    style={{ background: "#FFF1F2", borderColor: "#FECDD3", color: "#E11D48" }}
                  >
                    <i className="fa-regular fa-calendar-check"></i> Check Availability & Reserve
                  </Link>
                )}
              </div>

              {existingBookings && existingBookings.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "18px" }}>
                  {existingBookings.map((b, i) => {
                    const sDate = new Date(b.checkIn).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                    const eDate = new Date(b.checkOut).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                    const nNights = b.nights || Math.max(1, Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / (1000 * 60 * 60 * 24)));
                    return (
                      <div key={i} className="avail-reserved-row">
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", minWidth: 0 }}>
                          <span style={{ fontSize: "0.72rem", fontWeight: 700, background: "#FFE4E6", color: "#BE123C", padding: "3px 8px", borderRadius: "6px", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                            Reserved
                          </span>
                          <strong style={{ color: "#111827", wordBreak: "break-word" }}>
                            {sDate} &mdash; {eDate}
                          </strong>
                        </div>
                        <span style={{ fontSize: "0.8rem", color: "#6B7280", fontWeight: 600, whiteSpace: "nowrap" }}>
                          {nNights} {nNights === 1 ? "night" : "nights"}
                        </span>
                      </div>
                    );
                  })}
                  <p style={{ fontSize: "0.8rem", color: "#6B7280", margin: 0 }}>
                    <i className="fa-solid fa-circle-info text-rose-500 mr-1"></i> Other guests have secured the above dates. All remaining calendar dates are open!
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: "12px", background: "#ECFDF5", border: "1px solid #A7F3D0", padding: "14px 18px", borderRadius: "12px", color: "#065F46", fontSize: "0.88rem" }}>
                  <i className="fa-solid fa-circle-check text-emerald-600 text-lg"></i>
                  <div>
                    <strong>Full Calendar Currently Open</strong>
                    <div style={{ fontSize: "0.8rem", color: "#047857", fontWeight: "normal" }}>
                      No blackout or reserved periods. Select your favorite dates to book.
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Sticky Reserve Card */}
          <aside className="property-reserve-aside">
            <div className="sticky-booking-card">
              {/* Price Header */}
              <div className="booking-card-header">
                <div>
                  <span className="booking-price-large">${home.price}</span>
                  <span className="booking-price-period"> / night</span>
                </div>
                <div
                  className="booking-rating-pill"
                  style={{ cursor: isOwner ? "default" : "pointer" }}
                  onClick={() => !isOwner && setRatingModalOpen(true)}
                  title={isOwner ? "Your Hosted Property" : "Click to rate this stay"}
                >
                  <i className="fa-solid fa-star text-xs" style={{ color: "#F59E0B" }}></i>
                  <span>{detailDisplayScore}</span>
                  <span style={{ color: "#6B7280", fontWeight: "normal" }}>({detailRevCount})</span>
                </div>
              </div>

              {/* Demand Notice */}
              {existingBookings && existingBookings.length > 0 ? (
                <div className="rare-find-box">
                  <i className="fa-solid fa-gem"></i>
                  <div>
                    <strong>Rare find:</strong> {home.hostName || "Host"}'s place has booked dates. Reserve your stay soon!
                  </div>
                </div>
              ) : (
                <div className="available-highlight-box">
                  <i className="fa-regular fa-calendar-check"></i>
                  <div>
                    <strong>Available now:</strong> All calendar dates are currently open &mdash; choose your dates!
                  </div>
                </div>
              )}

              {/* Booking Specifications Box */}
              <div className="booking-dates-box">
                <div className="booking-dates-split">
                  <div className="booking-field-cell">
                    <span className="booking-field-label">CHECK-IN</span>
                    <input
                      type="text"
                      className="booking-field-input"
                      value="Flexible (3 PM)"
                      readOnly
                    />
                  </div>
                  <div className="booking-field-cell">
                    <span className="booking-field-label">CHECKOUT</span>
                    <input
                      type="text"
                      className="booking-field-input"
                      value="11:00 AM"
                      readOnly
                    />
                  </div>
                </div>
                <div className="booking-guests-cell">
                  <span className="booking-field-label">GUESTS</span>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span className="booking-guests-select">
                      Up to {home.maxGuests || 4} guests
                    </span>
                    <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#059669", background: "#ECFDF5", padding: "2px 8px", borderRadius: "999px" }}>
                      Max allowed
                    </span>
                  </div>
                </div>
              </div>

              {/* Booked Duration Information */}
              <div className="booked-duration-box">
                <div className="booked-duration-header">
                  <i className="fa-solid fa-calendar-xmark text-rose-500"></i>
                  <span>Booked Periods &amp; Duration:</span>
                </div>
                {existingBookings && existingBookings.length > 0 ? (
                  <div className="booked-duration-list">
                    {existingBookings.map((b, idx) => {
                      const sDate = new Date(b.checkIn).toLocaleDateString("en-US", { month: "short", day: "numeric" });
                      const eDate = new Date(b.checkOut).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                      const nNights = b.nights || Math.max(1, Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / (1000 * 60 * 60 * 24)));
                      return (
                        <div key={idx} className="booked-duration-item">
                          <span className="booked-tag-pill">
                            <i className="fa-solid fa-lock text-[10px]"></i> Booked for {nNights} {nNights === 1 ? 'night' : 'nights'}
                          </span>
                          <span className="booked-dates-text">{sDate} &ndash; {eDate}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="booked-duration-item">
                    <span className="booked-tag-pill open">
                      <i className="fa-solid fa-check text-[10px]"></i> Available Now
                    </span>
                    <span className="booked-dates-text">0 days booked &middot; All dates open</span>
                  </div>
                )}
              </div>

              {/* Reserve Action Button */}
              {home.isBanned ? (
                <button
                  type="button"
                  className="btn-reserve-stay"
                  disabled
                  style={{
                    background: "#E11D48",
                    color: "#FFFFFF",
                    border: "1.5px solid #BE123C",
                    cursor: "not-allowed",
                    boxShadow: "none",
                    margin: "18px 0 10px",
                    fontSize: "0.86rem",
                    padding: "12px 14px"
                  }}
                >
                  <i className="fa-solid fa-ban"></i>
                  <span>This house banned by super admin</span>
                </button>
              ) : isOwner ? (
                <button
                  type="button"
                  className="btn-reserve-stay"
                  disabled
                  style={{
                    background: "#111827",
                    color: "#FFFFFF",
                    border: "1.5px solid #1F2937",
                    cursor: "not-allowed",
                    boxShadow: "none",
                    margin: "18px 0 10px",
                    fontSize: "0.86rem",
                    padding: "12px 14px"
                  }}
                >
                  <i className="fa-solid fa-lock" style={{ color: "#F59E0B" }}></i>
                  <span>Host View &middot; Cannot Book Own Home</span>
                </button>
              ) : isLoggedIn && user && user.userType === "host" ? (
                <button
                  type="button"
                  className="btn-reserve-stay"
                  disabled
                  style={{
                    background: "#111827",
                    color: "#FFFFFF",
                    border: "1.5px solid #1F2937",
                    cursor: "not-allowed",
                    boxShadow: "none",
                    margin: "18px 0 10px",
                    fontSize: "0.86rem",
                    padding: "12px 14px"
                  }}
                >
                  <i className="fa-solid fa-lock" style={{ color: "#F59E0B" }}></i>
                  <span>Host View &middot; Cannot Book Stays</span>
                </button>
              ) : (
                <Link
                  to={!isLoggedIn ? `/login?redirect=${encodeURIComponent(`/reserve/${home._id}`)}` : `/reserve/${home._id}`}
                  className="btn-reserve-stay"
                  style={{ textDecoration: "none", margin: "18px 0 10px" }}
                >
                  <i className="fa-solid fa-calendar-check"></i>
                  <span>Reserve</span>
                </Link>
              )}

              <p className="booking-no-charge-note" style={{ margin: "0 0 16px" }}>
                You won't be charged yet &middot; Choose dates on reserve page
              </p>

              {/* Price Breakdown Calculation */}
              <div className="pricing-calc-table">
                <div className="pricing-calc-row">
                  <span>${home.price} x {nightsStay} nights</span>
                  <span>${baseCost}</span>
                </div>
                <div className="pricing-calc-row">
                  <span>Cleaning fee</span>
                  <span>${cleaningFee}</span>
                </div>
                <div className="pricing-calc-row">
                  <span>StayNest service fee</span>
                  <span>${serviceFee}</span>
                </div>
                <div className="pricing-calc-row total">
                  <span>Total before taxes</span>
                  <span style={{ color: "#E11D48" }}>${totalCost}</span>
                </div>
              </div>

              {/* StayCover / Legal Notice */}
              <div className="booking-aircover-note">
                <i className="fa-solid fa-shield-halved"></i>
                <span>Every booking includes free protection from Host cancellations, listing inaccuracies, and check-in issues.</span>
              </div>

              {/* Trust Badges */}
              <div className="booking-trust-perks">
                <div className="booking-trust-item">
                  <i className="fa-solid fa-calendar-day text-rose-500"></i>
                  <div>
                    <strong>Live Availability:</strong> Real-time booking engine &amp; calendar.
                  </div>
                </div>
                <div className="booking-trust-item">
                  <i className="fa-solid fa-shield-halved text-emerald-600"></i>
                  <div>
                    <strong>StayCover Protection:</strong> Comprehensive guarantee for every booking.
                  </div>
                </div>
                <div className="booking-trust-item">
                  <i className="fa-solid fa-arrow-rotate-left text-amber-500"></i>
                  <div>
                    <strong>Free Cancellation:</strong> 100% refund before arrival date. Non-refundable on or after arrival.
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Fullscreen Photo Lightbox Modal */}
      {lightboxOpen && (
        <div id="photoLightboxModal" className="photo-lightbox-modal active" onClick={() => setLightboxOpen(false)}>
          <div className="lightbox-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-top-bar">
              <div className="lightbox-title-wrap">
                <i className="fa-solid fa-camera mr-2" style={{ color: "#FF385C" }}></i>
                <strong>{home.houseName}</strong> &middot; Photo Gallery
              </div>
              <button type="button" className="lightbox-close-btn" onClick={() => setLightboxOpen(false)} aria-label="Close photo viewer">
                <i className="fa-solid fa-xmark"></i> Close
              </button>
            </div>

            <div className="lightbox-main-stage">
              <div className="lightbox-stage-wrap">
                <img
                  src={displayPhotos[lightboxIndex]}
                  alt="Full size gallery photo"
                  className="lightbox-active-img"
                />

                {displayPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="lightbox-nav-btn left"
                      onClick={() => cycleLightboxPhoto(-1)}
                      aria-label="Previous image"
                    >
                      <i className="fa-solid fa-chevron-left"></i>
                    </button>
                    <button
                      type="button"
                      className="lightbox-nav-btn right"
                      onClick={() => cycleLightboxPhoto(1)}
                      aria-label="Next image"
                    >
                      <i className="fa-solid fa-chevron-right"></i>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Filmstrip thumbnails */}
            {displayPhotos.length > 1 && (
              <div className="lightbox-filmstrip-row">
                {displayPhotos.map((pic, idx) => (
                  <img
                    key={idx}
                    src={pic}
                    alt={`Thumbnail ${idx + 1}`}
                    className={`lightbox-thumb ${idx === lightboxIndex ? "active" : ""}`}
                    onClick={() => setLightboxIndex(idx)}
                  />
                ))}
              </div>
            )}

            <div className="lightbox-caption">
              Photo {lightboxIndex + 1} of {displayPhotos.length} &mdash; {photoLabels[lightboxIndex] || "Listing photo"}
            </div>
          </div>
        </div>
      )}

      {/* Rating & Review Modal */}
      <RatingModal
        isOpen={ratingModalOpen}
        home={home}
        onClose={() => setRatingModalOpen(false)}
        onSuccess={handleRatingSuccess}
      />
    </>
  );
}
