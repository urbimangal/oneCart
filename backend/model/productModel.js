import mongoose from "mongoose";

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    public_id: { type: String, default: "" },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Seller reference is required"],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Product description is required"],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, "Product price is required"],
      min: [0, "Price cannot be negative"],
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
      index: true,
    },
    subCategory: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    sizes: [
      {
        type: String,
        trim: true,
      },
    ],
    stock: {
      type: Number,
      required: [true, "Stock inventory quantity is required"],
      min: [0, "Stock cannot be negative"],
      default: 0,
      index: true,
    },
    status: {
      type: String,
      enum: ["draft", "active", "out_of_stock", "archived"],
      default: "active",
      index: true,
    },
    images: [imageSchema],
    // Backward-compatibility image fields for existing frontend pages (Card, Detail, Cart, Lists)
    image1: { type: String, default: "" },
    image2: { type: String, default: "" },
    image3: { type: String, default: "" },
    image4: { type: String, default: "" },

    bestSeller: {
      type: Boolean,
      default: false,
      index: true,
    },
    ratingAverage: {
      type: Number,
      default: 0,
      min: [0, "Rating cannot be less than 0"],
      max: [5, "Rating cannot be greater than 5"],
    },
    numReviews: {
      type: Number,
      default: 0,
      min: 0,
    },
    date: {
      type: Number,
      default: () => Date.now(),
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Pre-save hook: sync image1..4 with images array for 100% backward compatibility
productSchema.pre("save", function () {
  if (this.images && this.images.length > 0) {
    if (!this.image1 && this.images[0]) this.image1 = this.images[0].url;
    if (!this.image2 && this.images[1]) this.image2 = this.images[1].url;
    if (!this.image3 && this.images[2]) this.image3 = this.images[2].url;
    if (!this.image4 && this.images[3]) this.image4 = this.images[3].url;
  }
  // Automatically adjust status if stock reaches 0
  if (this.stock === 0 && this.status === "active") {
    this.status = "out_of_stock";
  } else if (this.stock > 0 && this.status === "out_of_stock") {
    this.status = "active";
  }
});

// Full-text search index across name, description, category, and subcategory
productSchema.index({
  name: "text",
  description: "text",
  category: "text",
  subCategory: "text",
});

// Compound indexes for optimal catalog querying and filtering
productSchema.index({ category: 1, price: 1 });
productSchema.index({ seller: 1, status: 1 });
productSchema.index({ status: 1, createdAt: -1 });

const Product = mongoose.model("Product", productSchema);
export default Product;
