import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import HomeCard from "../components/HomeCard";
import RatingModal from "../components/RatingModal";
import AccessRestricted from "../components/AccessRestricted";
import favouriteService from "../services/favouriteService";
import { useAuth } from "../context/AuthContext";

export default function FavouritesPage() {
  const { user, isLoggedIn, loading: authLoading } = useAuth();
  const [favHomes, setFavHomes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ratingTargetHome, setRatingTargetHome] = useState(null);

  const fetchFavourites = async () => {
    if (!isLoggedIn || !user || user.userType !== "guest") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await favouriteService.getFavourites();
      setFavHomes(data.registerHomes || []);
    } catch (err) {
      console.error("Error fetching favourites:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && isLoggedIn && user && user.userType === "guest") {
      fetchFavourites();
    }
  }, [authLoading, isLoggedIn, user]);

  // If auth state is resolving from session, show spinner:
  if (authLoading) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <i className="fa-solid fa-circle-notch fa-spin text-5xl text-rose-500"></i>
      </div>
    );
  }

  // If user is not logged in:
  if (!isLoggedIn || !user) {
    return (
      <AccessRestricted
        title="Sign in to view your wishlists"
        subtitle="You need to be signed in to save favorite properties and manage your vacation wishlists."
        badge="Sign In Required"
        icon="fa-regular fa-heart"
        mode="auth"
        primaryText="Log In"
        primaryTo="/login"
        secondaryText="Create Account"
        secondaryTo="/signup"
      />
    );
  }

  // Superadmin cannot access personal wishlists
  if (user.userType === "superadmin") {
    return (
      <AccessRestricted
        title="Saved Wishlists is restricted for Super Admin"
        subtitle="Super Administrator accounts are dedicated to platform moderation and oversight. Personal traveler wishlists are reserved for Guest accounts."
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

  // Host accounts cannot access guest wishlists
  if (user.userType === "host") {
    return (
      <AccessRestricted
        title="This page is not accessible for you"
        subtitle="Host accounts cannot access guest wishlists. Please manage your listings, guest stays, and reviews in the Host Dashboard."
        badge="Access Restricted · Host Account"
        icon="fa-solid fa-heart-crack"
        mode="guest"
        primaryText="Go to Host Dashboard"
        primaryTo="/host/host-home-list"
        secondaryText="Explore All Stays"
        secondaryTo="/home-list"
      />
    );
  }

  const handleToggleFav = async (homeId) => {
    try {
      setFavHomes((prev) => prev.filter((h) => h._id !== homeId));
      await favouriteService.removeFromFavourites(homeId);
    } catch (err) {
      console.error("Error removing from favourites:", err);
      fetchFavourites();
    }
  };

  const handleRatingSuccess = (data) => {
    setFavHomes((prev) =>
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

  const favIds = favHomes.map((h) => h._id.toString());

  return (
    <main className="airbnb-main-container">
      {/* Header */}
      <div className="section-header-bar">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight flex items-center gap-3">
            <i className="fa-solid fa-heart text-rose-500"></i>
            Your Saved Wishlists
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Handpicked apartments, vacation flats, and villas saved for your next journey
          </p>
        </div>

        <span className="section-count-badge">
          {favHomes.length} Saved Stays
        </span>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-24">
          <i className="fa-solid fa-circle-notch fa-spin text-4xl text-rose-500"></i>
        </div>
      ) : favHomes.length === 0 ? (
        <div className="airbnb-empty-state">
          <div className="empty-state-icon">
            <i className="fa-solid fa-heart-crack"></i>
          </div>
          <h3 className="empty-state-title">Your wishlist is empty</h3>
          <p className="empty-state-desc">
            As you search, tap the heart icon on any rental flat or home to save your favorite stays here.
          </p>
          <Link
            to="/home-list"
            className="btn-card-reserve inline-block"
            style={{ padding: "12px 28px", fontSize: "0.9rem", display: "inline-flex", alignItems: "center", textDecoration: "none" }}
          >
            <i className="fa-solid fa-compass mr-2"></i> Explore Homes &amp; Flats
          </Link>
        </div>
      ) : (
        <div className="airbnb-homes-grid">
          {favHomes.map((home) => (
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

      <RatingModal
        isOpen={Boolean(ratingTargetHome)}
        home={ratingTargetHome}
        onClose={() => setRatingTargetHome(null)}
        onSuccess={handleRatingSuccess}
      />
    </main>
  );
}
