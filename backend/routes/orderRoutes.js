import express from "express";
import {
  cancelOrder,
  checkoutOrder,
  getMyOrders,
  getOrderById,
} from "../controller/orderController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const orderRoutes = express.Router();

// All customer order endpoints require authentication
orderRoutes.use(authenticate);

// Checkout & order creation (Multi-Vendor Order Splitting)
orderRoutes.post("/checkout", checkoutOrder);
orderRoutes.post("/cod", checkoutOrder); // Backward compatibility
orderRoutes.post("/create", checkoutOrder);

// Customer order history & tracking
orderRoutes.get("/my-orders", getMyOrders);
orderRoutes.get("/:id", getOrderById);

// Order cancellation with inventory restoration
orderRoutes.put("/:id/cancel", cancelOrder);
orderRoutes.post("/:id/cancel", cancelOrder);

export default orderRoutes;
