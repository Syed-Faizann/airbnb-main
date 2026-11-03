import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import bookingService from "../services/bookingService";
import { useAuth } from "../context/AuthContext";
import AccessRestricted from "../components/AccessRestricted";
import RatingModal from "../components/RatingModal";

export default function BookingsPage() {
  const { user, isLoggedIn, loading: authLoading } = useAuth();
  const [searchParams] = useSearchParams();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [justBooked, setJustBooked] = useState(searchParams.get("booked") === "true");
  const [refundAlert, setRefundAlert] = useState(null);
  const [ratingTargetHome, setRatingTargetHome] = useState(null);

  // Booking ID clipboard copy state
  const [copiedId, setCopiedId] = useState(null);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await bookingService.getBookings();
      setBookings(data.bookings || []);
    } catch (err) {
      console.error("Error fetching bookings:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && isLoggedIn && user && user.userType === "guest") {
      const sessionId = searchParams.get("session_id");
      if (sessionId) {
        bookingService.verifySession(sessionId).finally(() => {
          fetchBookings();
        });
      } else {
        fetchBookings();
      }
    }
  }, [authLoading, isLoggedIn, user, fetchBookings, searchParams]);

  const handleCopyBookingId = (ref) => {
    if (!ref) return;
    navigator.clipboard.writeText(ref);
    setCopiedId(ref);
    setTimeout(() => {
      setCopiedId((prev) => (prev === ref ? null : prev));
    }, 2500);
  };

  const handleCancelBooking = async (bookingId, homeTitle, amount, arrivalDateStr) => {
    if (!window.confirm(`Are you sure you want to cancel your reservation for "${homeTitle}"?\n\nBecause your cancellation is before the arrival date (${arrivalDateStr}), you are eligible for a 100% full refund of $${amount}.`)) {
      return;
    }
    try {
      const res = await bookingService.cancelBooking(bookingId);
      if (res && res.success) {
        setRefundAlert(amount);
        // Immediately mutate in-place so THAT SAME CARD switches to Cancelled & Rebook
        setBookings((prev) =>
          prev.map((b) => {
            if (b._id === bookingId) {
              return {
                ...b,
                status: "Cancelled",
                refundStatus: "Full Refund Processed",
                refundAmount: amount,
                cancelledAt: new Date().toISOString()
              };
            }
            return b;
          })
        );
        fetchBookings();
      } else {
        alert(res?.error || "Failed to cancel booking");
      }
    } catch (err) {
      console.error("Error cancelling booking:", err);
      const errMsg = err.data?.error || err.message || "Failed to cancel booking";
      alert(errMsg);
    }
  };

  const handleRatingSuccess = (updatedHome) => {
    setBookings((prev) =>
      prev.map((b) => {
        if (b.home && (b.home._id === updatedHome._id || b.home._id === updatedHome.id)) {
          return {
            ...b,
            home: {
              ...b.home,
              rating: updatedHome.rating,
              ratingsCount: updatedHome.ratingsCount
            }
          };
        }
        return b;
      })
    );
    setRatingTargetHome(null);
  };

  // One primary card per unique stay:
  // - Confirmed booking takes precedence.
  // - When a stay is cancelled, THAT SAME CARD shows "Cancelled" with the "Rebook" button.
  // - When rebooked, THAT SAME CARD returns to "Confirmed" with the "Cancel" button.
  // - Prevents redundant/duplicate cards from cluttering the trips grid.
  const displayBookings = useMemo(() => {
    const homeMap = new Map();

    for (const b of bookings) {
      if (!b.home) continue;
      const homeId = (b.home._id || b.home.id || b.home).toString();

      if (!homeMap.has(homeId)) {
        homeMap.set(homeId, b);
      } else {
        const existing = homeMap.get(homeId);
        // Priority 1: Confirmed takes precedence over Cancelled
        if (b.status === "Confirmed" && existing.status !== "Confirmed") {
          homeMap.set(homeId, b);
        } else if (b.status === "Confirmed" && existing.status === "Confirmed") {
          // Both confirmed: pick the newer one
          const curTime = new Date(b.createdAt || 0).getTime();
          const existTime = new Date(existing.createdAt || 0).getTime();
          if (curTime > existTime) {
            homeMap.set(homeId, b);
          }
        } else if (b.status !== "Confirmed" && existing.status !== "Confirmed") {
          // Both cancelled: pick the newer one
          const curTime = new Date(b.createdAt || 0).getTime();
          const existTime = new Date(existing.createdAt || 0).getTime();
          if (curTime > existTime) {
            homeMap.set(homeId, b);
          }
        }
      }
    }

    return Array.from(homeMap.values());
  }, [bookings]);

  // If auth state is still resolving from backend session, show loading spinner:
  if (authLoading) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <i className="fa-solid fa-circle-notch fa-spin text-5xl text-rose-500"></i>
      </div>
    );
  }

  // If user is not logged in, prompt to log in:
  if (!isLoggedIn || !user) {
    return (
      <AccessRestricted
        title="Sign in to view your trips"
        subtitle="You need to be signed in with a Guest account to view your confirmed bookings, reservation receipts, and travel schedule."
        badge="Sign In Required"
        mode="auth"
        primaryText="Log In"
        primaryTo="/login"
        secondaryText="Create Account"
        secondaryTo="/signup"
      />
    );
  }

  // If superadmin tries to access guest trips:
  if (user.userType === "superadmin") {
    return (
      <AccessRestricted
        title="Travel Trips & Bookings is restricted for Super Admin"
        subtitle="Super Administrator accounts cannot create personal travel reservations or itineraries. You can supervise, monitor, and cancel all platform reservations in the Super Admin Console."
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

  // If host account tries to access guest trips:
  if (user.userType === "host") {
    return (
      <AccessRestricted
        title="This page is not accessible for you"
        subtitle="Host accounts cannot access guest travel trips and itineraries. You can view all upcoming guest reservations and booked stays in your Host Dashboard."
        badge="Access Restricted · Host Account"
        mode="guest"
        primaryText="Go to Host Dashboard"
        primaryTo="/host/host-home-list"
        secondaryText="Explore All Stays"
        secondaryTo="/home-list"
      />
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <i className="fa-solid fa-circle-notch fa-spin text-5xl text-rose-500"></i>
      </div>
    );
  }

  return (
    <main className="airbnb-main-container">
      {/* Header Bar */}
      <div className="section-header-bar flex-wrap gap-4">
        <div>
          <div className="trips-tag-pill">
            <i className="fa-solid fa-suitcase-rolling"></i>
            <span>Travel Itineraries & Reservations</span>
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
            <i className="fa-solid fa-suitcase text-rose-500"></i>
            Your Trips & Stays
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Review upcoming check-in details, view property addresses, copy your Booking ID, and manage your stays.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <Link to="/home-list" className="btn-explore-stays">
            <i className="fa-solid fa-compass text-rose-500"></i> Explore More Homes
          </Link>
        </div>
      </div>

      {/* Just Booked Alert */}
      {justBooked && (
        <div
          style={{
            marginBottom: "28px",
            padding: "20px 24px",
            borderRadius: "20px",
            background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)",
            border: "1.5px solid #A7F3D0",
            boxShadow: "0 4px 16px rgba(16, 185, 129, 0.12)",
            display: "flex",
            flexDirection: "column",
            gap: "14px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <div
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "12px",
                  background: "#10B981",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1.3rem",
                  flexShrink: 0
                }}
              >
                <i className="fa-solid fa-check"></i>
              </div>
              <div>
                <h4 style={{ fontSize: "1.02rem", fontWeight: 800, color: "#065F46", margin: "0 0 2px" }}>
                  Reservation Confirmed &amp; Calendar Locked!
                </h4>
                <p style={{ fontSize: "0.85rem", color: "#047857", margin: 0 }}>
                  Your stay is officially secured. Other travelers cannot book these dates.
                </p>
              </div>
            </div>
            <span style={{ fontSize: "0.76rem", fontWeight: 800, background: "#FFFFFF", color: "#065F46", padding: "6px 14px", borderRadius: "9999px", border: "1px solid #A7F3D0", display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <i className="fa-solid fa-shield-halved text-emerald-600"></i> AirCover Protected
            </span>
          </div>

          {displayBookings.length > 0 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "12px",
                background: "#FFFFFF",
                padding: "12px 18px",
                borderRadius: "14px",
                border: "1px solid #A7F3D0"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#334155" }}>
                  Your Official Booking ID:
                </span>
                <span
                  style={{
                    fontFamily: "monospace",
                    fontWeight: 800,
                    fontSize: "1.05rem",
                    color: "#065F46",
                    background: "#ECFDF5",
                    padding: "4px 10px",
                    borderRadius: "8px",
                    border: "1.5px solid #6EE7B7",
                    letterSpacing: "0.5px"
                  }}
                >
                  #{displayBookings[0]._id.toString().slice(-8).toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyBookingId(`#${displayBookings[0]._id.toString().slice(-8).toUpperCase()}`)}
                  style={{
                    background: copiedId === `#${displayBookings[0]._id.toString().slice(-8).toUpperCase()}` ? "#ECFDF5" : "#F8FAFC",
                    border: `1px solid ${copiedId === `#${displayBookings[0]._id.toString().slice(-8).toUpperCase()}` ? "#10B981" : "#CBD5E1"}`,
                    borderRadius: "8px",
                    padding: "5px 10px",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    color: copiedId === `#${displayBookings[0]._id.toString().slice(-8).toUpperCase()}` ? "#059669" : "#334155",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px"
                  }}
                >
                  {copiedId === `#${displayBookings[0]._id.toString().slice(-8).toUpperCase()}` ? (
                    <>
                      <i className="fa-solid fa-check text-emerald-600"></i> Copied ID!
                    </>
                  ) : (
                    <>
                      <i className="fa-regular fa-copy"></i> Copy Booking ID
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Just Cancelled Alert */}
      {refundAlert && (
        <div style={{ marginBottom: "28px", padding: "16px 20px", borderRadius: "18px", background: "#FFF1F2", border: "1.5px solid #FECDD3", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "14px", boxShadow: "0 2px 10px rgba(225,29,72,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: "#FFE4E6", color: "#E11D48", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.3rem", flexShrink: 0 }}>
              <i className="fa-solid fa-arrow-rotate-left"></i>
            </div>
            <div>
              <h4 style={{ fontSize: "0.98rem", fontWeight: 800, color: "#9F1239", margin: "0 0 2px" }}>
                Reservation Cancelled & 100% Refund Issued!
              </h4>
              <p style={{ fontSize: "0.84rem", color: "#BE123C", margin: 0 }}>
                Full refund of <strong>${refundAlert}</strong> has been returned to your original payment method. The property calendar has been unlocked and is now 100% available for other travelers.
              </p>
            </div>
          </div>
          <span style={{ fontSize: "0.75rem", fontWeight: 800, background: "#FFE4E6", color: "#9F1239", padding: "5px 14px", borderRadius: "9999px" }}>
            Refund Returned
          </span>
        </div>
      )}

      {/* Bookings List */}
      {displayBookings.length === 0 ? (
        <div className="trips-empty-box">
          <div className="trips-empty-icon">
            <i className="fa-solid fa-plane-departure"></i>
          </div>
          <h3 className="trips-empty-title">No trips booked... yet!</h3>
          <p className="trips-empty-desc">
            Time to dust off your bags and start planning your next great getaway. Search vacation flats, beachfront villas, and cozy cabins worldwide.
          </p>
          <Link
            to="/home-list"
            className="btn-card-reserve"
            style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "13px 28px", textDecoration: "none" }}
          >
            <i className="fa-solid fa-magnifying-glass"></i> Start Exploring Stays
          </Link>
        </div>
      ) : (
        <div className="trips-cards-grid">
          {displayBookings.map((booking) => {
            if (!booking.home) return null;
            const photoSrc = booking.home.photoUrl || (booking.home.photos && booking.home.photos[0]) || "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80";
            const sDate = new Date(booking.checkIn).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
            const eDate = new Date(booking.checkOut).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
            const nNights = booking.nights || Math.max(1, Math.round((new Date(booking.checkOut) - new Date(booking.checkIn)) / (1000 * 60 * 60 * 24)));
            const isCancelled = booking.status === "Cancelled";

            // Policy: Cancellation & refund are ONLY allowed strictly BEFORE the arrival date
            const now = new Date();
            now.setHours(0, 0, 0, 0);
            let isBeforeArrival = true;
            if (booking.checkIn) {
              const arrivalDate = new Date(booking.checkIn);
              arrivalDate.setHours(0, 0, 0, 0);
              isBeforeArrival = now < arrivalDate;
            }

            return (
              <div key={booking._id} className="trip-reservation-card">
                {/* Left: Thumbnail */}
                <div className="trip-card-thumb-wrap">
                  <img src={photoSrc} alt={booking.home.houseName} className="trip-card-thumb-img" />
                  <span className={`trip-badge-status ${isCancelled ? "cancelled" : ""}`}>
                    <i className={`fa-solid ${isCancelled ? "fa-circle-xmark" : "fa-circle-check"} text-[7px]`}></i>{" "}
                    {booking.status || "Confirmed"}
                  </span>
                  <span className="trip-badge-cat">
                    {booking.home.category || "Rental Flat"}
                  </span>
                </div>

                {/* Right: Content & Itinerary Details */}
                <div className="trip-card-content">
                  <div>
                    <div className="trip-meta-top" style={{ flexWrap: "wrap", gap: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                        <span
                          className="trip-ref-code"
                          style={{
                            fontFamily: "monospace",
                            letterSpacing: "0.5px",
                            fontWeight: 800,
                            color: "#0F172A",
                            background: "#F1F5F9",
                            border: "1px solid #CBD5E1",
                            padding: "3px 8px",
                            borderRadius: "6px",
                            fontSize: "0.82rem"
                          }}
                        >
                          #{booking._id.toString().slice(-8).toUpperCase()}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleCopyBookingId(`#${booking._id.toString().slice(-8).toUpperCase()}`)}
                          title="Copy Booking ID"
                          style={{
                            background: copiedId === `#${booking._id.toString().slice(-8).toUpperCase()}` ? "#ECFDF5" : "#F8FAFC",
                            border: `1px solid ${copiedId === `#${booking._id.toString().slice(-8).toUpperCase()}` ? "#10B981" : "#E2E8F0"}`,
                            color: copiedId === `#${booking._id.toString().slice(-8).toUpperCase()}` ? "#059669" : "#64748B",
                            padding: "3px 7px",
                            borderRadius: "6px",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "3px"
                          }}
                        >
                          {copiedId === `#${booking._id.toString().slice(-8).toUpperCase()}` ? (
                            <>
                              <i className="fa-solid fa-check text-emerald-600"></i> Copied
                            </>
                          ) : (
                            <>
                              <i className="fa-regular fa-copy"></i> Copy ID
                            </>
                          )}
                        </button>

                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            color: "#059669",
                            background: "#ECFDF5",
                            border: "1px solid #A7F3D0",
                            padding: "2px 7px",
                            borderRadius: "6px",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "3px"
                          }}
                        >
                          <i className="fa-solid fa-shield-halved text-emerald-600"></i> AirCover
                        </span>
                      </div>

                      <span>
                        <i className="fa-solid fa-star text-amber-500 text-xs"></i>{" "}
                        {booking.home.rating ? Number(booking.home.rating).toFixed(2) : "5.00"}
                      </span>
                    </div>

                    <h3 className="trip-card-title" title={booking.home.houseName}>
                      {booking.home.houseName}
                    </h3>

                    <p className="trip-card-loc">
                      <i className="fa-solid fa-location-dot text-rose-500"></i>
                      <span>{booking.home.location}</span>
                    </p>

                    {/* Clean 2-Column Itinerary Box */}
                    <div className="trip-itinerary-box">
                      <div className="trip-date-cell">
                        <span className="trip-date-label">Check-in</span>
                        <span className="trip-date-val">{sDate}</span>
                      </div>
                      <div className="trip-date-cell">
                        <span className="trip-date-label">Checkout</span>
                        <span className="trip-date-val">{eDate}</span>
                      </div>
                    </div>

                    <div className="trip-specs-row">
                      <span><i className="fa-solid fa-moon text-rose-500 mr-1"></i> {nNights} {nNights === 1 ? 'night' : 'nights'}</span>
                      <span>&bull;</span>
                      <span><i className="fa-solid fa-user-group text-gray-500 mr-1"></i> {booking.guests || 2} guests</span>
                    </div>
                  </div>

                  {/* Footer & Actions */}
                  <div className="trip-card-footer">
                    <div className="trip-price-wrap">
                      {isCancelled ? (
                        <>
                          <span className="trip-price-label">Refund Processed</span>
                          <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                            <span style={{ fontSize: "0.9rem", color: "#9CA3AF", textDecoration: "line-through" }}>
                              ${booking.totalPrice}
                            </span>
                            <span style={{ fontSize: "1.15rem", fontWeight: 800, color: "#059669" }}>
                              ${booking.refundAmount || booking.totalPrice} Refunded
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <span className="trip-price-label">Total Paid</span>
                            <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#047857", background: "#ECFDF5", padding: "2px 7px", borderRadius: "4px", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                              <i className="fa-solid fa-circle-check text-[10px] text-emerald-600"></i> Paid
                            </span>
                          </div>
                          <span className="trip-price-val">${booking.totalPrice}</span>
                          {booking.guestFee ? (
                            <span style={{ fontSize: "0.74rem", color: "#64748B", display: "block" }}>
                              ${booking.basePrice} stay + ${booking.guestFee} fee (14%)
                            </span>
                          ) : null}

                          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "4px" }}>
                            <div className="card-badge-chip" style={{ padding: "2px 6px", fontSize: "0.72rem" }}>
                              <i className={`card-brand-icon ${(booking.cardBrand || "Visa").toLowerCase() === "mastercard" ? "fa-brands fa-cc-mastercard text-orange-600" : "fa-brands fa-cc-visa text-blue-600"}`}></i>
                              <span className="card-last4">&bull;&bull;&bull;&bull; {booking.cardLast4 || "4242"}</span>
                            </div>

                            {(booking.stripeDashboardUrl || booking.stripeReceiptUrl) && (
                              <a
                                href={booking.stripeDashboardUrl || booking.stripeReceiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-stripe-portal"
                                style={{ padding: "3px 8px", fontSize: "0.7rem", background: "#F1F5F9", color: "#334155", borderColor: "#CBD5E1" }}
                                title="View transaction receipt"
                              >
                                <i className="fa-solid fa-receipt text-slate-500 mr-1"></i> Receipt ↗
                              </a>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    <div className="trip-actions-cluster">
                      <Link to={`/home/${booking.home._id}`} className="btn-trip-view" title="View Property Listing">
                        <i className="fa-solid fa-eye"></i> View
                      </Link>

                      <Link to={`/reserve/${booking.home._id}`} className="btn-trip-reserve" title="Check Availability Calendar">
                        <i className="fa-regular fa-calendar-days"></i> Dates
                      </Link>

                      <button
                        type="button"
                        className="btn-trip-rate"
                        onClick={() => setRatingTargetHome(booking.home)}
                        title="Rate this property & leave a review"
                      >
                        <i className="fa-solid fa-star text-amber-500"></i> Rate
                      </button>

                      {isCancelled ? (
                        <Link
                          to={`/reserve/${booking.home._id}`}
                          className="btn-trip-reserve"
                          style={{ background: "#ECFDF5", borderColor: "#A7F3D0", color: "#059669" }}
                          title="Rebook These Dates"
                        >
                          <i className="fa-solid fa-arrow-rotate-right text-xs"></i> Rebook
                        </Link>
                      ) : isBeforeArrival ? (
                        <button
                          type="button"
                          className="btn-trip-cancel"
                          onClick={() => handleCancelBooking(booking._id, booking.home.houseName, booking.totalPrice, sDate)}
                          title={`Cancel Reservation & Get 100% Refund (Eligible until arrival on ${sDate})`}
                        >
                          Cancel
                        </button>
                      ) : (
                        <span
                          className="btn-trip-cancel-locked"
                          title={`This reservation has reached or passed its arrival date (${sDate}). Cancellations and refunds are only permitted before the arrival date.`}
                        >
                          <i className="fa-solid fa-lock text-[10px]"></i> Non-cancellable
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rating Modal */}
      <RatingModal
        isOpen={Boolean(ratingTargetHome)}
        home={ratingTargetHome}
        onClose={() => setRatingTargetHome(null)}
        onSuccess={handleRatingSuccess}
      />

    </main>
  );
}
