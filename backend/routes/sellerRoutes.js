import express from "express";
import {
  applySeller,
  getSellerAnalytics,
  getSellerDashboard,
  getSellerProfile,
} from "../controller/sellerController.js";
import {
  getSellerOrders,
  getSellerOrderById,
  updateSubOrderStatus,
} from "../controller/orderController.js";
import { authenticate, verifyApprovedSeller } from "../middleware/authMiddleware.js";

const sellerRoutes = express.Router();

// Apply for seller account (authenticated customer)
sellerRoutes.post("/apply", authenticate, applySeller);

// View own seller application status and profile
sellerRoutes.get("/profile", authenticate, getSellerProfile);

// Protected Seller Dashboard: requires approved seller status
sellerRoutes.get("/dashboard", authenticate, verifyApprovedSeller, getSellerDashboard);
sellerRoutes.get("/analytics", authenticate, verifyApprovedSeller, getSellerAnalytics);

// -------------------------------------------------------------
// SELLER MULTI-VENDOR ORDER FULFILLMENT
// -------------------------------------------------------------
// View sub-orders containing seller's products
sellerRoutes.get("/orders", authenticate, verifyApprovedSeller, getSellerOrders);
sellerRoutes.get("/orders/:id", authenticate, verifyApprovedSeller, getSellerOrderById);

// Update fulfillment status (processing, shipped, delivered, cancelled)
sellerRoutes.put("/orders/:id/status", authenticate, verifyApprovedSeller, updateSubOrderStatus);

export default sellerRoutes;
