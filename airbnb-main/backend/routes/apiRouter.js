const express = require("express");
const apiRouter = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const avatarDir = path.join(__dirname, "..", "public", "uploads", "avatars");
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true });
}

const avatarStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, avatarDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
    const uniqueName = `avatar-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  }
});

const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 }
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 3 }
});

const storeController = require("../controllers/store");
const hostController = require("../controllers/host");
const authController = require("../controllers/auth");
const adminController = require("../controllers/admin");

// --- Super Admin Middleware ---
const checkSuperAdmin = (req, res, next) => {
  if (req.isLoggedIn && req.session && req.session.user && req.session.user.userType === "superadmin") {
    return next();
  }
  return res.status(403).json({
    success: false,
    error: "Access denied. Super Admin privileges required."
  });
};

// --- Super Admin Protected Routes ---
apiRouter.get("/admin/stats", checkSuperAdmin, adminController.getAdminStats);
apiRouter.get("/admin/users", checkSuperAdmin, adminController.getAllUsers);
apiRouter.patch("/admin/users/:userId/ban", checkSuperAdmin, adminController.toggleBanUser);
apiRouter.delete("/admin/users/:userId", checkSuperAdmin, adminController.deleteUser);
apiRouter.get("/admin/homes", checkSuperAdmin, adminController.getAllHomes);
apiRouter.patch("/admin/homes/:homeId/ban", checkSuperAdmin, adminController.toggleBanHome);
apiRouter.delete("/admin/homes/:homeId", checkSuperAdmin, adminController.deleteHome);
apiRouter.get("/admin/bookings", checkSuperAdmin, adminController.getAllBookings);

// --- Auth Routes ---
apiRouter.get("/auth/me", authController.getMe);
apiRouter.post("/auth/login", authController.postLogin);
apiRouter.post("/auth/signup", authController.postSignup);
apiRouter.post("/auth/logout", authController.postLogout);
apiRouter.post("/auth/reset-password", authController.postResetPassword);
apiRouter.post("/auth/profile-pic", uploadAvatar.single("profilePic"), authController.postUpdateProfilePic);
apiRouter.delete("/auth/profile-pic", authController.deleteProfilePic);

// --- Public / Store Routes ---
apiRouter.get("/homes", storeController.getIndex);
apiRouter.get("/home-list", storeController.getHomes);
apiRouter.get("/home/:homeId", storeController.getHomeDetails);
apiRouter.get("/homes/:homeId", storeController.getHomeDetails);
apiRouter.get("/reserve/:homeId", storeController.getReserveHome);
apiRouter.post("/home/:homeId/rate", storeController.postRateHome);
apiRouter.post("/homes/:homeId/rate", storeController.postRateHome);

// --- Guest-Only Operations Middleware ---
const checkGuestOnly = (req, res, next) => {
  if (req.isLoggedIn && req.session && req.session.user) {
    if (req.session.user.userType === "superadmin") {
      return res.status(403).json({
        success: false,
        error: "Guest travel features (booking stays, wishlists) are restricted for Super Administrator accounts."
      });
    }
    if (req.session.user.userType === "host") {
      return res.status(403).json({
        success: false,
        error: "Guest features are not accessible for Host accounts. Please use a traveler/guest account."
      });
    }
  }
  next();
};

// --- Wishlists / Favourites ---
apiRouter.get("/favourites", checkGuestOnly, storeController.getFavouriteList);
apiRouter.post("/favourites", checkGuestOnly, storeController.postFavouriteList);
apiRouter.post("/favourites/delete/:homeId", checkGuestOnly, storeController.postRemoveFromFavourite);

// --- Bookings / Trips ---
apiRouter.get("/bookings", checkGuestOnly, storeController.getBookings);
apiRouter.post("/bookings/create-checkout-session", checkGuestOnly, storeController.postCreateCheckoutSession);
apiRouter.get("/bookings/verify-session", storeController.getVerifySession);
apiRouter.post("/bookings/book/:homeId", checkGuestOnly, storeController.postBookHome);
apiRouter.post("/bookings/cancel/:bookingId", storeController.postCancelBooking);

// --- Host Protected Routes ---
apiRouter.use("/host", (req, res, next) => {
  if (req.isLoggedIn) {
    if (req.session.user && req.session.user.userType === "superadmin") {
      return res.status(403).json({
        success: false,
        error: "Personal host operations are restricted for Super Administrator accounts. Please manage listings via the Super Admin Console."
      });
    }
    if (req.session.user && req.session.user.userType === "guest") {
      return res.status(403).json({ success: false, error: "Only host accounts can access host features." });
    }
    next();
  } else {
    return res.status(401).json({ success: false, error: "Please log in as a host." });
  }
});

apiRouter.get("/host/dashboard", hostController.getHostHomes);
apiRouter.post("/host/stripe/connect", hostController.postStripeConnect);
apiRouter.get("/host/stripe/status", hostController.getStripeStatus);
apiRouter.get("/host/edit-home/:homeId", hostController.getEditHome);
apiRouter.post("/host/upload-photos", upload.array("photos", 3), hostController.postUploadPhotos);
apiRouter.post("/host/addHome", upload.array("photos", 3), hostController.postAddHome);
apiRouter.post("/host/edit-home", upload.array("photos", 3), hostController.postEditHome);
apiRouter.post("/host/delete-home/:homeId", hostController.postDeleteHome);

module.exports = apiRouter;

