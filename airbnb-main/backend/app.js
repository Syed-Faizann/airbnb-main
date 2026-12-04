const path = require("path");
const dns = require("dns");

// Set reliable DNS servers for MongoDB Atlas SRV resolution
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch (e) {}

// Load private environment variables from backend/.env
try {
  process.loadEnvFile(path.join(__dirname, ".env"));
} catch (err) {
  try {
    process.loadEnvFile();
  } catch (e) {}
}

const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongodb-session")(session);
const cors = require("cors");

// Database connection helper from lib/db.js
const { connectDB } = require("./lib/db");

// Local Modules
const apiRouter = require("./routes/apiRouter");
const rootDir = require("./utils/pathUtil");
const errorController = require("./controllers/errors");
const { default: mongoose } = require("mongoose");

const app = express();

const PORT = process.env.PORT || 3000;
const FRONTEND_URL = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
const isProd = process.env.NODE_ENV === "production";

app.set("trust proxy", 1);

// CORS configuration for React frontend
app.use(cors({
  origin: [FRONTEND_URL, "http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000", "http://localhost:3001"],
  credentials: true
}));

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(path.join(__dirname, "public", "uploads")));

app.use((req, res, next) => {
  console.log(req.url, req.method);
  next();
});

// Configure session store using private MONGO_URL from .env
const mongoUri = (process.env.MONGO_URL || "").trim();
const store = new MongoStore({
  uri: mongoUri,
  collection: "sessions",
  databaseName: "airbnb"
});

app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: process.env.SESSION_SECRET || "Learning Express",
  resave: false,
  saveUninitialized: false,
  store,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd
  }
}));

app.use((req, res, next) => {
  req.isLoggedIn = Boolean(req.session && req.session.isLoggedIn);
  next();
});

// Dedicated REST API Routes for React Frontend
app.use("/api", apiRouter);

// API Status & Health Check Root Route
app.get("/", (req, res) => {
  res.json({
    name: "StayNest REST API Backend",
    status: "online",
    endpoints: "/api",
    frontend: FRONTEND_URL
  });
});

app.use(errorController.notFound);

// Connect to MongoDB via lib/db.js
connectDB().then(async () => {
  console.log("Connect to Mongo");

  app.listen(PORT, () => {
    console.log(`Server running on address http://localhost:${PORT}`);
  });
}).catch(err => {
  console.log("Error while connecting to Mongo", err);
});
