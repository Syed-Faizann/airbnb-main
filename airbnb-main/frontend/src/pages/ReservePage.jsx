import React, { useState, useEffect, useMemo } from "react";
import { useParams, Link, useNavigate, Navigate } from "react-router-dom";
import bookingService from "../services/bookingService";
import homeService from "../services/homeService";
import { useAuth } from "../context/AuthContext";
import AccessRestricted from "../components/AccessRestricted";

function formatDateIso(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function ReservePage() {
  const { homeId } = useParams();
  const { user, isLoggedIn, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [home, setHome] = useState(null);
  const [existingBookings, setExistingBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Dates state (Defaults to exactly 3 nights matching StayNest standard)
  const defaultCheckIn = new Date();
  defaultCheckIn.setDate(defaultCheckIn.getDate() + 1);
  const defaultCheckOut = new Date(defaultCheckIn);
  defaultCheckOut.setDate(defaultCheckOut.getDate() + 3); // Exactly 3 nights!

  const [checkIn, setCheckIn] = useState(formatDateIso(defaultCheckIn));
  const [checkOut, setCheckOut] = useState(formatDateIso(defaultCheckOut));
  const [guests, setGuests] = useState(2);

  const [hasConflict, setHasConflict] = useState(false);
  const [conflictText, setConflictText] = useState("");

  // Hook 1: Load property details
  useEffect(() => {
    if (authLoading) return;
    if (!isLoggedIn || !user || user.userType !== "guest") return;
    async function loadData() {
      setLoading(true);
      try {
        const data = await homeService.getHomeDetails(homeId);
        setHome(data.home);
        setExistingBookings(data.existingBookings || []);
      } catch (err) {
        console.error("Error loading reserve details:", err);
        navigate("/home-list");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [homeId, authLoading, isLoggedIn, user, navigate]);

  // Hook 2: Conflict & overlap validation (UNCONDITIONALLY at top!)
  useEffect(() => {
    if (!checkIn || !checkOut || !existingBookings.length) {
      setHasConflict(false);
      setConflictText("");
      return;
    }

    const userIn = new Date(checkIn).getTime();
    const userOut = new Date(checkOut).getTime();

    if (userOut <= userIn) {
      setHasConflict(true);
      setConflictText("Checkout date must be after check-in date.");
      return;
    }

    let foundConflict = false;
    for (const b of existingBookings) {
      const bIn = new Date(b.checkIn).getTime();
      const bOut = new Date(b.checkOut).getTime();

      // Check overlap
      if (userIn < bOut && userOut > bIn) {
        foundConflict = true;
        const sDate = new Date(b.checkIn).toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const eDate = new Date(b.checkOut).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        setConflictText(`Dates conflict with an existing reservation (${sDate} – ${eDate}). Please choose other dates.`);
        break;
      }
    }

    setHasConflict(foundConflict);
    if (!foundConflict) setConflictText("");
  }, [checkIn, checkOut, existingBookings]);

  // Evaluate conflicts and dates
  const inDate = new Date(checkIn);
  const outDate = new Date(checkOut);
  const diffDays = Math.max(1, Math.round((outDate - inDate) / (1000 * 60 * 60 * 24)));
  const nightsCount = isNaN(diffDays) || diffDays <= 0 ? 1 : diffDays;

  // StayNest Booking Financial Split Calculations:
  // Nightly price: $100 × 3 nights = $300
  // Guest pays: $300 + 14% service fee ($42) = $342
  // Host receives: $300 − 3% host fee ($9) = $291
  // StayNest (Super Admin) earns: $42 + $9 = $51 (17%)
  const pricePerNight = home ? Number(home.price) || 150 : 150;
  const basePrice = Math.round(pricePerNight * nightsCount * 100) / 100;
  const guestFee = Math.round(basePrice * 0.14 * 100) / 100; // 14%
  const totalPrice = Math.round((basePrice + guestFee) * 100) / 100;
  const hostFee = Math.round(basePrice * 0.03 * 100) / 100; // 3%
  const hostPayout = Math.round((basePrice - hostFee) * 100) / 100;
  const airbnbEarnings = Math.round((guestFee + hostFee) * 100) / 100; // 17%

  // Handlers
  const handleStripeCheckout = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!isLoggedIn) {
      navigate("/login");
      return;
    }
    if (hasConflict || isOverGuestLimit) return;

    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await bookingService.createCheckoutSession({
        homeId,
        checkIn,
        checkOut,
        guests: Number(guests)
      });

      if (res && res.url) {
        // Redirect directly to the official Stripe hosted checkout page with pre-filled details
        window.location.href = res.url;
        return;
      }

      if (res && res.error) {
        setErrorMsg(res.error);
        setSubmitting(false);
        return;
      }

      if (res && res.sessionId) {
        await bookingService.verifySession(res.sessionId, {
          homeId,
          checkIn,
          checkOut,
          guests: Number(guests)
        });
        navigate(`/bookings?session_id=${encodeURIComponent(res.sessionId)}&booked=true`);
      } else {
        await bookingService.createBooking({
          homeId,
          checkIn,
          checkOut,
          guests: Number(guests)
        });
        navigate("/bookings?booked=true");
      }
    } catch (err) {
      console.error("Stripe Checkout error:", err);
      setErrorMsg(err.message || "Failed to initialize Stripe checkout page.");
      setSubmitting(false);
    }
  };

  const handleDirectReserve = async () => {
    if (!isLoggedIn) {
      navigate("/login");
      return;
    }
    if (hasConflict) return;

    setSubmitting(true);
    setErrorMsg("");
    try {
      await bookingService.createBooking({
        homeId,
        checkIn,
        checkOut,
        guests: Number(guests)
      });
      navigate("/bookings?booked=true");
    } catch (err) {
      console.error("Booking error:", err);
      setErrorMsg(err.message || "Could not complete reservation. Please try again.");
      setSubmitting(false);
    }
  };

  // If auth state is still resolving, show spinner:
  if (authLoading) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <i className="fa-solid fa-circle-notch fa-spin text-5xl text-rose-500"></i>
      </div>
    );
  }

  // If user is not logged in, redirect straight to login/signup to reserve:
  if (!isLoggedIn || !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(`/reserve/${homeId}`)}`} replace />;
  }

  // If superadmin tries to book, restrict access!
  if (user.userType === "superadmin") {
    return (
      <AccessRestricted
        title="Reservation checkout is restricted for Super Admin"
        subtitle="Super Administrator accounts oversee platform transactions and cannot book personal stays. To make a reservation, please log in with a traveler/guest account."
        badge="Access Restricted · Super Admin"
        icon="fa-solid fa-shield-halved"
        mode="superadmin"
        primaryText="Go to Super Admin Console"
        primaryTo="/admin/dashboard"
        secondaryText="View Property Details"
        secondaryTo={`/home/${homeId}`}
      />
    );
  }

  // If host account tries to book, restrict access!
  if (user.userType === "host") {
    return (
      <AccessRestricted
        title="Reservation is restricted for Host accounts"
        subtitle="Host accounts cannot reserve or book vacation homes. Booking stays and tracking travel itineraries requires a traveler/guest account."
        badge="Access Restricted · Host Account"
        mode="guest"
        primaryText="Go to Host Dashboard"
        primaryTo="/host/host-home-list"
        secondaryText="View Property Details"
        secondaryTo={`/home/${homeId}`}
      />
    );
  }

  if (!loading && home && home.isBanned) {
    return (
      <AccessRestricted
        title="This house banned by super admin"
        subtitle="This property listing has been suspended from reservations by system administration. Please choose another stay."
        badge="Listing Suspended"
        icon="fa-solid fa-ban"
        mode="superadmin"
        primaryText="Explore Other Stays"
        primaryTo="/"
        secondaryText="View Property Details"
        secondaryTo={`/home/${homeId}`}
      />
    );
  }

  if (loading || !home) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <i className="fa-solid fa-circle-notch fa-spin text-5xl text-rose-500"></i>
      </div>
    );
  }

  const resRevCount = (home.reviews && home.reviews.length) || (home.ratingsCount && home.ratingsCount > 0 ? home.ratingsCount : 0);
  const maxReserveGuests = home.maxGuests || 4;
  const isOverGuestLimit = guests > maxReserveGuests;

  return (
    <main className="checkout-page-container">
      {/* Top Back Link */}
      <Link to={`/home/${home._id}`} className="checkout-back-link" title="Return to Property Details">
        <i className="fa-solid fa-arrow-left"></i>
        <span>Back to {home.houseName}</span>
      </Link>

      {/* Reservation Card */}
      <div className="checkout-card">
        {/* Header */}
        <div className="checkout-header">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
            <span className="checkout-pill">
              <i className="fa-solid fa-lock text-emerald-600 mr-1"></i> Secure 256-Bit Checkout
            </span>
            <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#111827", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <i className="fa-solid fa-star text-amber-500 text-xs"></i>{" "}
              {resRevCount > 0 ? (home.rating ? Number(home.rating).toFixed(2) : "0.00") : "0.00"} ({resRevCount})
            </span>
          </div>
          <h1 className="checkout-title">Confirm &amp; Reserve Stay</h1>
          <p className="checkout-subtitle">
            Reserving <strong>{home.houseName}</strong> in <strong>{home.location}</strong> at <strong>${home.price}</strong> / night.
          </p>
        </div>

        {/* Server Error */}
        {errorMsg && (
          <div className="checkout-alert-error">
            <i className="fa-solid fa-triangle-exclamation"></i>
            <div>
              <strong>Reservation Not Available:</strong>
              <br />
              {errorMsg}
            </div>
          </div>
        )}

        {/* Conflict Banner */}
        {hasConflict && (
          <div className="checkout-conflict-banner">
            <i className="fa-solid fa-ban"></i>
            <div>
              <strong style={{ display: "block", marginBottom: "2px" }}>Selected Dates Conflict with an Existing Reservation!</strong>
              <span>{conflictText}</span>
            </div>
          </div>
        )}

        {/* Availability Success Banner */}
        {!hasConflict && checkIn && checkOut && (
          <div className="checkout-success-banner">
            <i className="fa-solid fa-circle-check"></i>
            <div>
              <span>Selected dates are open and ready for instant reservation!</span>
            </div>
          </div>
        )}

        <form onSubmit={handleStripeCheckout}>
          {/* Section 1: Trip Dates & Travelers */}
          <div className="checkout-section">
            <div className="checkout-section-header">
              <h3 className="checkout-section-title">Your Trip Details</h3>
              <span className="stay-badge-pill">
                {nightsCount} {nightsCount === 1 ? "night" : "nights"} stay
              </span>
            </div>

            <div className="checkout-dates-box">
              <div className="checkout-dates-row">
                <div className="checkout-date-cell">
                  <label htmlFor="checkInInput" className="checkout-field-label">Check-in Date</label>
                  <input
                    type="date"
                    id="checkInInput"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="checkout-field-input"
                    required
                  />
                </div>
                <div className="checkout-date-cell">
                  <label htmlFor="checkOutInput" className="checkout-field-label">Checkout Date</label>
                  <input
                    type="date"
                    id="checkOutInput"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="checkout-field-input"
                    required
                  />
                </div>
              </div>

              <div className="checkout-guests-cell">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                  <label htmlFor="guestsSelect" className="checkout-field-label" style={{ marginBottom: 0 }}>Travelers</label>
                  <span style={{ fontSize: "0.75rem", color: "#6B7280", fontWeight: 700 }}>
                    Max {maxReserveGuests} allowed
                  </span>
                </div>
                <select
                  id="guestsSelect"
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="checkout-guests-select"
                >
                  {Array.from({ length: Math.max(10, maxReserveGuests + 4) }, (_, i) => i + 1).map((g) => (
                    <option
                      key={g}
                      value={g}
                      style={g > maxReserveGuests ? { color: "#DC2626", fontWeight: 700 } : undefined}
                    >
                      {g} {g === 1 ? "Guest" : "Guests"} {g > maxReserveGuests ? `(⚠️ Exceeds limit of ${maxReserveGuests}!)` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Guest Limit Exceeded Notice */}
            {isOverGuestLimit && (
              <div style={{ background: "#FFF1F2", border: "1.5px solid #FDA4AF", borderRadius: "14px", padding: "12px 16px", marginTop: "12px", fontSize: "0.85rem", color: "#9F1239", lineHeight: 1.45 }}>
                <i className="fa-solid fa-triangle-exclamation text-rose-600 mr-1.5"></i>
                <span>
                  This property accommodates a maximum of <strong>{maxReserveGuests} guests</strong>. You selected <strong>{guests}</strong> guests.
                </span>
              </div>
            )}
          </div>

          {/* Section 2: Price Details Breakdown & Split */}
          <div className="checkout-section">
            <h3 className="checkout-section-title" style={{ marginBottom: "12px" }}>Price &amp; Payment Summary</h3>

            <div className="checkout-price-box">
              <div className="checkout-price-row">
                <span>${pricePerNight} &times; {nightsCount} nights</span>
                <span>${basePrice}</span>
              </div>
              <div className="checkout-price-row">
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span>StayNest guest service fee (14%)</span>
                  <i className="fa-solid fa-circle-info text-gray-400 text-xs" title="24/7 guest support and StayCover liability coverage"></i>
                </span>
                <span>${guestFee}</span>
              </div>
              <div className="checkout-price-row total">
                <span>Guest Pays (Total USD)</span>
                <span className="checkout-total-price">${totalPrice}</span>
              </div>
            </div>

            {/* Split Breakdown Ledger Card */}
            <div style={{ marginTop: "16px", padding: "14px 18px", background: "#F8FAFC", border: "1.5px solid #E2E8F0", borderRadius: "16px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                <span style={{ fontSize: "0.82rem", fontWeight: 800, color: "#0F172A", textTransform: "uppercase", letterSpacing: "0.04em", display: "flex", alignItems: "center", gap: "6px" }}>
                  <i className="fa-solid fa-scale-balanced text-rose-500"></i> StayNest Financial Split
                </span>
                <span style={{ fontSize: "0.72rem", fontWeight: 800, background: "#F1F5F9", color: "#334155", padding: "2px 8px", borderRadius: "6px" }}>
                  Platform Split
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.83rem", color: "#334155" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Guest Total Payment:</span>
                  <strong style={{ color: "#0F172A" }}>${totalPrice}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", color: "#059669" }}>
                  <span>Host Receives (${basePrice} &minus; 3% host fee):</span>
                  <strong>${hostPayout}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", color: "#E11D48" }}>
                  <span>StayNest Earns (14% guest + 3% host fee):</span>
                  <strong>${airbnbEarnings} (17%)</strong>
                </div>
              </div>
            </div>
          </div>

          {/* StayCover Guarantee */}
          <div className="checkout-guarantee-box">
            <i className="fa-solid fa-shield-halved text-rose-500 text-sm"></i>
            <span>
              <strong>Free cancellation & 100% refund</strong> before arrival date &middot; Non-refundable once arrival date is reached
            </span>
          </div>

          {/* Section 3: Final Reservation Action */}
          {isLoggedIn ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "16px" }}>
              <button
                type="submit"
                disabled={submitting || hasConflict || isOverGuestLimit}
                className="btn-checkout-submit"
                style={{
                  background: "#635BFF",
                  boxShadow: "0 4px 14px rgba(99, 91, 255, 0.35)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px"
                }}
              >
                {submitting ? (
                  <>
                    <i className="fa-solid fa-circle-notch fa-spin"></i>
                    <span>Connecting to Stripe...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-arrow-up-right-from-square"></i>
                    <span>Pay with Stripe (${totalPrice})</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDirectReserve}
                disabled={submitting || hasConflict || isOverGuestLimit}
                style={{
                  background: "#FFFFFF",
                  border: "1.5px solid #E2E8F0",
                  color: "#0F172A",
                  fontWeight: 700,
                  fontSize: "0.88rem",
                  padding: "11px 20px",
                  borderRadius: "14px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  transition: "all 0.15s ease"
                }}
              >
                <i className="fa-solid fa-bolt text-rose-500"></i>
                <span>Instant Reserve (Direct Confirm)</span>
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-checkout-submit" style={{ textDecoration: "none" }}>
              <i className="fa-solid fa-arrow-right-to-bracket"></i>
              <span>Log in to Reserve</span>
            </Link>
          )}

          <p className="checkout-subnote">
            <i className="fa-solid fa-lock text-[11px] mr-1"></i> End-to-end 256-bit SSL encrypted &middot; Direct secure payment
          </p>
        </form>
      </div>
    </main>
  );
}
