import mongoose from "mongoose";

const sellerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    storeName: {
      type: String,
      required: [true, "Store name is required"],
      unique: true,
      trim: true,
      minlength: [3, "Store name must be at least 3 characters"],
      maxlength: [60, "Store name cannot exceed 60 characters"],
    },
    storeDescription: {
      type: String,
      trim: true,
      default: "",
    },
    storeLogo: {
      type: String,
      default: "",
    },
    storeBanner: {
      type: String,
      default: "",
    },
    businessEmail: {
      type: String,
      required: [true, "Business email is required"],
      trim: true,
      lowercase: true,
    },
    businessPhone: {
      type: String,
      required: [true, "Business phone is required"],
      trim: true,
    },
    businessAddress: {
      street: { type: String, required: [true, "Street address is required"], trim: true },
      city: { type: String, required: [true, "City is required"], trim: true },
      state: { type: String, required: [true, "State is required"], trim: true },
      postalCode: { type: String, required: [true, "Postal code is required"], trim: true },
      country: { type: String, default: "India", trim: true },
    },
    taxId: {
      type: String,
      required: [true, "Tax ID / GSTIN / PAN is required"],
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending",
      index: true,
    },
    rejectionReason: {
      type: String,
      default: "",
      trim: true,
    },
    reviewedAt: {
      type: Date,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

const SellerProfile = mongoose.model("SellerProfile", sellerProfileSchema);
export default SellerProfile;

