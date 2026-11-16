import mongoose from "mongoose";

const paymentTransactionSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    paymentGateway: {
      type: String,
      enum: ["razorpay", "cod"],
      default: "razorpay",
    },
    razorpayOrderId: {
      type: String,
      index: true,
      default: "",
    },
    razorpayPaymentId: {
      type: String,
      index: true,
      default: "",
    },
    razorpaySignature: {
      type: String,
      default: "",
    },
    amount: {
      type: Number,
      required: true,
      min: [0, "Transaction amount cannot be negative"],
    },
    currency: {
      type: String,
      default: "INR",
    },
    status: {
      type: String,
      enum: ["created", "pending", "authorized", "captured", "failed", "refunded"],
      default: "created",
      index: true,
    },
    method: {
      type: String,
      default: "",
    },
    bank: {
      type: String,
      default: "",
    },
    wallet: {
      type: String,
      default: "",
    },
    vpa: {
      type: String,
      default: "",
    },
    errorCode: {
      type: String,
      default: "",
    },
    errorDescription: {
      type: String,
      default: "",
    },
    notes: {
      type: Map,
      of: String,
    },
  },
  { timestamps: true }
);

const PaymentTransaction = mongoose.model("PaymentTransaction", paymentTransactionSchema);
export default PaymentTransaction;
