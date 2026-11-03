const mongoose = require("mongoose");

async function connectDB() {
  try {
    const mongoUri = (process.env.MONGO_URL || "").trim();

    if (!mongoUri) {
      throw new Error("MONGO_URL is required in environment variables");
    }

    const conn = await mongoose.connect(mongoUri, {
      dbName: "airbnb",
    });

    console.log("MongoDB connected:", conn.connection.host);
    return conn;
  } catch (error) {
    console.error("MongoDB connection error:", error.message);
    process.exit(1);
  }
}

module.exports = { connectDB };