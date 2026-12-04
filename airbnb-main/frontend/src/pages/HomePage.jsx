import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import CategoryBar from "../components/CategoryBar";
import HomeCard from "../components/HomeCard";
import RatingModal from "../components/RatingModal";
import homeService from "../services/homeService";
import favouriteService from "../services/favouriteService";
import { useAuth } from "../context/AuthContext";

const CATEGORY_LABELS = {
  All: "Any property type",
  "City Flats": "City Flat / Studio",
  Beachfront: "Beachfront Villa",
  "Amazing Pools": "Amazing Pools",
  Cabins: "Mountain Cabin",
  Mansions: "Mansions",
  Luxe: "Luxe Homes",
  "Mountain Views": "Mountain Views",
  Countryside: "Countryside"
};

const PRICE_PRESETS = [
  { val: "", label: "No limit (Any price)", icon: "fa-solid fa-infinity" },
  { val: "50", label: "Under $50 / night", icon: "fa-solid fa-tag" },
  { val: "100", label: "Under $100 / night", icon: "fa-solid fa-tag" },
  { val: "200", label: "Under $200 / night", icon: "fa-solid fa-tags" },
  { val: "350", label: "Under $350 / night", icon: "fa-solid fa-gem" },
  { val: "500", label: "Under $500 / night", icon: "fa-solid fa-crown" }
];

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isLoggedIn } = useAuth();

  const [homes, setHomes] = useState([]);
  const [favIds, setFavIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);

  // Search state derived from URL
  const activeCategory = searchParams.get("category") || "All";
  const searchQuery = searchParams.get("search") || "";
  const maxPrice = searchParams.get("maxPrice") || "";

  // Local input state for the interactive widget
  const [destinationInput, setDestinationInput] = useState(searchQuery);
  const [priceInput, setPriceInput] = useState(maxPrice);
  const [selectedCat, setSelectedCat] = useState(activeCategory);

  // Dropdown UI toggles
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [priceDropdownOpen, setPriceDropdownOpen] = useState(false);

  const catRef = useRef(null);
  const priceRef = useRef(null);

  // Rating modal state
  const [ratingTargetHome, setRatingTargetHome] = useState(null);

  // Close search dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (catRef.current && !catRef.current.contains(e.target)) {
        setCatDropdownOpen(false);
      }
      if (priceRef.current && !priceRef.current.contains(e.target)) {
        setPriceDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch homes from backend with optional explicit filter overrides
  const fetchHomes = useCallback(async (filters = null) => {
    setLoading(true);
    setFetchError(false);

    const cat = filters?.category !== undefined ? filters.category : (searchParams.get("category") || "All");
    const search = filters?.search !== undefined ? filters.search : (searchParams.get("search") || "");
    const price = filters?.maxPrice !== undefined ? filters.maxPrice : (searchParams.get("maxPrice") || "");

    try {
      const data = await homeService.getHomes({
        category: cat,
        search: search,
        maxPrice: price
      });
      const rawList = data.registerHomes || [];
      const uniqueList = Array.from(new Map(rawList.map((h) => [h._id, h])).values());
      setHomes(uniqueList);
      setFavIds(data.favIds || []);
    } catch (err) {
      console.error("Error fetching homes:", err);
      setFetchError(true);
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  // Keep local inputs synchronized when URL params change
  useEffect(() => {
    fetchHomes();
    setDestinationInput(searchQuery);
    setPriceInput(maxPrice);
    setSelectedCat(activeCategory);
  }, [searchParams, fetchHomes, searchQuery, maxPrice, activeCategory]);

  // Unified filter execution helper
  const executeSearch = (catVal, searchVal, priceVal, shouldScroll = true) => {
    const finalCat = catVal !== undefined ? catVal : selectedCat;
    const finalSearch = searchVal !== undefined ? searchVal : destinationInput;
    const finalPrice = priceVal !== undefined ? priceVal : priceInput;

    const params = new URLSearchParams();
    if (finalCat && finalCat !== "All") params.set("category", finalCat);
    if (finalSearch && finalSearch.trim()) params.set("search", finalSearch.trim());
    if (finalPrice && String(finalPrice).trim()) params.set("maxPrice", String(finalPrice).trim());

    setSearchParams(params);
    fetchHomes({
      category: finalCat,
      search: finalSearch.trim(),
      maxPrice: String(finalPrice).trim()
    });

    setCatDropdownOpen(false);
    setPriceDropdownOpen(false);

    if (shouldScroll) {
      setTimeout(() => {
        const exploreEl = document.getElementById("explore-stays");
        if (exploreEl) {
          exploreEl.scrollIntoView({ behavior: "smooth" });
        }
      }, 50);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    executeSearch(selectedCat, destinationInput, priceInput, true);
  };

  const handleCategorySelect = (catId) => {
    setSelectedCat(catId);
    executeSearch(catId, destinationInput, priceInput, true);
  };

  const handlePriceSelect = (val) => {
    setPriceInput(val);
    executeSearch(selectedCat, destinationInput, val, true);
  };

  const handleQuickDestination = (city) => {
    setDestinationInput(city);
    executeSearch(selectedCat, city, priceInput, true);
  };

  const handleResetFilters = () => {
    setSelectedCat("All");
    setDestinationInput("");
    setPriceInput("");
    setSearchParams({});
    fetchHomes({ category: "All", search: "", maxPrice: "" });
  };

  const handleToggleFav = async (homeId) => {
    const isCurrentlyFav = favIds.includes(homeId.toString());
    try {
      if (isCurrentlyFav) {
        setFavIds((prev) => prev.filter((id) => id !== homeId.toString()));
        await favouriteService.removeFromFavourites(homeId);
      } else {
        setFavIds((prev) => [...prev, homeId.toString()]);
        await favouriteService.addToFavourites(homeId);
      }
    } catch (err) {
      console.error("Error toggling favourite:", err);
      fetchHomes();
    }
  };

  const handleRatingSuccess = (data) => {
    setHomes((prev) =>
      prev.map((h) => {
        if (h._id === ratingTargetHome?._id) {
          return {
            ...h,
            rating: Number(data.newRating),
            ratingsCount: data.ratingsCount
          };
        }
        return h;
      })
    );
  };

  const hasActiveFilters = Boolean(
    (activeCategory && activeCategory !== "All") ||
    searchQuery.trim() ||
    maxPrice
  );

  return (
    <>
      {/* Categories Bar */}
      <CategoryBar
        activeCategory={activeCategory}
        onSelectCategory={handleCategorySelect}
      />

      {/* Hero & Search Section */}
      <section className="airbnb-hero-section">
        <div className="airbnb-hero-card">
          <h1 className="airbnb-hero-title">
            Find your next stay with <span>StayNest</span>
          </h1>
          <p className="airbnb-hero-subtitle">
            Discover handpicked flats, designer lofts, and luxury ocean villas across 190+ countries.
          </p>

          {/* Interactive Search Widget */}
          <form onSubmit={handleSearchSubmit} className="hero-search-widget">
            {/* Field 1: Destination */}
            <div className="search-field-group" id="destinationFieldGroup">
              <label className="search-field-label">
                <span className="field-label-badge destination">
                  <i className="fa-solid fa-location-dot"></i>
                </span>
                <span>Destination</span>
              </label>
              <div style={{ display: "flex", alignItems: "center", position: "relative", width: "100%" }}>
                <input
                  type="text"
                  value={destinationInput}
                  onChange={(e) => setDestinationInput(e.target.value)}
                  placeholder="Where are you going?"
                  className="search-field-input"
                  autoComplete="off"
                  style={{ width: "100%", paddingRight: destinationInput ? "24px" : "0" }}
                />
                {destinationInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setDestinationInput("");
                      executeSearch(selectedCat, "", priceInput, false);
                    }}
                    title="Clear destination"
                    style={{
                      position: "absolute",
                      right: "0",
                      background: "transparent",
                      border: "none",
                      color: "#94A3B8",
                      cursor: "pointer",
                      fontSize: "13px",
                      padding: "4px"
                    }}
                  >
                    <i className="fa-solid fa-xmark"></i>
                  </button>
                )}
              </div>
            </div>

            <div className="search-field-divider"></div>

            {/* Field 2: Property Style */}
            <div
              className={`search-field-group ${catDropdownOpen ? "is-open" : ""}`}
              ref={catRef}
              style={{ zIndex: catDropdownOpen ? 100 : undefined, cursor: "pointer" }}
              onClick={() => {
                setPriceDropdownOpen(false);
                setCatDropdownOpen(!catDropdownOpen);
              }}
            >
              <label className="search-field-label" style={{ pointerEvents: "none" }}>
                <span className="field-label-badge property">
                  <i className="fa-solid fa-house"></i>
                </span>
                <span>Property Style</span>
              </label>

              <div className={`search-dropdown-wrapper ${catDropdownOpen ? "open" : ""}`}>
                <button type="button" className="search-dropdown-trigger">
                  <span>{CATEGORY_LABELS[selectedCat] || "Any property type"}</span>
                  <i className="fa-solid fa-chevron-down search-dropdown-arrow"></i>
                </button>

                {/* Dropdown Menu */}
                <div
                  className={`search-dropdown-menu ${catDropdownOpen ? "open" : ""}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
                    const isSelected = selectedCat === key;
                    return (
                      <div
                        key={key}
                        className={`search-dropdown-item ${isSelected ? "active" : ""}`}
                        onClick={() => handleCategorySelect(key)}
                      >
                        <div className="search-item-left">
                          <i
                            className={
                              key === "All"
                                ? "fa-solid fa-border-all"
                                : key === "City Flats"
                                ? "fa-solid fa-city"
                                : key === "Beachfront"
                                ? "fa-solid fa-umbrella-beach"
                                : key === "Amazing Pools"
                                ? "fa-solid fa-water-ladder"
                                : key === "Cabins"
                                ? "fa-solid fa-campground"
                                : key === "Mansions"
                                ? "fa-solid fa-landmark-dome"
                                : key === "Luxe"
                                ? "fa-solid fa-gem"
                                : key === "Mountain Views"
                                ? "fa-solid fa-mountain"
                                : "fa-solid fa-tree"
                            }
                          ></i>
                          <span>{label}</span>
                        </div>
                        {isSelected && <i className="fa-solid fa-check check-icon"></i>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="search-field-divider"></div>

            {/* Field 3: Max Price */}
            <div
              className={`search-field-group ${priceDropdownOpen ? "is-open" : ""}`}
              ref={priceRef}
              style={{ zIndex: priceDropdownOpen ? 100 : undefined, cursor: "pointer" }}
              onClick={() => {
                setCatDropdownOpen(false);
                setPriceDropdownOpen(!priceDropdownOpen);
              }}
            >
              <label className="search-field-label" style={{ pointerEvents: "none" }}>
                <span className="field-label-badge price">
                  <i className="fa-solid fa-dollar-sign"></i>
                </span>
                <span>Max Budget / Night</span>
              </label>

              <div className={`search-dropdown-wrapper ${priceDropdownOpen ? "open" : ""}`}>
                <div className="search-dropdown-trigger" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div className="price-input-row" style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    <input
                      type="number"
                      value={priceInput}
                      onChange={(e) => setPriceInput(e.target.value)}
                      placeholder="No limit"
                      className="search-field-input"
                      min="0"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          executeSearch(selectedCat, destinationInput, e.target.value, true);
                        }
                      }}
                    />
                    {priceInput && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPriceInput("");
                          executeSearch(selectedCat, destinationInput, "", false);
                        }}
                        title="Clear price limit"
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#94A3B8",
                          cursor: "pointer",
                          fontSize: "13px",
                          padding: "2px 4px"
                        }}
                      >
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    )}
                  </div>
                  <i className="fa-solid fa-chevron-down search-dropdown-arrow"></i>
                </div>

                {/* Presets Menu */}
                <div
                  className={`search-dropdown-menu ${priceDropdownOpen ? "open" : ""}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {PRICE_PRESETS.map((preset) => {
                    const isSelected = String(priceInput) === preset.val;
                    return (
                      <div
                        key={preset.val}
                        className={`search-dropdown-item ${isSelected ? "active" : ""}`}
                        onClick={() => handlePriceSelect(preset.val)}
                      >
                        <div className="search-item-left">
                          <i className={preset.icon}></i>
                          <span>{preset.label}</span>
                        </div>
                        {isSelected && <i className="fa-solid fa-check check-icon"></i>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <button type="submit" className="hero-search-submit" title="Search available stays">
              <i className="fa-solid fa-magnifying-glass"></i>
              <span>Search Stays</span>
            </button>
          </form>

          {/* Quick Trending Destinations Strip */}
          <div className="hero-quick-destinations">
            <span className="quick-dest-title">
              <i className="fa-solid fa-compass text-rose-500 mr-1.5"></i> Trending:
            </span>
            {["Paris", "Dubai", "Tulum", "Tokyo", "London"].map((city) => (
              <button
                key={city}
                type="button"
                className="quick-dest-chip"
                onClick={() => handleQuickDestination(city)}
              >
                {city === "Paris"
                  ? "🇫🇷 Paris"
                  : city === "Dubai"
                  ? "🇦🇪 Dubai"
                  : city === "Tulum"
                  ? "🌴 Tulum"
                  : city === "Tokyo"
                  ? "🇯🇵 Tokyo"
                  : "🇬🇧 London"}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Listings Showcase */}
      <main id="explore-stays" className="airbnb-main-container">
        {/* Active Filters Pill Bar */}
        {hasActiveFilters && (
          <div style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
            background: "#F8FAFC",
            border: "1px solid #E2E8F0",
            padding: "10px 16px",
            borderRadius: "12px",
            marginBottom: "20px"
          }}>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              Active Filters:
            </span>

            {activeCategory && activeCategory !== "All" && (
              <span style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "#FFFFFF",
                border: "1px solid #CBD5E1",
                padding: "3px 10px",
                borderRadius: "9999px",
                fontSize: "12px",
                fontWeight: "600",
                color: "#1E293B"
              }}>
                <i className="fa-solid fa-house text-rose-500"></i>
                <span>{activeCategory}</span>
                <button
                  type="button"
                  onClick={() => handleCategorySelect("All")}
                  style={{ background: "none", border: "none", color: "#94A3B8", cursor: "pointer", padding: "0 2px" }}
                  title="Remove category filter"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </span>
            )}

            {searchQuery && (
              <span style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "#FFFFFF",
                border: "1px solid #CBD5E1",
                padding: "3px 10px",
                borderRadius: "9999px",
                fontSize: "12px",
                fontWeight: "600",
                color: "#1E293B"
              }}>
                <i className="fa-solid fa-location-dot text-rose-500"></i>
                <span>"{searchQuery}"</span>
                <button
                  type="button"
                  onClick={() => {
                    setDestinationInput("");
                    executeSearch(selectedCat, "", priceInput, false);
                  }}
                  style={{ background: "none", border: "none", color: "#94A3B8", cursor: "pointer", padding: "0 2px" }}
                  title="Remove search query"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </span>
            )}

            {maxPrice && (
              <span style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "#FFFFFF",
                border: "1px solid #CBD5E1",
                padding: "3px 10px",
                borderRadius: "9999px",
                fontSize: "12px",
                fontWeight: "600",
                color: "#1E293B"
              }}>
                <i className="fa-solid fa-dollar-sign text-emerald-600"></i>
                <span>Under ${maxPrice}/night</span>
                <button
                  type="button"
                  onClick={() => {
                    setPriceInput("");
                    executeSearch(selectedCat, destinationInput, "", false);
                  }}
                  style={{ background: "none", border: "none", color: "#94A3B8", cursor: "pointer", padding: "0 2px" }}
                  title="Remove price limit"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={handleResetFilters}
              style={{
                marginLeft: "auto",
                background: "transparent",
                border: "none",
                color: "#E11D48",
                fontSize: "12px",
                fontWeight: "700",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "4px 8px"
              }}
            >
              <i className="fa-solid fa-rotate-left"></i>
              <span>Reset all</span>
            </button>
          </div>
        )}

        {/* Section Header & Filter Stats */}
        <div className="section-header-bar">
          <div>
            <h2 className="section-heading-title">
              {activeCategory && activeCategory !== "All"
                ? activeCategory
                : searchQuery
                ? `Stays matching "${searchQuery}"`
                : "Explore Popular Homes & Flats"}
            </h2>
            <p className="text-xs text-gray-500 mt-1">Verified vacation stays, direct from verified hosts</p>
          </div>

          <div className="section-header-actions">
            <span className="section-count-badge">
              <i className="fa-solid fa-house-chimney text-rose-500 mr-1"></i>
              {homes.length} {homes.length === 1 ? "Stay" : "Stays"} Available
            </span>

            {isLoggedIn && user && user.userType === "host" && (
              <Link to="/host/addHome" className="btn-host-switch text-xs bg-rose-50 text-rose-600 border-rose-200">
                <i className="fa-solid fa-plus"></i> Post New Home
              </Link>
            )}
          </div>
        </div>

        {/* Listings or Empty State */}
        {loading ? (
          <div className="flex justify-center items-center py-24">
            <i className="fa-solid fa-circle-notch fa-spin text-4xl text-rose-500"></i>
          </div>
        ) : fetchError ? (
          <div className="airbnb-empty-state">
            <div className="empty-state-icon">
              <i className="fa-solid fa-triangle-exclamation text-rose-500"></i>
            </div>
            <h3 className="empty-state-title">Unable to connect to listings server</h3>
            <p className="empty-state-desc">The connection to the backend was interrupted. Please click below to reload listings.</p>
            <div className="flex items-center justify-center gap-4 flex-wrap mt-4">
              <button
                type="button"
                className="btn-card-reserve"
                style={{ padding: "12px 24px", fontSize: "0.9rem" }}
                onClick={() => fetchHomes()}
              >
                <i className="fa-solid fa-arrow-rotate-right mr-2"></i> Retry Loading Listings
              </button>
            </div>
          </div>
        ) : homes.length === 0 ? (
          <div className="airbnb-empty-state">
            <div className="empty-state-icon">
              <i className="fa-solid fa-house-circle-exclamation"></i>
            </div>
            <h3 className="empty-state-title">No listings found</h3>
            <p className="empty-state-desc">
              {hasActiveFilters
                ? "We couldn't find any stays matching your current filters. Try resetting the search or choosing a different property style."
                : "There are no homes posted yet. Become the first host to share your space!"}
            </p>
            <div className="flex items-center justify-center gap-4 flex-wrap">
              {hasActiveFilters ? (
                <button
                  type="button"
                  className="btn-card-reserve"
                  style={{ padding: "12px 24px", fontSize: "0.9rem" }}
                  onClick={handleResetFilters}
                >
                  <i className="fa-solid fa-rotate-left mr-2"></i> Show All Available Stays
                </button>
              ) : (
                <Link
                  to={!isLoggedIn ? "/login?redirect=%2Fhost%2FaddHome&mode=host" : "/host/addHome"}
                  className="btn-card-reserve"
                  style={{ padding: "12px 24px", fontSize: "0.9rem" }}
                >
                  <i className="fa-solid fa-plus mr-2"></i> Post your Flat / Home
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="airbnb-homes-grid">
            {homes.map((home) => (
              <HomeCard
                key={home._id}
                home={home}
                isFav={favIds.includes(home._id.toString())}
                onToggleFav={handleToggleFav}
                onRate={(h) => setRatingTargetHome(h)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Rating & Review Modal */}
      <RatingModal
        isOpen={Boolean(ratingTargetHome)}
        home={ratingTargetHome}
        onClose={() => setRatingTargetHome(null)}
        onSuccess={handleRatingSuccess}
      />
    </>
  );
}
