const Home = require("../models/home");
const User = require("../models/user");
const Booking = require("../models/booking");
const { calculateSplit, createCheckoutSession, processRefund } = require("../lib/stripeService");

const isJson = (req) => Boolean(
  req.originalUrl?.startsWith("/api") ||
  req.xhr ||
  req.headers.accept?.includes("application/json") ||
  req.is("json") ||
  req.query.json === "true"
);

// Demo sample stays removed per user request
const SAMPLE_HOMES = [];

// Helper: Get user's favourites list IDs
async function getUserFavIds(userId) {
  if (!userId) return [];
  try {
    const user = await User.findById(userId);
    return user && user.favourites ? user.favourites.map(id => id.toString()) : [];
  } catch (err) {
    return [];
  }
}

// Helper: Escape special regex characters to prevent regex crashes
function escapeRegex(text) {
  return String(text || "").replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
}

// 1. GET INDEX / HOMEPAGE
exports.getIndex = async (req, res, next) => {
  try {
    const activeCategory = (req.query.category || "All").trim();
    const searchQuery = (req.query.search || "").trim();
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;

    let filter = {
      isBanned: { $ne: true }
    };

    if (activeCategory && activeCategory !== "All") {
      filter.category = { $regex: new RegExp(`^${escapeRegex(activeCategory)}$`, "i") };
    }

    if (searchQuery) {
      const escaped = escapeRegex(searchQuery);
      filter.$or = [
        { houseName: { $regex: escaped, $options: "i" } },
        { location: { $regex: escaped, $options: "i" } },
        { category: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
        { hostName: { $regex: escaped, $options: "i" } }
      ];
    }

    if (maxPrice && !isNaN(maxPrice) && maxPrice > 0) {
      filter.price = { $lte: maxPrice };
    }

    let registerHomes = await Home.find(filter).sort({ createdAt: -1 });

    const userId = req.session.user ? req.session.user._id : null;
    const favIds = await getUserFavIds(userId);

    if (isJson(req)) {
      return res.json({
        registerHomes,
        favIds,
        activeCategory,
        searchQuery,
        maxPrice: maxPrice || "",
        isLoggedIn: Boolean(req.isLoggedIn),
        user: req.session.user || null
      });
    }

    res.render("store/index", {
      registerHomes,
      pageTitle: "StayNest | Vacation Rentals, Cabins, Beach Flats & More",
      currentPage: "index",
      isLoggedIn: req.isLoggedIn,
      user: req.session.user,
      favIds,
      activeCategory,
      searchQuery,
      maxPrice: maxPrice || ""
    });
  } catch (err) {
    console.error("Error in getIndex:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, error: err.message });
    }
    res.redirect("/home-list");
  }
};

// 2. GET ALL HOMES / HOME-LIST
exports.getHomes = async (req, res, next) => {
  try {
    const activeCategory = (req.query.category || "All").trim();
    const searchQuery = (req.query.search || "").trim();
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;

    let filter = {
      isBanned: { $ne: true }
    };

    if (activeCategory && activeCategory !== "All") {
      filter.category = { $regex: new RegExp(`^${escapeRegex(activeCategory)}$`, "i") };
    }

    if (searchQuery) {
      const escaped = escapeRegex(searchQuery);
      filter.$or = [
        { houseName: { $regex: escaped, $options: "i" } },
        { location: { $regex: escaped, $options: "i" } },
        { category: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
        { hostName: { $regex: escaped, $options: "i" } }
      ];
    }

    if (maxPrice && !isNaN(maxPrice) && maxPrice > 0) {
      filter.price = { $lte: maxPrice };
    }

    const registerHomes = await Home.find(filter).sort({ createdAt: -1 });
    const userId = req.session.user ? req.session.user._id : null;
    const favIds = await getUserFavIds(userId);

    if (isJson(req)) {
      return res.json({
        registerHomes,
        favIds,
        activeCategory,
        searchQuery,
        maxPrice: maxPrice || "",
        isLoggedIn: Boolean(req.isLoggedIn),
        user: req.session.user || null
      });
    }

    res.render("store/home-list", {
      registerHomes,
      pageTitle: "Explore Homes & Flats | StayNest",
      currentPage: "home",
      isLoggedIn: req.isLoggedIn,
      user: req.session.user,
      favIds,
      activeCategory,
      searchQuery
    });
  } catch (err) {
    console.error("Error in getHomes:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, error: err.message });
    }
    res.redirect("/");
  }
};

// 3. GET HOME DETAILS
exports.getHomeDetails = async (req, res, next) => {
  try {
    const homeId = req.params.homeId;
    const home = await Home.findById(homeId);
    if (!home) {
      if (isJson(req)) {
        return res.status(404).json({ success: false, message: "Listing not found" });
      }
      return res.redirect("/home-list");
    }

    const userId = req.session.user ? req.session.user._id : null;
    const favIds = await getUserFavIds(userId);
    const isFav = favIds.includes(home._id.toString());
    const homeHostId = home.host ? home.host.toString() : null;
    const isOwner = Boolean(userId && homeHostId && homeHostId === userId.toString());

    // Fetch confirmed upcoming bookings for this home to show availability
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const existingBookings = await Booking.find({
      home: home._id,
      status: "Confirmed",
      checkOut: { $gte: today }
    }).sort({ checkIn: 1 });

    if (isJson(req)) {
      return res.json({
        home,
        existingBookings,
        isFav,
        isOwner,
        user: req.session.user || null,
        isLoggedIn: Boolean(req.isLoggedIn),
        error: req.query.error || null
      });
    }

    res.render("store/home-details", {
      home,
      existingBookings,
      pageTitle: `${home.houseName} | StayNest`,
      currentPage: "home",
      isLoggedIn: req.isLoggedIn,
      user: req.session.user,
      isFav,
      isOwner,
      error: req.query.error || null
    });
  } catch (err) {
    console.error("Error in getHomeDetails:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, error: err.message });
    }
    res.redirect("/home-list");
  }
};

// 3B. GET DEDICATED RESERVATION / AVAILABILITY PAGE
exports.getReserveHome = async (req, res, next) => {
  try {
    const homeId = req.params.homeId;
    const home = await Home.findById(homeId);
    if (!home) {
      if (isJson(req)) {
        return res.status(404).json({ success: false, message: "Listing not found" });
      }
      return res.redirect("/home-list");
    }

    // Host accounts cannot reserve properties
    const currentUserId = req.session.user ? req.session.user._id.toString() : null;
    const homeHostId = home.host ? home.host.toString() : null;
    const isOwner = Boolean(currentUserId && homeHostId && homeHostId === currentUserId);

    if (home.isBanned) {
      const msg = "This house has been banned by Super Admin and cannot be booked.";
      if (isJson(req)) {
        return res.status(403).json({ success: false, error: msg, isBanned: true });
      }
      return res.redirect(`/home/${homeId}?error=${encodeURIComponent(msg)}`);
    }

    if (req.session.user && req.session.user.userType === 'host') {
      const msg = isOwner
        ? "You are the host of this home. Hosts cannot reserve their own property listings."
        : "This page is not accessible for you. Host accounts cannot reserve property stays.";
      if (isJson(req)) {
        return res.status(403).json({ success: false, error: msg, isHostRestricted: true });
      }
      return res.redirect(`/home/${homeId}?error=${encodeURIComponent(msg)}`);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const existingBookings = await Booking.find({
      home: home._id,
      status: "Confirmed",
      checkOut: { $gte: today }
    }).sort({ checkIn: 1 });

    if (isJson(req)) {
      return res.json({
        home,
        existingBookings,
        isOwner: false,
        user: req.session.user || null,
        isLoggedIn: Boolean(req.isLoggedIn),
        error: req.query.error || null,
        preCheckIn: req.query.checkIn || "",
        preCheckOut: req.query.checkOut || "",
        preGuests: req.query.guests || "2"
      });
    }

    res.render("store/reserve", {
      home,
      existingBookings,
      pageTitle: `Reserve ${home.houseName} | StayNest`,
      currentPage: "home",
      isLoggedIn: req.isLoggedIn,
      user: req.session.user,
      isOwner: false,
      error: req.query.error || null,
      preCheckIn: req.query.checkIn || "",
      preCheckOut: req.query.checkOut || "",
      preGuests: req.query.guests || "2"
    });
  } catch (err) {
    console.error("Error in getReserveHome:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, error: err.message });
    }
    res.redirect("/home-list");
  }
};

// 4. GET WISHLISTS / FAVOURITES
exports.getFavouriteList = async (req, res, next) => {
  try {
    if (!req.session.user) {
      if (isJson(req)) {
        return res.status(401).json({ success: false, error: "Please log in to view wishlists." });
      }
      return res.redirect("/login");
    }
    // Host accounts do not have guest wishlists
    if (req.session.user.userType === 'host') {
      if (isJson(req)) {
        return res.status(403).json({ success: false, error: "Host accounts do not have guest wishlists." });
      }
      return res.redirect("/host/host-home-list");
    }
    const userId = req.session.user._id;
    const user = await User.findById(userId).populate("favourites");
    const favHomes = (user && user.favourites) ? user.favourites : [];

    if (isJson(req)) {
      return res.json({
        registerHomes: favHomes,
        user: req.session.user,
        isLoggedIn: Boolean(req.isLoggedIn)
      });
    }

    res.render("store/favourite-list", {
      registerHomes: favHomes,
      pageTitle: "Your Wishlists | StayNest",
      currentPage: "favourite",
      isLoggedIn: req.isLoggedIn,
      user: req.session.user
    });
  } catch (err) {
    console.error("Error in getFavouriteList:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, error: err.message });
    }
    res.redirect("/");
  }
};

// 5. POST ADD TO FAVOURITE
exports.postFavouriteList = async (req, res, next) => {
  try {
    if (!req.session.user) {
      if (isJson(req)) {
        return res.status(401).json({ success: false, error: "Please log in to save to wishlist." });
      }
      return res.redirect("/login");
    }
    if (req.session.user.userType === 'host') {
      if (isJson(req)) {
        return res.status(403).json({ success: false, error: "Host accounts cannot save wishlists." });
      }
      return res.redirect("/host/host-home-list");
    }
    const homeId = req.body.id || req.body.homeId;
    const userId = req.session.user._id;
    const user = await User.findById(userId);

    if (user && !user.favourites.includes(homeId)) {
      user.favourites.push(homeId);
      await user.save();
    }

    if (isJson(req)) {
      return res.json({ success: true, message: "Added to wishlist", favourites: user ? user.favourites : [] });
    }

    const redirectUrl = req.headers.referer || "/favourite-list";
    res.redirect(redirectUrl);
  } catch (err) {
    console.error("Error in postFavouriteList:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, error: err.message });
    }
    res.redirect("/favourite-list");
  }
};

// 6. POST REMOVE FROM FAVOURITE
exports.postRemoveFromFavourite = async (req, res, next) => {
  try {
    if (!req.session.user) {
      if (isJson(req)) {
        return res.status(401).json({ success: false, error: "Please log in." });
      }
      return res.redirect("/login");
    }
    if (req.session.user.userType === 'host') {
      if (isJson(req)) {
        return res.status(403).json({ success: false, error: "Host accounts do not have wishlists." });
      }
      return res.redirect("/host/host-home-list");
    }
    const homeId = req.params.homeId || req.body.homeId;
    const userId = req.session.user._id;
    const user = await User.findById(userId);

    if (user) {
      user.favourites = user.favourites.filter(fav => fav.toString() !== homeId);
      await user.save();
    }

    if (isJson(req)) {
      return res.json({ success: true, message: "Removed from wishlist", favourites: user ? user.favourites : [] });
    }

    const redirectUrl = req.headers.referer || "/favourite-list";
    res.redirect(redirectUrl);
  } catch (err) {
    console.error("Error in postRemoveFromFavourite:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, error: err.message });
    }
    res.redirect("/favourite-list");
  }
};

// 7. GET BOOKINGS / TRIPS
exports.getBookings = async (req, res, next) => {
  try {
    if (!req.session.user) {
      if (isJson(req)) {
        return res.status(401).json({ success: false, error: "Please log in to view your trips." });
      }
      return res.redirect("/login");
    }
    // Host accounts manage their reservations in Host Dashboard
    if (req.session.user.userType === 'host') {
      if (isJson(req)) {
        return res.status(403).json({ success: false, error: "Host accounts manage reservations in Host Dashboard." });
      }
      return res.redirect("/host/host-home-list");
    }
    const userId = req.session.user._id;
    // Prefer central Booking collection which contains complete Stripe transaction and card details
    let centralBookings = await Booking.find({ user: userId }).populate("home").sort({ createdAt: -1 }).lean();
    let bookings = centralBookings && centralBookings.length > 0 ? centralBookings.filter(b => b.home) : [];

    if (bookings.length === 0) {
      const user = await User.findById(userId).populate("bookings.home");
      bookings = (user && user.bookings) ? user.bookings.filter(b => b.home) : [];
    }

    if (isJson(req)) {
      return res.json({
        bookings,
        user: req.session.user,
        isLoggedIn: Boolean(req.isLoggedIn),
        justBooked: req.query.success === "true",
        justCancelled: req.query.cancelled === "true",
        refunded: req.query.refunded === "true",
        refundAmount: req.query.amount || "0",
        checkInDate: req.query.checkIn || ""
      });
    }

    res.render("store/bookings", {
      bookings,
      pageTitle: "Your Trips & Reservations | StayNest",
      currentPage: "bookings",
      isLoggedIn: req.isLoggedIn,
      user: req.session.user,
      justBooked: req.query.success === "true",
      justCancelled: req.query.cancelled === "true",
      refunded: req.query.refunded === "true",
      refundAmount: req.query.amount || "0",
      checkInDate: req.query.checkIn || ""
    });
  } catch (err) {
    console.error("Error in getBookings:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, error: err.message });
    }
    res.redirect("/");
  }
};

// 8. POST BOOK / RESERVE A HOME (With Overlap Conflict Validation)
exports.postBookHome = async (req, res, next) => {
  try {
    if (!req.session.user) {
      if (isJson(req)) {
        return res.status(401).json({ success: false, error: "Please log in to reserve this home." });
      }
      return res.redirect("/login");
    }
    const homeId = req.params.homeId;
    const {
      checkIn,
      checkOut,
      guests,
      cardNumber,
      cardholderName,
      cardBrand: passedBrand,
      cardLast4: passedLast4,
      cardExpMonth: passedMonth,
      cardExpYear: passedYear
    } = req.body;

    const home = await Home.findById(homeId);
    if (!home) {
      if (isJson(req)) {
        return res.status(404).json({ success: false, error: "Property not found." });
      }
      return res.redirect("/home-list");
    }

    // Host accounts cannot reserve properties
    const currentUserId = req.session.user ? req.session.user._id.toString() : null;
    const homeHostId = home.host ? home.host.toString() : null;
    const isOwner = Boolean(currentUserId && homeHostId && homeHostId === currentUserId);

    if (home.isBanned) {
      const msg = "This house has been banned by Super Admin and cannot be booked.";
      if (isJson(req)) {
        return res.status(403).json({ success: false, error: msg, isBanned: true });
      }
      return res.redirect(`/home/${homeId}?error=${encodeURIComponent(msg)}`);
    }

    if (req.session.user && req.session.user.userType === 'host') {
      const msg = isOwner
        ? "You are the host of this home. Hosts cannot reserve their own property listings."
        : "This page is not accessible for you. Host accounts cannot reserve property stays.";
      if (isJson(req)) {
        return res.status(403).json({ success: false, error: msg, isHostRestricted: true });
      }
      return res.redirect(`/home/${homeId}?error=${encodeURIComponent(msg)}`);
    }

    // Parse checkIn and checkOut
    let inDate = new Date(checkIn);
    let outDate = new Date(checkOut);

    // Fallback if empty or invalid
    if (isNaN(inDate.getTime()) || isNaN(outDate.getTime())) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      inDate = tomorrow;
      const fourDaysLater = new Date();
      fourDaysLater.setDate(fourDaysLater.getDate() + 4);
      outDate = fourDaysLater;
    }

    // Ensure checkout is after checkin
    if (outDate <= inDate) {
      const msg = "Checkout date must be after check-in date.";
      if (isJson(req)) {
        return res.status(400).json({ success: false, error: msg });
      }
      return res.redirect(`/reserve/${homeId}?error=${encodeURIComponent(msg)}`);
    }

    // Check for conflicting confirmed bookings for this home
    const conflict = await Booking.findOne({
      home: home._id,
      status: "Confirmed",
      checkIn: { $lt: outDate },
      checkOut: { $gt: inDate }
    });

    if (conflict) {
      const conflictStart = conflict.checkIn.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const conflictEnd = conflict.checkOut.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const msg = `This house is not available for your selected dates. It is already reserved from ${conflictStart} to ${conflictEnd}. Please choose different dates.`;
      if (isJson(req)) {
        return res.status(409).json({ success: false, error: msg });
      }
      return res.redirect(`/reserve/${homeId}?error=${encodeURIComponent(msg)}&checkIn=${encodeURIComponent(checkIn || '')}&checkOut=${encodeURIComponent(checkOut || '')}`);
    }

    const diffTime = outDate.getTime() - inDate.getTime();
    const nights = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));
    const maxAllowedGuests = Number(home.maxGuests) || 4;
    const guestCount = Number(guests) || 1;

    if (guestCount > maxAllowedGuests) {
      const msg = `This property accommodates a maximum of ${maxAllowedGuests} guests. You selected ${guestCount} guests.`;
      if (isJson(req)) {
        return res.status(400).json({ success: false, error: msg });
      }
      return res.redirect(`/home/${homeId}?error=${encodeURIComponent(msg)}`);
    }

    // Calculate StayNest Financial Split:
    // Nightly price: $100 × 3 nights = $300
    // Guest pays: $300 + 14% service fee ($42) = $342
    // Host receives: $300 − 3% ($9) = $291
    // StayNest (Super Admin) earns: $42 + $9 = $51 (17%)
    const split = calculateSplit(home.price, nights);
    const totalPrice = split.totalAmount;

    const userId = req.session.user._id;
    const user = await User.findById(userId);

    // 1. Extract & detect card details
    let cardBrand = passedBrand || "Visa";
    let cardLast4 = passedLast4 || "4242";
    let cardExpMonth = passedMonth ? Number(passedMonth) : 12;
    let cardExpYear = passedYear ? Number(passedYear) : 2028;

    if (cardNumber) {
      const cleanNum = String(cardNumber).replace(/\s+/g, "");
      if (cleanNum.length >= 4) {
        cardLast4 = cleanNum.slice(-4);
      }
      if (cleanNum.startsWith("4")) {
        cardBrand = "Visa";
      } else if (/^(5[1-5]|2[2-7])/.test(cleanNum)) {
        cardBrand = "Mastercard";
      } else if (/^3[47]/.test(cleanNum)) {
        cardBrand = "Amex";
      } else if (/^6011/.test(cleanNum)) {
        cardBrand = "Discover";
      }
    }

    // Try to record transaction on Stripe Portal if a valid key is provided
    const { getStripe } = require("../lib/stripeService");
    const stripe = getStripe();
    let directPi = `pi_test_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    let stripeDashboardUrl = `https://dashboard.stripe.com/test/payments/${directPi}`;

    if (stripe) {
      try {
        const intent = await stripe.paymentIntents.create({
          amount: Math.round(split.totalAmount * 100),
          currency: "usd",
          description: `Stay at ${home.houseName} (${nights} nights) - ${cardBrand} •••• ${cardLast4}`,
          payment_method_types: ["card"],
          metadata: {
            homeId: home._id.toString(),
            homeName: home.houseName,
            guestEmail: user ? user.email : "",
            cardBrand,
            cardLast4,
            basePrice: String(split.basePrice),
            guestFee: String(split.guestFee),
            hostPayout: String(split.hostPayout),
            platformFee: String(split.platformFee)
          }
        });
        if (intent && intent.id) {
          directPi = intent.id;
          stripeDashboardUrl = `https://dashboard.stripe.com/test/payments/${intent.id}`;
        }
      } catch (err) {
        console.warn("Stripe PaymentIntent notice (key invalid or test mode):", err.message);
      }
    }

    // 2. Create central Booking record
    const newBooking = new Booking({
      home: home._id,
      user: userId,
      guestName: user ? `${user.firstName} ${user.lastName}` : "Guest Traveler",
      guestEmail: user ? user.email : "guest@airbnb.com",
      checkIn: inDate,
      checkOut: outDate,
      nights,
      guests: guestCount,
      pricePerNight: home.price,
      totalPrice: split.totalAmount,
      basePrice: split.basePrice,
      guestFee: split.guestFee,
      hostFee: split.hostFee,
      hostPayout: split.hostPayout,
      platformFee: split.platformFee,
      paymentMethod: `${cardBrand} •••• ${cardLast4}`,
      paymentStatus: "Paid",
      cardBrand,
      cardLast4,
      cardExpMonth,
      cardExpYear,
      stripePaymentIntentId: directPi,
      stripeSessionId: `cs_test_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      stripeDashboardUrl,
      stripeTransferStatus: "Transferred to Host",
      status: "Confirmed",
      refundStatus: "None",
      refundAmount: 0
    });
    await newBooking.save();

    // 2. Synchronize with User's embedded bookings array (same _id for 1:1 mapping)
    if (user) {
      const inDateStr = inDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const outDateStr = outDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      user.bookings.unshift({
        _id: newBooking._id,
        home: home._id,
        checkIn: inDateStr,
        checkOut: outDateStr,
        guests: guestCount,
        totalPrice: split.totalAmount,
        basePrice: split.basePrice,
        guestFee: split.guestFee,
        hostFee: split.hostFee,
        hostPayout: split.hostPayout,
        platformFee: split.platformFee,
        status: "Confirmed",
        refundStatus: "None",
        refundAmount: 0,
        bookedAt: new Date()
      });
      await user.save();
    }

    if (isJson(req)) {
      return res.json({ success: true, message: "Booking confirmed successfully", booking: newBooking });
    }

    res.redirect("/bookings?success=true");
  } catch (err) {
    console.error("Error in postBookHome:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, error: err.message });
    }
    res.redirect(`/home/${req.params.homeId}`);
  }
};

// 9. POST CANCEL BOOKING & RETURN MONEY BEFORE ARRIVAL
exports.postCancelBooking = async (req, res, next) => {
  try {
    if (!req.session.user) {
      if (isJson(req)) {
        return res.status(401).json({ success: false, error: "Please log in." });
      }
      return res.redirect("/login");
    }
    const bookingId = req.params.bookingId;
    const userId = req.session.user._id;
    const user = await User.findById(userId);

    // 1. Locate central booking
    let centralBooking = await Booking.findById(bookingId);
    let userTarget = user ? user.bookings.find(b => b._id.toString() === bookingId) : null;

    if (!centralBooking && userTarget && userTarget.home) {
      centralBooking = await Booking.findOne({
        user: userId,
        home: userTarget.home,
        status: "Confirmed"
      }).sort({ createdAt: -1 });
    }

    if (!centralBooking && !userTarget) {
      if (isJson(req)) {
        return res.status(404).json({ success: false, error: "Reservation record not found." });
      }
      return res.redirect("/bookings");
    }

    // 2. Check if cancellation happens before arriving date
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    let checkInDate = null;
    if (centralBooking && centralBooking.checkIn) {
      checkInDate = new Date(centralBooking.checkIn);
    } else if (userTarget && userTarget.checkIn) {
      checkInDate = new Date(userTarget.checkIn);
    }

    let isBeforeArrival = true;
    if (checkInDate && !isNaN(checkInDate.getTime())) {
      const arrivingDate = new Date(checkInDate);
      arrivingDate.setHours(0, 0, 0, 0);
      isBeforeArrival = now < arrivingDate;
    }

    const inDateDisplay = checkInDate && !isNaN(checkInDate.getTime())
      ? checkInDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      : "arrival";

    // Policy Enforcement: Cancellations and refunds are ONLY permitted strictly BEFORE the arrival date.
    // On the arrival date or after arrival, reservations cannot be cancelled and are non-refundable.
    if (!isBeforeArrival) {
      const errorMsg = `Reservations can only be cancelled before arrival date. This booking has reached or passed its arrival date (${inDateDisplay}) and can no longer be cancelled or refunded.`;
      if (isJson(req)) {
        return res.status(400).json({
          success: false,
          error: errorMsg,
          code: "CANNOT_CANCEL_ON_ARRIVAL",
          checkInDate: inDateDisplay
        });
      }
      return res.redirect(`/bookings?error=${encodeURIComponent(errorMsg)}`);
    }

    const priceToRefund = centralBooking ? centralBooking.totalPrice : (userTarget ? userTarget.totalPrice : 0);
    const refundAmount = priceToRefund;
    const refundStatus = "Full Refund Processed";

    // 3. Update central Booking: Set status to "Cancelled" -> IMMEDIATELY UNLOCKS AVAILABILITY FOR OTHER USERS
    if (centralBooking) {
      centralBooking.status = "Cancelled";
      centralBooking.refundStatus = refundStatus;
      centralBooking.refundAmount = refundAmount;
      centralBooking.cancelledAt = new Date();
      centralBooking.paymentStatus = "Refunded";
      centralBooking.stripeTransferStatus = "Refund Reversed";
      await centralBooking.save();

      // Process Stripe refund if real PaymentIntent was recorded
      if (centralBooking.stripePaymentIntentId) {
        try {
          await processRefund(centralBooking.stripePaymentIntentId, refundAmount);
        } catch (rErr) {
          console.warn("Stripe processRefund notice:", rErr.message);
        }
      }
      console.log(`Central Booking ${centralBooking._id} cancelled before arrival. Refund: $${refundAmount}. Availability unlocked.`);
    }

    // 4. Update user's booking record so status is Cancelled and refund is preserved
    if (user && userTarget) {
      userTarget.status = "Cancelled";
      userTarget.refundStatus = refundStatus;
      userTarget.refundAmount = refundAmount;
      userTarget.cancelledAt = new Date();
      await user.save();
    }

    if (isJson(req)) {
      return res.json({
        success: true,
        message: "Reservation cancelled successfully",
        refundAmount,
        refunded: isBeforeArrival,
        checkInDate: inDateDisplay
      });
    }

    res.redirect(`/bookings?cancelled=true&refunded=${isBeforeArrival}&amount=${refundAmount}&checkIn=${encodeURIComponent(inDateDisplay)}`);
  } catch (err) {
    console.error("Error in postCancelBooking:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, error: err.message });
    }
    res.redirect("/bookings");
  }
};

// 9B. POST RATE HOME & LEAVE REVIEW
exports.postRateHome = async (req, res, next) => {
  try {
    const homeId = req.params.homeId;
    const { rating, comment, authorName } = req.body;
    const numRating = Math.max(1, Math.min(5, parseFloat(rating) || 5));
    const feedback = (comment || "").trim();

    const home = await Home.findById(homeId);
    if (!home) {
      if (req.xhr || req.headers.accept?.includes("json") || req.is("json") || isJson(req)) {
        return res.status(404).json({ success: false, message: "Listing not found" });
      }
      return res.redirect("/");
    }

    // Host of the house cannot rate their own house
    const currentUserId = req.session.user ? req.session.user._id.toString() : null;
    const homeHostId = home.host ? home.host.toString() : null;
    const isOwner = Boolean(currentUserId && homeHostId && homeHostId === currentUserId);

    if (isOwner) {
      if (req.xhr || req.headers.accept?.includes("json") || req.is("json") || isJson(req)) {
        return res.status(403).json({
          success: false,
          message: "You are the host of this home. Hosts cannot rate their own property listings."
        });
      }
      return res.redirect(`/home/${homeId}?error=${encodeURIComponent("Hosts cannot rate their own property listings.")}`);
    }

    const currentReviews = Array.isArray(home.reviews) ? home.reviews : [];
    const currentCount = currentReviews.length;
    let newRating;
    if (currentCount === 0) {
      newRating = Number(numRating.toFixed(2));
    } else {
      const existingSum = currentReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
      newRating = Number(((existingSum + numRating) / (currentCount + 1)).toFixed(2));
    }

    const newCount = currentCount + 1;
    home.rating = newRating;
    home.ratingsCount = newCount;

    const guestName = req.session.user
      ? `${req.session.user.firstName} ${req.session.user.lastName}`
      : (authorName && authorName.trim() ? authorName.trim() : "Verified Traveler");

    if (!Array.isArray(home.reviews)) {
      home.reviews = [];
    }

    const newReview = {
      author: guestName,
      rating: numRating,
      comment: feedback,
      createdAt: new Date()
    };
    home.reviews.unshift(newReview);

    await home.save();

    if (req.xhr || req.headers.accept?.includes("json") || req.is("json") || isJson(req)) {
      return res.json({
        success: true,
        home,
        newRating: home.rating.toFixed(2),
        ratingsCount: home.ratingsCount,
        review: newReview,
        message: `Thank you! Your rating of ${numRating.toFixed(1)} ★ has been recorded.`
      });
    }

    const redirectUrl = req.headers.referer || `/home/${homeId}?rated=true`;
    res.redirect(redirectUrl);
  } catch (err) {
    console.error("Error in postRateHome:", err);
    if (req.xhr || req.headers.accept?.includes("json") || req.is("json") || isJson(req)) {
      return res.status(500).json({ success: false, message: "Could not submit rating" });
    }
    res.redirect(`/home/${req.params.homeId}`);
  }
};

// 10. SEED SAMPLE HOMES (DISABLED) & CLEAR DEMO DATA
exports.seedSampleHomes = async (req, res, next) => {
  if (isJson(req)) return res.json({ success: true });
  res.redirect("/");
};

exports.clearDemoData = async (req, res, next) => {
  try {
    const demoHouseNames = [
      "Skyline Glass Penthouse & Rooftop Terrace",
      "Villa Azure — Luxury Oceanfront Cliff Flat",
      "Nordic Minimalist Loft in Historic Center",
      "Alpine Pine Horizon Chalet & Hot Tub",
      "The Bohemian Artist Atelier & Courtyard",
      "Casa Palmera — Tropical Poolside Sanctuary",
      "Kyoto Zen Garden Flat & Hinoki Bath",
      "Villa Bellagio — Sunset Lakefront Flat",
      "Canal View Penthouse & Private Gondola Pier",
      "Glass Treehouse in Redwood Forest Sanctuary",
      "Penthouse Loft with Skyline Terrace",
      "Bamboo Eco Sanctuary & Jungle Infinity Pool",
      "Historic Jordaan Canal House & Rose Garden",
      "Villa Bellissima — Cliffside Sea Flat"
    ];
    const demoHomes = await Home.find({
      $or: [
        { houseName: { $in: demoHouseNames } },
        { description: { $regex: "Cycladic|Manhattan skyline|Matterhorn|machiya|Gamla Stan|Tulum|Lake Como|Venetian|Jordaan|Positano|redwoods", $options: "i" } }
      ]
    });
    const demoIds = demoHomes.map(h => h._id);
    if (demoIds.length > 0) {
      await Home.deleteMany({ _id: { $in: demoIds } });
      await Booking.deleteMany({ home: { $in: demoIds } });
      await User.updateMany({}, {
        $pull: {
          favourites: { $in: demoIds },
          bookings: { home: { $in: demoIds } }
        }
      });
      console.log(`Cleared ${demoIds.length} demo listings!`);
    }
    if (isJson(req)) return res.json({ success: true, cleared: demoIds.length });
    res.redirect("/");
  } catch (err) {
    console.error("Error clearing demo listings:", err);
    if (isJson(req)) return res.status(500).json({ success: false, error: err.message });
    res.redirect("/");
  }
};

// 12. POST CREATE STRIPE CHECKOUT SESSION (With StayNest Split Logic)
// Nightly price: $100 × 3 nights = $300
// Guest pays: $300 + 14% service fee ($42) = $342
// Host receives: $300 − 3% ($9) = $291
// StayNest (Super Admin) earns: $42 + $9 = $51 (17%)
exports.postCreateCheckoutSession = async (req, res, next) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ success: false, error: "Please log in to reserve." });
    }
    const { homeId, checkIn, checkOut, guests } = req.body;
    const home = await Home.findById(homeId);
    if (!home) return res.status(404).json({ success: false, error: "Listing not found." });
    if (home.isBanned) return res.status(403).json({ success: false, error: "This listing has been suspended by Super Admin." });

    if (req.session.user.userType === "superadmin") {
      return res.status(403).json({ success: false, error: "Super Admin accounts cannot create personal travel reservations." });
    }
    if (req.session.user.userType === "host") {
      return res.status(403).json({ success: false, error: "Host accounts cannot reserve property stays." });
    }

    let inDate = new Date(checkIn);
    let outDate = new Date(checkOut);
    if (isNaN(inDate.getTime()) || isNaN(outDate.getTime())) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      inDate = tomorrow;
      const fourDaysLater = new Date();
      fourDaysLater.setDate(fourDaysLater.getDate() + 4);
      outDate = fourDaysLater;
    }
    if (outDate <= inDate) {
      return res.status(400).json({ success: false, error: "Checkout date must be after check-in date." });
    }

    // Overlap conflict check
    const conflict = await Booking.findOne({
      home: home._id,
      status: "Confirmed",
      checkIn: { $lt: outDate },
      checkOut: { $gt: inDate }
    });
    if (conflict) {
      const conflictStart = conflict.checkIn.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const conflictEnd = conflict.checkOut.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      return res.status(409).json({
        success: false,
        error: `Selected dates conflict with an existing reservation (${conflictStart} – ${conflictEnd}). Please choose other dates.`
      });
    }

    const diffDays = Math.max(1, Math.round((outDate.getTime() - inDate.getTime()) / (1000 * 60 * 60 * 24)));
    const nights = isNaN(diffDays) || diffDays <= 0 ? 1 : diffDays;
    const guestCount = Number(guests) || 1;
    const maxAllowedGuests = Number(home.maxGuests) || 4;
    if (guestCount > maxAllowedGuests) {
      return res.status(400).json({
        success: false,
        error: `This property accommodates a maximum of ${maxAllowedGuests} guests. You selected ${guestCount} guests.`
      });
    }

    // Apply exact booking split logic
    const split = calculateSplit(home.price, nights);
    const hostUser = home.host ? await User.findById(home.host) : null;
    const guestUser = await User.findById(req.session.user._id);

    const sessionResult = await createCheckoutSession({
      home,
      hostUser,
      guestUser,
      inDate,
      outDate,
      nights,
      guests: guestCount,
      split,
      frontendUrl: req.headers.origin
    });

    return res.json({
      success: true,
      ...sessionResult,
      split
    });
  } catch (err) {
    console.error("Error in postCreateCheckoutSession:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};

// 13. GET VERIFY & FINALIZE STRIPE CHECKOUT SESSION
exports.getVerifySession = async (req, res, next) => {
  try {
    const { sessionId, homeId, checkIn, checkOut, guests } = req.query;
    if (!sessionId) {
      return res.status(400).json({ success: false, error: "Session ID is required." });
    }

    // Check if booking already finalized for this session
    const existing = await Booking.findOne({ stripeSessionId: sessionId });
    if (existing) {
      return res.json({ success: true, booking: existing, alreadyProcessed: true });
    }

    const { getStripe } = require("../lib/stripeService");
    const stripe = getStripe();
    let session = null;
    if (stripe && sessionId.startsWith("cs_") && !sessionId.startsWith("cs_sim_")) {
      try {
        session = await stripe.checkout.sessions.retrieve(sessionId, {
          expand: ["payment_intent"]
        });
      } catch (err) {
        console.warn("Could not retrieve Stripe session directly:", err.message);
      }
    }

    let meta = session?.metadata;
    let targetHomeId = meta?.homeId || homeId;
    let targetGuestId = meta?.guestId || (req.session.user ? req.session.user._id : null);
    let nights = Number(meta?.nights) || 1;
    let inDate = meta?.checkIn ? new Date(meta.checkIn) : (checkIn ? new Date(checkIn) : new Date());
    let outDate = meta?.checkOut ? new Date(meta.checkOut) : (checkOut ? new Date(checkOut) : new Date(Date.now() + 86400000 * nights));
    let guestCount = Number(meta?.guests) || (Number(guests) || 2);

    const home = targetHomeId ? await Home.findById(targetHomeId) : null;
    if (!home) {
      return res.status(404).json({ success: false, error: "Listing for session not found." });
    }

    const user = targetGuestId ? await User.findById(targetGuestId) : (req.session.user ? await User.findById(req.session.user._id) : null);
    if (!user) {
      return res.status(401).json({ success: false, error: "Guest user record not found." });
    }

    const diffDays = Math.max(1, Math.round((outDate.getTime() - inDate.getTime()) / (1000 * 60 * 60 * 24)));
    nights = isNaN(diffDays) || diffDays <= 0 ? 1 : diffDays;

    const split = meta?.basePrice ? {
      nightlyPrice: Number(meta.nightlyPrice),
      nights: Number(meta.nights),
      basePrice: Number(meta.basePrice),
      guestFee: Number(meta.guestFee),
      totalAmount: Number(meta.totalAmount),
      hostFee: Number(meta.hostFee),
      hostPayout: Number(meta.hostPayout),
      platformFee: Number(meta.platformFee)
    } : calculateSplit(home.price, nights);

    const paymentIntentId = (typeof session?.payment_intent === "string" ? session.payment_intent : session?.payment_intent?.id) || `pi_test_${Date.now()}`;
    const stripeDashboardUrl = `https://dashboard.stripe.com/test/payments/${paymentIntentId}`;
    let cardBrand = req.query.cardBrand || req.body?.cardBrand || "Visa";
    let cardLast4 = req.query.cardLast4 || req.body?.cardLast4 || "4242";
    let cardExpMonth = Number(req.query.cardExpMonth) || 12;
    let cardExpYear = Number(req.query.cardExpYear) || 2028;
    let stripeReceiptUrl = "";

    if (session?.payment_intent && typeof session.payment_intent === "object") {
      const charge = session.payment_intent.charges?.data?.[0];
      if (charge?.payment_method_details?.card) {
        cardBrand = charge.payment_method_details.card.brand || "Visa";
        cardLast4 = charge.payment_method_details.card.last4 || "4242";
        cardExpMonth = charge.payment_method_details.card.exp_month || 12;
        cardExpYear = charge.payment_method_details.card.exp_year || 2028;
      }
      if (charge?.receipt_url) {
        stripeReceiptUrl = charge.receipt_url;
      }
    }

    const newBooking = new Booking({
      home: home._id,
      user: user._id,
      guestName: `${user.firstName} ${user.lastName}`,
      guestEmail: user.email,
      checkIn: inDate,
      checkOut: outDate,
      nights,
      guests: guestCount,
      pricePerNight: home.price,
      totalPrice: split.totalAmount,
      basePrice: split.basePrice,
      guestFee: split.guestFee,
      hostFee: split.hostFee,
      hostPayout: split.hostPayout,
      platformFee: split.platformFee,
      paymentMethod: "Stripe Connect",
      paymentStatus: "Paid",
      cardBrand,
      cardLast4,
      cardExpMonth,
      cardExpYear,
      stripeSessionId: sessionId,
      stripePaymentIntentId: paymentIntentId,
      stripeReceiptUrl,
      stripeDashboardUrl,
      stripeTransferStatus: "Transferred to Host",
      status: "Confirmed",
      refundStatus: "None",
      refundAmount: 0
    });
    await newBooking.save();

    const inDateStr = inDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    const outDateStr = outDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    user.bookings.unshift({
      _id: newBooking._id,
      home: home._id,
      checkIn: inDateStr,
      checkOut: outDateStr,
      guests: guestCount,
      totalPrice: split.totalAmount,
      basePrice: split.basePrice,
      guestFee: split.guestFee,
      hostFee: split.hostFee,
      hostPayout: split.hostPayout,
      platformFee: split.platformFee,
      stripePaymentIntentId: newBooking.stripePaymentIntentId,
      status: "Confirmed",
      refundStatus: "None",
      refundAmount: 0,
      bookedAt: new Date()
    });
    await user.save();

    return res.json({ success: true, booking: newBooking });
  } catch (err) {
    console.error("Error in getVerifySession:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};

