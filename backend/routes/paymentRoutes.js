import express from "express";
import {
  createPaymentOrder,
  verifyPaymentSignatureHandler,
  handleRazorpayWebhook,
  getPaymentStatus,
} from "../controller/paymentController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/create-order", authenticate, createPaymentOrder);
router.post("/verify-signature", authenticate, verifyPaymentSignatureHandler);
router.get("/status/:orderId", authenticate, getPaymentStatus);

router.post("/webhook", handleRazorpayWebhook);

export default router;
