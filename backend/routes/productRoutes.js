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

productRoutes.get("/", listProduct);
productRoutes.get("/list", listProduct);

productRoutes.get("/:id", getProductById);

productRoutes.get("/seller/my-products", authenticate, verifyApprovedSeller, getMyProducts);

productRoutes.post("/", authenticate, verifyApprovedSeller, uploadFields, addProduct);
productRoutes.post("/addProduct", authenticate, verifyApprovedSeller, uploadFields, addProduct);

productRoutes.put("/:id", authenticate, verifyApprovedSeller, uploadFields, updateProduct);

productRoutes.patch("/:id/stock", authenticate, verifyApprovedSeller, updateProductStock);

productRoutes.delete("/:id", authenticate, authorize("admin", "seller"), removeProduct);
productRoutes.post("/remove/:id", authenticate, authorize("admin", "seller"), removeProduct);

export default productRoutes;
