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

sellerRoutes.post("/apply", authenticate, applySeller);

sellerRoutes.get("/profile", authenticate, getSellerProfile);

sellerRoutes.get("/dashboard", authenticate, verifyApprovedSeller, getSellerDashboard);
sellerRoutes.get("/analytics", authenticate, verifyApprovedSeller, getSellerAnalytics);

sellerRoutes.get("/orders", authenticate, verifyApprovedSeller, getSellerOrders);
sellerRoutes.get("/orders/:id", authenticate, verifyApprovedSeller, getSellerOrderById);

sellerRoutes.put("/orders/:id/status", authenticate, verifyApprovedSeller, updateSubOrderStatus);

export default sellerRoutes;
