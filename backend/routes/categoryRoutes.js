import express from "express";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../controller/categoryController.js";
import { authenticate, authorize } from "../middleware/authMiddleware.js";

const categoryRoutes = express.Router();

categoryRoutes.get("/", getCategories);

categoryRoutes.post("/", authenticate, authorize("admin"), createCategory);
categoryRoutes.put("/:id", authenticate, authorize("admin"), updateCategory);
categoryRoutes.delete("/:id", authenticate, authorize("admin"), deleteCategory);

export default categoryRoutes;
