import express from "express";
import {
  approveSellerApplication,
  getAdminAnalytics,
  getSellerApplicationById,
  getSellerApplications,
  rejectSellerApplication,
  suspendSeller,
} from "../controller/adminController.js";
import {
  adminGetProducts,
  adminModerateProductStatus,
  removeProduct,
} from "../controller/productController.js";
import { adminGetOrders } from "../controller/orderController.js";
import { authenticate, authorize } from "../middleware/authMiddleware.js";

const adminRoutes = express.Router();

// All routes under /api/admin are strictly restricted to role === 'admin'
adminRoutes.use(authenticate, authorize("admin"));

// Platform-Wide Executive Analytics
adminRoutes.get("/analytics", getAdminAnalytics);

// Seller application review management
adminRoutes.get("/sellers", getSellerApplications);
adminRoutes.get("/sellers/:id", getSellerApplicationById);
adminRoutes.put("/sellers/:id/approve", approveSellerApplication);
adminRoutes.put("/sellers/:id/reject", rejectSellerApplication);
adminRoutes.put("/sellers/:id/suspend", suspendSeller);

// Product moderation management
adminRoutes.get("/products", adminGetProducts);
adminRoutes.put("/products/:id/status", adminModerateProductStatus);
adminRoutes.delete("/products/:id", removeProduct);

// Platform-wide Order Oversight
adminRoutes.get("/orders", adminGetOrders);

export default adminRoutes;
