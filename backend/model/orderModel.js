import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Customer reference is required"],
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    shippingAddress: {
      fullName: { type: String, required: [true, "Recipient full name is required"], trim: true },
      phone: { type: String, required: [true, "Contact phone is required"], trim: true },
      street: { type: String, required: [true, "Street address is required"], trim: true },
      city: { type: String, required: [true, "City is required"], trim: true },
      state: { type: String, required: [true, "State is required"], trim: true },
      postalCode: { type: String, required: [true, "Postal code is required"], trim: true },
      country: { type: String, default: "India", trim: true },
    },
    paymentMethod: {
      type: String,
      enum: ["COD", "Razorpay", "Card", "UPI"],
      default: "COD",
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
      index: true,
    },
    paymentDetails: {
      transactionId: { type: String, default: "" },
      paidAt: { type: Date },
    },
    razorpayOrderId: {
      type: String,
      default: "",
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      default: "",
      index: true,
    },
    razorpaySignature: {
      type: String,
      default: "",
    },
    paymentFailureReason: {
      type: String,
      default: "",
    },
    itemsPrice: {
      type: Number,
      required: true,
      min: [0, "Items price cannot be negative"],
    },
    shippingPrice: {
      type: Number,
      required: true,
      default: 40,
      min: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: [0, "Total price cannot be negative"],
    },
    orderStatus: {
      type: String,
      enum: ["pending", "processing", "partially_shipped", "completed", "cancelled"],
      default: "processing",
      index: true,
    },
    subOrders: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "SubOrder",
      },
    ],
    cancelledAt: { type: Date },
    cancellationReason: { type: String, default: "" },
  },
  { timestamps: true }
);

// Compound indexes for optimal customer order queries and administrative analytics
orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });

const Order = mongoose.model("Order", orderSchema);
export default Order;
