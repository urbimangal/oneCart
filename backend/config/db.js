
import mongoose from "mongoose";

let isEventListenersAttached = false;

export const connectDb = async () => {
  const mongoUrl = process.env.MONGODB_URL;

  // Check whether MongoDB URL exists
  if (!mongoUrl) {
    throw new Error("MONGODB_URL is missing in backend/.env");
  }

  // Print hostname only (never print password)
  try {
    const parsedUrl = new URL(mongoUrl);
    console.log("MongoDB URI Host:", parsedUrl.hostname);
    console.log("DB.JS FILE EXECUTED - DEBUG CHECK");
  } catch {
    throw new Error("MONGODB_URL format is invalid.");
  }

  // Attach MongoDB event listeners only once
  if (!isEventListenersAttached) {
    mongoose.connection.on("connected", () => {
      console.log("MongoDB connection established.");
    });

    mongoose.connection.on("disconnected", () => {
      console.warn("MongoDB connection lost.");
    });

    mongoose.connection.on("error", (err) => {
      console.error("MongoDB runtime error:", err.message);
    });

    mongoose.connection.on("reconnected", () => {
      console.log("MongoDB connection restored.");
    });

    isEventListenersAttached = true;
  }

  try {
    console.log("Connecting to MongoDB Atlas...");

    const conn = await mongoose.connect(mongoUrl, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log("MongoDB Connected:", conn.connection.host);
    console.log("Database Name:", conn.connection.name);

    return conn;
  } catch (error) {
    console.error("\n========== MONGODB CONNECTION ERROR ==========");
    console.error("Error Name:", error.name);
    console.error("Error Message:", error.message);
    console.error("Error Reason:", error.reason);
    console.error("================================================");

    throw error;
  }
};
