import mongoose from "mongoose";

let isEventListenersAttached = false;

export const connectDb = async () => {
  if (!process.env.MONGODB_URL) {
    throw new Error("MONGODB_URL is not configured in environment variables.");
  }

  if (!isEventListenersAttached) {
    mongoose.connection.on("disconnected", () => {
      console.warn("MongoDB connection lost. Attempting reconnection...");
    });

    mongoose.connection.on("error", (err) => {
      console.error("MongoDB connection runtime error:", err.message);
    });

    mongoose.connection.on("reconnected", () => {
      console.log("MongoDB connection restored.");
    });

    isEventListenersAttached = true;
  }

  const conn = await mongoose.connect(process.env.MONGODB_URL);
  console.log(`MongoDB Connected: ${conn.connection.host}`);
  return conn;
};
