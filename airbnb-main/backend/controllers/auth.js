const { check, validationResult } = require("express-validator");
const User = require("../models/user");
const bcrypt = require("bcryptjs");

const isJson = (req) => Boolean(
  req.originalUrl?.startsWith("/api") ||
  req.xhr ||
  req.headers.accept?.includes("application/json") ||
  req.is("json")
);

exports.getMe = async (req, res, next) => {
  if (req.session && req.session.isLoggedIn && req.session.user) {
    try {
      const dbUser = await User.findById(req.session.user._id).select("profilePic isBanned");
      if (dbUser) {
        if (dbUser.isBanned) {
          req.session.destroy();
          return res.json({
            isLoggedIn: false,
            user: null,
            isBanned: true,
            error: "Your account has been banned by Super Admin."
          });
        }
        if (dbUser.profilePic) {
          req.session.user.profilePic = dbUser.profilePic;
        }
      }
    } catch (e) {}
    return res.json({
      isLoggedIn: true,
      user: req.session.user
    });
  }
  return res.json({
    isLoggedIn: false,
    user: null
  });
};

exports.getLogin = (req, res, next) => {
  if (isJson(req)) {
    return res.json({
      isLoggedIn: Boolean(req.session && req.session.isLoggedIn),
      user: req.session && req.session.user ? req.session.user : null
    });
  }
  res.render("auth/login", {
    pageTitle: "Login",
    currentPage: "login",
    isLoggedIn: false,
    errors: [],
    oldInput: { email: "" },
    user: {}
  });
};

exports.postLogin = async (req, res, next) => {
  const { email, password } = req.body;

  try {
    const cleanEmail = (email || "").trim().toLowerCase();
    const adminEmail = (process.env.SUPERADMIN_EMAIL || "superadmin@airbnb.com").trim().toLowerCase();
    const adminPassword = (process.env.SUPERADMIN_PASSWORD || "SuperAdmin123!").trim();

    // Check if logging in with Super Admin credentials
    if (cleanEmail === adminEmail && password === adminPassword) {
      let superUser = await User.findOne({ email: new RegExp(`^${cleanEmail}$`, "i") });
      if (!superUser) {
        const hashedPassword = await bcrypt.hash(adminPassword, 12);
        superUser = await User.create({
          firstName: "Super",
          lastName: "Admin",
          email: adminEmail,
          password: hashedPassword,
          userType: "superadmin"
        });
      } else if (superUser.userType !== "superadmin") {
        superUser.userType = "superadmin";
        await superUser.save();
      }

      req.session.isLoggedIn = true;
      req.session.user = {
        _id: superUser._id.toString(),
        firstName: superUser.firstName,
        lastName: superUser.lastName,
        email: superUser.email,
        userType: "superadmin",
        profilePic: superUser.profilePic || ""
      };

      await new Promise((resolve, reject) => {
        req.session.save((err) => {
          if (err) return reject(err);
          resolve();
        });
      });

      if (isJson(req)) {
        return res.json({ success: true, user: req.session.user, redirect: "/admin/dashboard" });
      }
      return res.redirect("/admin/dashboard");
    }

    const user = await User.findOne({ email: new RegExp(`^${cleanEmail}$`, "i") });
    if (!user) {
      if (isJson(req)) {
        return res.status(422).json({ success: false, errors: ["User does not exist"] });
      }
      return res.status(422).render("auth/login", {
        pageTitle: "Login",
        currentPage: "login",
        isLoggedIn: false,
        errors: ["User does not exist"],
        oldInput: { email },
        user: {}
      });
    }

    const cleanPassword = typeof password === "string" ? password : "";
    let isMatch = await bcrypt.compare(cleanPassword, user.password);
    if (!isMatch && cleanPassword.trim() !== cleanPassword) {
      isMatch = await bcrypt.compare(cleanPassword.trim(), user.password);
    }
    if (!isMatch) {
      if (isJson(req)) {
        return res.status(422).json({ success: false, errors: ["Invalid Password. Check your capitalization or reset below."] });
      }
      return res.status(422).render("auth/login", {
        pageTitle: "Login",
        currentPage: "login",
        isLoggedIn: false,
        errors: ["Invalid Password"],
        oldInput: { email },
        user: {}
      });
    }

    if (user.isBanned) {
      const banMsg = "Your account has been banned by Super Admin. Please contact support.";
      if (isJson(req)) {
        return res.status(403).json({ success: false, errors: [banMsg] });
      }
      return res.status(403).render("auth/login", {
        pageTitle: "Login",
        currentPage: "login",
        isLoggedIn: false,
        errors: [banMsg],
        oldInput: { email },
        user: {}
      });
    }

    req.session.isLoggedIn = true;
    req.session.user = {
      _id: user._id.toString(),
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      userType: user.userType,
      profilePic: user.profilePic || "",
    };

    await new Promise((resolve, reject) => {
      req.session.save((err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    const redirectPath = user.userType === "superadmin" ? "/admin/dashboard" : "/";
    if (isJson(req)) {
      return res.json({ success: true, user: req.session.user, redirect: redirectPath });
    }
    res.redirect(redirectPath);

  } catch (err) {
    console.log("Login error:", err);
    if (isJson(req)) {
      return res.status(500).json({ success: false, errors: ["Something went wrong, please try again"] });
    }
    return res.status(500).render("auth/login", {
      pageTitle: "Login",
      currentPage: "login",
      isLoggedIn: false,
      errors: ["Something went wrong, please try again"],
      oldInput: { email },
    });
  }
};

exports.postLogout = (req, res, next) => {
  req.session.destroy((err) => {
    if (err) console.log(err);
    if (isJson(req)) {
      return res.json({ success: true, message: "Logged out successfully" });
    }
    res.redirect("/login");
  });
};

exports.getSignup = (req, res, next) => {
  if (isJson(req)) {
    return res.json({ isLoggedIn: false });
  }
  res.render("auth/signup", {
    pageTitle: "Signup",
    currentPage: "signup",
    isLoggedIn: false,
    errors: [],
    oldInput: { firstName: "", lastName: "", email: "", password: "", userType: "" },
    user: {}
  });
};

exports.postSignup = [
  check("firstName")
    .trim()
    .isLength({ min: 2 })
    .withMessage("First Name should be atleast 2 characters long")
    .matches(/^[A-Za-z]+$/)
    .withMessage("First Name should contain only alphabets"),

  check("lastName")
    .matches(/^[A-Za-z]*$/)
    .withMessage("Last Name should contain only alphabets"),

  check("email")
    .isEmail()
    .withMessage("Please enter a valid email")
    .normalizeEmail()
    .custom(async (value) => {
      const cleanEmail = (value || "").trim().toLowerCase();
      const existingUser = await User.findOne({ email: new RegExp(`^${cleanEmail}$`, "i") });
      if (existingUser) {
        throw new Error("An account with this email already exists. Please log in or reset your password.");
      }
      return true;
    }),

  check("password")
    .isLength({ min: 8 })
    .withMessage("Password should contain atleast 8 characters long")
    .matches(/[A-Z]/)
    .withMessage("Password should contain atleast one uppercase letter")
    .matches(/[a-z]/)
    .withMessage("Password should contain atleast one lowercase letter")
    .matches(/[0-9]/)
    .withMessage("Password should contain atleast one number")
    .matches(/[!@#$%^&(),.?":{}|<>]/)
    .withMessage("Password should contain atleast one special character")
    .trim(),

  check("confirmPassword")
    .trim()
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error("Password do not match");
      }
      return true;
    }),

  check("userType")
    .notEmpty()
    .withMessage("Please select a user type")
    .isIn(["guest", "host"])
    .withMessage("Invalid user type"),

  check("terms")
    .notEmpty()
    .withMessage("Please accept the terms and conditions")
    .custom((value, { req }) => {
      if (value !== "on" && value !== true && value !== "true") {
        throw new Error("Please accept the terms and conditions");
      }
      return true;
    }),

  (req, res, next) => {
    const { firstName, lastName, email, password, userType } = req.body;
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const errMsgs = errors.array().map((err) => err.msg);
      if (isJson(req)) {
        return res.status(422).json({ success: false, errors: errMsgs });
      }
      return res.status(422).render("auth/signup", {
        pageTitle: "Signup",
        currentPage: "signup",
        isLoggedIn: false,
        errors: errMsgs,
        oldInput: { firstName, lastName, email, password, userType },
        user: {}
      });
    }

    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanPassword = typeof password === "string" ? password.trim() : "";

    bcrypt
      .hash(cleanPassword, 12)
      .then((hashedPassword) => {
        const user = new User({
          firstName: (firstName || "").trim(),
          lastName: (lastName || "").trim(),
          email: cleanEmail,
          password: hashedPassword,
          userType,
        });
        return user.save();
      })
      .then(() => {
        if (isJson(req)) {
          return res.json({ success: true, message: "Account created successfully" });
        }
        res.redirect("/login");
      })
      .catch((err) => {
        console.log("Error While saving user:", err);
        const errMsg = err.code === 11000 
          ? "An account with this email already exists. Please log in or reset your password."
          : (err.message || "Failed to create account");
        if (isJson(req)) {
          return res.status(422).json({ success: false, errors: [errMsg] });
        }
        return res.status(422).render("auth/signup", {
          pageTitle: "Signup",
          currentPage: "signup",
          isLoggedIn: false,
          errors: [errMsg],
          oldInput: { firstName, lastName, email, password, userType },
          user: {}
        });
      });
  },
];

exports.postUpdateProfilePic = async (req, res, next) => {
  try {
    if (!req.session || !req.session.isLoggedIn || !req.session.user) {
      return res.status(401).json({ success: false, error: "Please log in first" });
    }

    const userId = req.session.user._id;
    let profilePicUrl = "";

    if (req.file) {
      profilePicUrl = `/uploads/avatars/${req.file.filename}`;
    } else if (req.body.profilePicUrl && req.body.profilePicUrl.trim()) {
      profilePicUrl = req.body.profilePicUrl.trim();
    } else {
      return res.status(400).json({ success: false, error: "Please upload an image file or provide an image URL" });
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { profilePic: profilePicUrl },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    req.session.user.profilePic = profilePicUrl;
    await new Promise((resolve, reject) => {
      req.session.save((err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    return res.json({
      success: true,
      message: "Profile picture updated successfully",
      profilePic: profilePicUrl,
      user: req.session.user
    });
  } catch (err) {
    console.error("Error updating profile picture:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to update profile picture" });
  }
};

exports.deleteProfilePic = async (req, res, next) => {
  try {
    if (!req.session || !req.session.isLoggedIn || !req.session.user) {
      return res.status(401).json({ success: false, error: "Please log in first" });
    }

    const userId = req.session.user._id;
    await User.findByIdAndUpdate(userId, { profilePic: "" });

    req.session.user.profilePic = "";
    await new Promise((resolve, reject) => {
      req.session.save((err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    return res.json({
      success: true,
      message: "Profile picture removed successfully",
      user: req.session.user
    });
  } catch (err) {
    console.error("Error deleting profile picture:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to remove profile picture" });
  }
};

exports.postResetPassword = async (req, res, next) => {
  try {
    const { email, newPassword } = req.body;
    if (!email || !newPassword) {
      return res.status(400).json({ success: false, error: "Email and new password are required." });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, error: "Password must be at least 6 characters long." });
    }
    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: new RegExp(`^${cleanEmail}$`, "i") });
    if (!user) {
      return res.status(404).json({ success: false, error: `No account registered with email ${cleanEmail}` });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 12);
    user.password = hashedPassword;
    await user.save();

    return res.json({
      success: true,
      message: `Password for ${cleanEmail} updated successfully! You can now log in.`
    });
  } catch (err) {
    console.error("Error in reset password:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};
