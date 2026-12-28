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

cartRoutes.use(authenticate);

cartRoutes.get("/", getCartDetails);
cartRoutes.get("/details", getCartDetails);
cartRoutes.post("/items", addToCart);
cartRoutes.put("/items", updateCart);
cartRoutes.delete("/", clearCart);

cartRoutes.post("/get", getUserCart);
cartRoutes.post("/add", addToCart);
cartRoutes.post("/update", updateCart);

export default cartRoutes;
