import express from "express";
import {
  cancelOrder,
  checkoutOrder,
  getMyOrders,
  getOrderById,
} from "../controller/orderController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const orderRoutes = express.Router();

orderRoutes.use(authenticate);

orderRoutes.post("/checkout", checkoutOrder);
orderRoutes.post("/cod", checkoutOrder);
orderRoutes.post("/create", checkoutOrder);

orderRoutes.get("/my-orders", getMyOrders);
orderRoutes.get("/:id", getOrderById);

orderRoutes.put("/:id/cancel", cancelOrder);
orderRoutes.post("/:id/cancel", cancelOrder);

export default orderRoutes;
