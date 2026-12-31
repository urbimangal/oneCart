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
import { authenticateAdmin, authorize } from "../middleware/authMiddleware.js";

const adminRoutes = express.Router();

adminRoutes.use(authenticateAdmin, authorize("admin"));

adminRoutes.get("/analytics", getAdminAnalytics);

adminRoutes.get("/sellers", getSellerApplications);
adminRoutes.get("/sellers/:id", getSellerApplicationById);
adminRoutes.put("/sellers/:id/approve", approveSellerApplication);
adminRoutes.put("/sellers/:id/reject", rejectSellerApplication);
adminRoutes.put("/sellers/:id/suspend", suspendSeller);

adminRoutes.get("/products", adminGetProducts);
adminRoutes.put("/products/:id/status", adminModerateProductStatus);
adminRoutes.delete("/products/:id", removeProduct);

adminRoutes.get("/orders", adminGetOrders);

export default adminRoutes;
