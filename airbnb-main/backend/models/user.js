const { default: mongoose } = require("mongoose");

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'First name is required']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: [true, 'Password is required']
  },
  userType: {
    type: String,
    enum: ['guest', 'host', 'superadmin'],
    default: 'guest'
  },
  profilePic: {
    type: String,
    default: ''
  },
  isBanned: {
    type: Boolean,
    default: false
  },
  bannedReason: {
    type: String,
    default: 'Account banned by Super Admin'
  },
  bannedAt: {
    type: Date
  },
  // Stripe Connect Account ID for hosts
  stripeAccountId: {
    type: String,
    default: ""
  },
  stripeAccountStatus: {
    type: String,
    enum: ["not_connected", "pending", "active"],
    default: "not_connected"
  },
  favourites: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Home'
  }],
  bookings: [{
    home: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Home'
    },
    checkIn: { type: String, default: 'Tomorrow' },
    checkOut: { type: String, default: '5 days later' },
    guests: { type: Number, default: 2 },
    totalPrice: { type: Number },
    basePrice: { type: Number, default: 0 },
    guestFee: { type: Number, default: 0 },
    hostFee: { type: Number, default: 0 },
    hostPayout: { type: Number, default: 0 },
    platformFee: { type: Number, default: 0 },
    stripePaymentIntentId: { type: String, default: "" },
    bookedAt: { type: Date, default: Date.now },
    status: { type: String, default: 'Confirmed' },
    refundStatus: { type: String, default: 'None' },
    refundAmount: { type: Number, default: 0 },
    cancelledAt: { type: Date }
  }]
});

module.exports = mongoose.model('User', userSchema);
