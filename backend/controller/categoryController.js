import Category from "../model/categoryModel.js";
import mongoose from "mongoose";

/**
 * Get all active categories (Public)
 * Endpoint: GET /api/categories
 */
export const getCategories = async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 });
    return res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    console.error("getCategories error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while fetching categories." });
  }
};

/**
 * Create a new category (Admin Only)
 * Endpoint: POST /api/categories
 */
export const createCategory = async (req, res) => {
  try {
    const { name, description, image } = req.body;
    if (!name || name.trim().length < 2) {
      return res.status(400).json({ success: false, message: "Category name must be at least 2 characters long." });
    }

    const existing = await Category.findOne({ name: { $regex: new RegExp(`^${name.trim()}$`, "i") } });
    if (existing) {
      return res.status(400).json({ success: false, message: "A category with this name already exists." });
    }

    const category = await Category.create({
      name: name.trim(),
      description: description?.trim() || "",
      image: image || "",
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      category,
    });
  } catch (error) {
    console.error("createCategory error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while creating category." });
  }
};

/**
 * Update an existing category (Admin Only)
 * Endpoint: PUT /api/categories/:id
 */
export const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid category ID format." });
    }

    const { name, description, image, isActive } = req.body;
    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({ success: false, message: "Category not found." });
    }

    if (name) category.name = name.trim();
    if (description !== undefined) category.description = description.trim();
    if (image !== undefined) category.image = image;
    if (isActive !== undefined) category.isActive = Boolean(isActive);

    await category.save();

    return res.status(200).json({
      success: true,
      message: "Category updated successfully.",
      category,
    });
  } catch (error) {
    console.error("updateCategory error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while updating category." });
  }
};

/**
 * Delete a category (Admin Only)
 * Endpoint: DELETE /api/categories/:id
 */
export const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid category ID format." });
    }

    const category = await Category.findByIdAndDelete(id);
    if (!category) {
      return res.status(404).json({ success: false, message: "Category not found." });
    }

    return res.status(200).json({
      success: true,
      message: `Category '${category.name}' deleted successfully.`,
    });
  } catch (error) {
    console.error("deleteCategory error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while deleting category." });
  }
};
