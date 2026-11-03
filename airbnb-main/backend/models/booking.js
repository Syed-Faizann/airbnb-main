const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema({
  home: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Home",
    required: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  guestName: {
    type: String,
    default: "Guest Traveler"
  },
  guestEmail: {
    type: String,
    default: "guest@airbnb.com"
  },
  checkIn: {
    type: Date,
    required: true
  },
  checkOut: {
    type: Date,
    required: true
  },
  nights: {
    type: Number,
    required: true,
    default: 1
  },
  guests: {
    type: Number,
    default: 2
  },
  pricePerNight: {
    type: Number,
    required: true
  },
  totalPrice: {
    type: Number,
    required: true
  },
  // Airbnb Financial Split Logic:
  // Base: nightlyPrice * nights (e.g. $100 * 3 = $300)
  basePrice: {
    type: Number,
    default: 0
  },
  // Guest Service Fee (14% of base price, e.g. $42)
  guestFee: {
    type: Number,
    default: 0
  },
  // Host Service Fee (3% of base price, e.g. $9)
  hostFee: {
    type: Number,
    default: 0
  },
  // Host Payout (Base - 3% host fee, e.g. $291)
  hostPayout: {
    type: Number,
    default: 0
  },
  // Super Admin / Airbnb Earns (Guest fee + Host fee = 17%, e.g. $42 + $9 = $51)
  platformFee: {
    type: Number,
    default: 0
  },
  // Stripe Connect & Payment Portal Tracking:
  paymentMethod: {
    type: String,
    default: "Stripe Connect"
  },
  paymentStatus: {
    type: String,
    enum: ["Paid", "Pending", "Refunded"],
    default: "Paid"
  },
  cardBrand: {
    type: String,
    default: "Visa"
  },
  cardLast4: {
    type: String,
    default: "4242"
  },
  cardExpMonth: {
    type: Number,
    default: 12
  },
  cardExpYear: {
    type: Number,
    default: 2028
  },
  stripePaymentIntentId: {
    type: String,
    default: ""
  },
  stripeSessionId: {
    type: String,
    default: ""
  },
  stripeTransferId: {
    type: String,
    default: ""
  },
  stripeReceiptUrl: {
    type: String,
    default: ""
  },
  stripeDashboardUrl: {
    type: String,
    default: ""
  },
  stripeTransferStatus: {
    type: String,
    enum: ["Transferred to Host", "Platform Retained (Pending Onboarding)", "Refund Reversed"],
    default: "Transferred to Host"
  },
  status: {
    type: String,
    enum: ["Confirmed", "Cancelled"],
    default: "Confirmed"
  },
  refundStatus: {
    type: String,
    enum: ["None", "Full Refund Processed", "No Refund Eligible"],
    default: "None"
  },
  refundAmount: {
    type: Number,
    default: 0
  },
  cancelledAt: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Fast conflict querying
bookingSchema.index({ home: 1, checkIn: 1, checkOut: 1, status: 1 });

module.exports = mongoose.model("Booking", bookingSchema);
