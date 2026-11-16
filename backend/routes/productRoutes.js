import express from "express";
import {
  addProduct,
  getMyProducts,
  getProductById,
  listProduct,
  removeProduct,
  updateProduct,
  updateProductStock,
} from "../controller/productController.js";
import upload from "../middleware/multer.js";
import { authenticate, authorize, verifyApprovedSeller } from "../middleware/authMiddleware.js";

const productRoutes = express.Router();

const uploadFields = upload.fields([
  { name: "images", maxCount: 5 },
  { name: "image1", maxCount: 1 },
  { name: "image2", maxCount: 1 },
  { name: "image3", maxCount: 1 },
  { name: "image4", maxCount: 1 },
]);

// -------------------------------------------------------------
// PUBLIC ROUTES
// -------------------------------------------------------------
// Storefront product catalog (search, filter, sort, paginate)
productRoutes.get("/", listProduct);
productRoutes.get("/list", listProduct); // Backward compatibility for existing frontend

// Single product details
productRoutes.get("/:id", getProductById);

// -------------------------------------------------------------
// SELLER / ADMIN PROTECTED ROUTES
// -------------------------------------------------------------
// Get authenticated seller's own products
productRoutes.get("/seller/my-products", authenticate, verifyApprovedSeller, getMyProducts);

// Create product (Authorized Seller or Admin)
productRoutes.post("/", authenticate, verifyApprovedSeller, uploadFields, addProduct);
productRoutes.post("/addProduct", authenticate, verifyApprovedSeller, uploadFields, addProduct); // Backward compatibility

// Update product (Strict Server-Side Ownership Check)
productRoutes.put("/:id", authenticate, verifyApprovedSeller, uploadFields, updateProduct);

// Quick stock / inventory adjustment
productRoutes.patch("/:id/stock", authenticate, verifyApprovedSeller, updateProductStock);

// Delete product (Strict Server-Side Ownership Check)
productRoutes.delete("/:id", authenticate, authorize("admin", "seller"), removeProduct);
productRoutes.post("/remove/:id", authenticate, authorize("admin", "seller"), removeProduct); // Backward compatibility

export default productRoutes;
