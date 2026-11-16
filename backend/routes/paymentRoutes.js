import express from "express";
import {
  createPaymentOrder,
  verifyPaymentSignatureHandler,
  handleRazorpayWebhook,
  getPaymentStatus,
} from "../controller/paymentController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const router = express.Router();

// Customer endpoints
router.post("/create-order", authenticate, createPaymentOrder);
router.post("/verify-signature", authenticate, verifyPaymentSignatureHandler);
router.get("/status/:orderId", authenticate, getPaymentStatus);

// Public webhook endpoint dispatched by Razorpay
router.post("/webhook", handleRazorpayWebhook);

export default router;
