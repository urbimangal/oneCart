import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, ".env") });

import { connectDb } from "./config/db.js";
import authRoute from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import sellerRoutes from "./routes/sellerRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";

const port = process.env.PORT || 8000;
const app = express();

app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  })
);

app.use(
  express.json({
    limit: "10mb",
    verify: (req, res, buf) => {
      req.rawBody = buf.toString();
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

const defaultOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:8000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:8000",
  "https://onecart-frontend2-yg0h.onrender.com",
  "https://onecart-admin2-0555.onrender.com",
];

const envOrigins = [
  process.env.FRONTEND_URL,
  process.env.ADMIN_URL,
  process.env.CLIENT_URL,
  process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",") : null,
]
  .flat()
  .filter(Boolean)
  .map((url) => url.trim().replace(/\/+$/, ""));

const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (process.env.NODE_ENV === "production") {
        return callback(new Error(`CORS policy violation: Origin '${origin}' is not authorized.`));
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

const isTestEnv = process.env.NODE_ENV === "test";

const authLimiter = isTestEnv
  ? (_req, _res, next) => next()
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 60,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        message: "Too many authentication requests from this IP. Please try again after 15 minutes.",
      },
    });

const checkoutLimiter = isTestEnv
  ? (_req, _res, next) => next()
  : rateLimit({
      windowMs: 5 * 60 * 1000,
      max: 40,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        message: "Too many checkout requests in a short period. Please wait a moment.",
      },
    });

const paymentLimiter = isTestEnv
  ? (_req, _res, next) => next()
  : rateLimit({
      windowMs: 5 * 60 * 1000,
      max: 30,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        message: "Too many payment requests in a short period. Please wait a moment.",
      },
    });

const aiLimiter = isTestEnv
  ? (_req, _res, next) => next()
  : rateLimit({
      windowMs: 5 * 60 * 1000,
      max: 25,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        code: "AI_RATE_LIMITED",
        message: "Too many AI requests. Please wait a few minutes and try again.",
      },
    });

app.use("/api/auth/login", authLimiter);
app.use("/api/auth/registration", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/googleLogin", authLimiter);
app.use("/api/auth/google", authLimiter);
app.use("/api/auth/adminLogin", authLimiter);
app.use("/api/auth/admin/login", authLimiter);
app.use("/api/auth/admin", authLimiter);
app.use("/api/auth/forgot-password", authLimiter);
app.use("/api/auth/reset-password", authLimiter);
app.use("/api/auth", authRoute);

app.use("/api/user", userRoutes);
app.use("/api/product", productRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/cart", cartRoutes);

app.use("/api/orders/checkout", checkoutLimiter);
app.use("/api/orders", orderRoutes);
app.use("/api/payments/create-order", paymentLimiter);
app.use("/api/payments/verify-signature", paymentLimiter);
app.use("/api/payments", paymentRoutes);
app.use("/api/sellers", sellerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/ai/assistant", aiLimiter);
app.use("/api/ai/search", aiLimiter);
app.use("/api/ai/compare", aiLimiter);
app.use("/api/ai", aiRoutes);

app.get("/", (req, res) => {
  res.status(200).json({ status: "healthy", service: "OneCart Marketplace API", version: "1.0.0" });
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.message && err.message.includes("CORS policy violation")) {
    return res.status(403).json({ success: false, message: err.message });
  }

  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Resource not found with invalid ${err.path}: ${err.value}`,
    });
  }

  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((val) => val.message);
    return res.status(400).json({
      success: false,
      message: `Validation Error: ${messages.join(", ")}`,
      errors: messages,
    });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "field";
    return res.status(400).json({
      success: false,
      message: `Duplicate entry error: An entity with this ${field} already exists.`,
    });
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Uploaded file is too large. Maximum allowed size is 5MB."
        : `File upload error: ${err.message}`;
    return res.status(400).json({
      success: false,
      message,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Malformed JSON payload provided in request body.",
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const isProd = process.env.NODE_ENV === "production";

  const responseMessage =
    isProd && statusCode === 500
      ? "An internal server error occurred. Please try again later."
      : err.message || "Internal server error.";

  res.status(statusCode).json({
    success: false,
    message: responseMessage,
  });
});

let server = null;
if (process.env.NODE_ENV !== "test") {
  if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
    console.error("FATAL: JWT_SECRET environment variable must be set in production.");
    process.exit(1);
  }
  connectDb()
    .then(() => {
      server = app.listen(port, () => {
        console.log(`Server running securely at port ${port}`);
      });

      const handleShutdown = async (signal) => {
        console.log(`\nReceived ${signal}. Initiating graceful shutdown...`);
        if (server) {
          server.close(async () => {
            console.log("HTTP server closed.");
            try {
              await mongoose.connection.close(false);
              console.log("MongoDB connection closed.");
              process.exit(0);
            } catch (closeErr) {
              console.error("Error closing MongoDB connection:", closeErr);
              process.exit(1);
            }
          });
        } else {
          process.exit(0);
        }
      };

      process.on("SIGINT", () => handleShutdown("SIGINT"));
      process.on("SIGTERM", () => handleShutdown("SIGTERM"));
    })
    .catch((err) => {
      console.error("FATAL: Failed to connect to database during startup:", err.message);
      process.exit(1);
    });
}

export default app;
