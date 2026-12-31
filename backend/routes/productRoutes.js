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
import {
  authenticate,
  authenticateProductActor,
  authorize,
  verifyApprovedSeller,
} from "../middleware/authMiddleware.js";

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

productRoutes.post("/", authenticateProductActor, verifyApprovedSeller, uploadFields, addProduct);
productRoutes.post("/addProduct", authenticateProductActor, verifyApprovedSeller, uploadFields, addProduct);

productRoutes.put("/:id", authenticateProductActor, verifyApprovedSeller, uploadFields, updateProduct);

productRoutes.patch("/:id/stock", authenticateProductActor, verifyApprovedSeller, updateProductStock);

productRoutes.delete("/:id", authenticateProductActor, authorize("admin", "seller"), removeProduct);
productRoutes.post("/remove/:id", authenticateProductActor, authorize("admin", "seller"), removeProduct);

export default productRoutes;
