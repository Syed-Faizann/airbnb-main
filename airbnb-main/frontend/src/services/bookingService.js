import api from "./api";

export const bookingService = {
  // Get checkout/reservation screen data for a home
  getReserveData: (homeId, params = {}) => {
    const query = new URLSearchParams();
    if (params.checkIn) query.append("checkIn", params.checkIn);
    if (params.checkOut) query.append("checkOut", params.checkOut);
    if (params.guests) query.append("guests", params.guests);

    const queryString = query.toString();
    return api.get(queryString ? `/reserve/${homeId}?${queryString}` : `/reserve/${homeId}`);
  },

  // Create Stripe Checkout Session with full StayNest split
  createCheckoutSession: (payload) => {
    return api.post("/bookings/create-checkout-session", payload);
  },

  // Verify and finalize booking after Stripe redirect
  verifySession: (sessionId, extraParams = {}) => {
    const query = new URLSearchParams({ sessionId });
    if (extraParams.homeId) query.append("homeId", extraParams.homeId);
    if (extraParams.checkIn) query.append("checkIn", extraParams.checkIn);
    if (extraParams.checkOut) query.append("checkOut", extraParams.checkOut);
    if (extraParams.guests) query.append("guests", extraParams.guests);
    if (extraParams.cardBrand) query.append("cardBrand", extraParams.cardBrand);
    if (extraParams.cardLast4) query.append("cardLast4", extraParams.cardLast4);
    if (extraParams.cardExpMonth) query.append("cardExpMonth", extraParams.cardExpMonth);
    if (extraParams.cardExpYear) query.append("cardExpYear", extraParams.cardExpYear);
    return api.get(`/bookings/verify-session?${query.toString()}`);
  },

  // Book / reserve a home directly with full payment details
  bookHome: (homeIdOrPayload, maybePayload) => {
    if (typeof homeIdOrPayload === "object" && homeIdOrPayload !== null) {
      const homeId = homeIdOrPayload.homeId || homeIdOrPayload.home;
      return api.post(`/bookings/book/${homeId}`, homeIdOrPayload);
    }
    return api.post(`/bookings/book/${homeIdOrPayload}`, maybePayload || {});
  },

  createBooking: (payload) => {
    const homeId = payload.homeId || payload.home;
    return api.post(`/bookings/book/${homeId}`, payload);
  },

  // Get user's booked trips and itineraries
  getBookings: () => api.get("/bookings"),

  // Cancel an existing booking with Stripe refund
  cancelBooking: (bookingId) => api.post(`/bookings/cancel/${bookingId}`, {})
};

export default bookingService;
