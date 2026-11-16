import express from "express";
import {
  addToCart,
  clearCart,
  getCartDetails,
  getUserCart,
  updateCart,
} from "../controller/cartController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const cartRoutes = express.Router();

// Require authentication for all cart operations
cartRoutes.use(authenticate);

// -------------------------------------------------------------
// MODERN RESTful CART ENDPOINTS
// -------------------------------------------------------------
cartRoutes.get("/", getCartDetails);
cartRoutes.get("/details", getCartDetails);
cartRoutes.post("/items", addToCart);
cartRoutes.put("/items", updateCart);
cartRoutes.delete("/", clearCart);

// -------------------------------------------------------------
// LEGACY BACKWARD-COMPATIBLE ENDPOINTS (For ShopContext)
// -------------------------------------------------------------
cartRoutes.post("/get", getUserCart);
cartRoutes.post("/add", addToCart);
cartRoutes.post("/update", updateCart);

export default cartRoutes;
