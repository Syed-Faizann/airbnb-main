import React, { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import CategoryBar from "../components/CategoryBar";
import HomeCard from "../components/HomeCard";
import RatingModal from "../components/RatingModal";
import homeService from "../services/homeService";
import favouriteService from "../services/favouriteService";

export default function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [rawHomes, setRawHomes] = useState([]);
  const [favIds, setFavIds] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const activeCategory = searchParams.get("category") || "All";
  const searchQuery = searchParams.get("search") || "";
  const [searchInput, setSearchInput] = useState(searchQuery);

  const [quickFilter, setQuickFilter] = useState("all"); // 'all' | 'top-rated' | 'under-200' | 'multi-bed'
  const [sortBy, setSortBy] = useState("recommended"); // 'recommended' | 'price-asc' | 'price-desc' | 'rating-desc'

  const [ratingTargetHome, setRatingTargetHome] = useState(null);

  const fetchExploreHomes = async () => {
    setLoading(true);
    try {
      const data = await homeService.getExploreHomes({
        category: activeCategory,
        search: searchQuery
      });
      const rawList = data.registerHomes || [];
      const uniqueList = Array.from(new Map(rawList.map((h) => [h._id, h])).values());
      setRawHomes(uniqueList);
      setFavIds(data.favIds || []);
    } catch (err) {
      console.error("Error fetching explore homes:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExploreHomes();
    setSearchInput(searchQuery);
  }, [searchParams]);

  // Client-side quick filter and sorting
  const filteredAndSortedHomes = useMemo(() => {
    let list = [...rawHomes];

    // Quick filters
    if (quickFilter === "top-rated") {
      list = list.filter((h) => Number(h.rating) >= 4.9);
    } else if (quickFilter === "under-200") {
      list = list.filter((h) => Number(h.price) < 200);
    } else if (quickFilter === "multi-bed") {
      list = list.filter((h) => Number(h.bedrooms || 2) >= 2);
    }

    // Sorting
    if (sortBy === "price-asc") {
      list.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortBy === "rating-desc") {
      list.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    }

    return list;
  }, [rawHomes, quickFilter, sortBy]);

  const handleCategorySelect = (catId) => {
    const params = new URLSearchParams(searchParams);
    if (catId && catId !== "All") {
      params.set("category", catId);
    } else {
      params.delete("category");
    }
    setSearchParams(params);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams);
    if (searchInput.trim()) {
      params.set("search", searchInput.trim());
    } else {
      params.delete("search");
    }
    setSearchParams(params);
  };

  const handleToggleFav = async (homeId) => {
    try {
      if (favIds.includes(homeId.toString())) {
        setFavIds((prev) => prev.filter((id) => id !== homeId.toString()));
        await favouriteService.removeFromFavourites(homeId);
      } else {
        setFavIds((prev) => [...prev, homeId.toString()]);
        await favouriteService.addToFavourites(homeId);
      }
    } catch (err) {
      console.error("Error toggling favourite:", err);
      fetchExploreHomes();
    }
  };

  const handleRatingSuccess = (data) => {
    setRawHomes((prev) =>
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

  return (
    <>
      {/* Categories Bar */}
      <CategoryBar
        activeCategory={activeCategory}
        onSelectCategory={handleCategorySelect}
      />

      <main className="airbnb-main-container">
        {/* Explore Hero Banner */}
        <div className="explore-hero-banner">
          <div className="explore-hero-text">
            <div className="explore-pill-tag">
              <span className="pulse-indicator"></span>
              <span>VERIFIED VACATION RENTALS & STAYS</span>
            </div>
            <h1 className="explore-hero-title">
              {activeCategory && activeCategory !== "All"
                ? `${activeCategory} in Global Destinations`
                : searchQuery
                ? `Stays matching "${searchQuery}"`
                : "Explore Extraordinary Vacation Stays"}
            </h1>
            <p className="explore-hero-subtitle">
              Handpicked designer flats, beachfront villas, and luxury sanctuaries curated for unforgettable journeys.
            </p>
          </div>

          {/* Live Count Status Pill */}
          <div className="explore-status-pill">
            <i className="fa-solid fa-house-chimney-window"></i>
            <span>
              <strong>{rawHomes.length}</strong> stays available
            </span>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="explore-filter-toolbar">
          {/* Search Box */}
          <form onSubmit={handleSearchSubmit} className="explore-search-box">
            <div className="explore-search-icon">
              <i className="fa-solid fa-magnifying-glass"></i>
            </div>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by city, title, or host..."
              autoComplete="off"
            />
            {searchQuery && (
              <button
                type="button"
                className="btn-clear-search"
                title="Clear search"
                onClick={() => {
                  setSearchInput("");
                  const params = new URLSearchParams(searchParams);
                  params.delete("search");
                  setSearchParams(params);
                }}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            )}
            <button type="submit" className="btn-explore-submit">
              <span>Search</span>
              <i className="fa-solid fa-arrow-right text-xs"></i>
            </button>
          </form>

          {/* Quick Filter Pills */}
          <div className="explore-quick-filters">
            <button
              type="button"
              className={`quick-filter-btn ${quickFilter === "all" ? "active" : ""}`}
              onClick={() => setQuickFilter("all")}
            >
              <i className="fa-solid fa-sparkles"></i> All Stays
            </button>
            <button
              type="button"
              className={`quick-filter-btn ${quickFilter === "top-rated" ? "active" : ""}`}
              onClick={() => setQuickFilter("top-rated")}
            >
              <i className="fa-solid fa-star text-amber-500"></i> Top Rated (4.9+)
            </button>
            <button
              type="button"
              className={`quick-filter-btn ${quickFilter === "under-200" ? "active" : ""}`}
              onClick={() => setQuickFilter("under-200")}
            >
              <i className="fa-solid fa-tag text-emerald-600"></i> Under $200
            </button>
            <button
              type="button"
              className={`quick-filter-btn ${quickFilter === "multi-bed" ? "active" : ""}`}
              onClick={() => setQuickFilter("multi-bed")}
            >
              <i className="fa-solid fa-bed text-sky-600"></i> 2+ Beds
            </button>
          </div>

          {/* Sorting Dropdown */}
          <div className="explore-sort-select">
            <label htmlFor="sortBy">Sort:</label>
            <select
              id="sortBy"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="recommended">Recommended</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating-desc">Highest Rated</option>
            </select>
          </div>
        </div>

        {/* Listings Display */}
        {loading ? (
          <div className="flex justify-center items-center py-24">
            <i className="fa-solid fa-circle-notch fa-spin text-4xl text-rose-500"></i>
          </div>
        ) : filteredAndSortedHomes.length === 0 ? (
          <div className="airbnb-empty-state">
            <div className="empty-state-icon">
              <i className="fa-solid fa-house-circle-exclamation"></i>
            </div>
            <h3 className="empty-state-title">No listings found</h3>
            <p className="empty-state-desc">
              We couldn't find any stays matching your current search or filters. Try resetting the filters to explore all available properties.
            </p>
            <div className="flex items-center justify-center gap-4 flex-wrap">
              <button
                type="button"
                className="btn-card-reserve"
                style={{ padding: "12px 24px", fontSize: "0.9rem" }}
                onClick={() => {
                  setQuickFilter("all");
                  setSortBy("recommended");
                  setSearchInput("");
                  setSearchParams({});
                }}
              >
                <i className="fa-solid fa-arrow-rotate-left mr-2"></i> Reset All Filters
              </button>
            </div>
          </div>
        ) : (
          <div className="airbnb-homes-grid">
            {filteredAndSortedHomes.map((home) => (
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
