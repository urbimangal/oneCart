import Product from "../model/productModel.js";
import SellerProfile from "../model/sellerProfileModel.js";
import { uploadToCloudinary, deleteFromCloudinary } from "../config/cloudinary.js";
import mongoose from "mongoose";

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const VALID_PRODUCT_STATUSES = ["active", "draft", "out_of_stock", "archived"];

const processUploadedImages = async (req) => {
  const images = [];

  if (req.files?.images && Array.isArray(req.files.images)) {
    for (const file of req.files.images) {
      const uploadResult = await uploadToCloudinary(file.path);
      if (uploadResult) images.push(uploadResult);
    }
  }

  const legacyKeys = ["image1", "image2", "image3", "image4"];
  for (const key of legacyKeys) {
    if (req.files?.[key] && req.files[key][0]) {
      const uploadResult = await uploadToCloudinary(req.files[key][0].path);
      if (uploadResult) images.push(uploadResult);
    }
  }

  if (req.file) {
    const uploadResult = await uploadToCloudinary(req.file.path);
    if (uploadResult) images.push(uploadResult);
  }

  return images;
};

export const addProduct = async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      category,
      subCategory,
      sizes,
      stock,
      bestSeller,
      status,
    } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ success: false, message: "Product name must be at least 2 characters." });
    }

    if (!description || description.trim().length < 5) {
      return res.status(400).json({ success: false, message: "Product description must be at least 5 characters." });
    }

    const parsedPrice = Number(price);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      return res.status(400).json({ success: false, message: "Product price must be a valid positive number." });
    }

    if (!category || category.trim().length === 0) {
      return res.status(400).json({ success: false, message: "Product category is required." });
    }

    const parsedStock = stock !== undefined && stock !== "" ? Number(stock) : 0;
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      return res.status(400).json({ success: false, message: "Stock quantity must be a non-negative integer." });
    }

    if (status !== undefined && !VALID_PRODUCT_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid product status. Allowed: ${VALID_PRODUCT_STATUSES.join(", ")}.` });
    }

    let sellerId = req.user._id;
    if (req.user.role === "admin" && req.body.sellerId) {
      if (mongoose.Types.ObjectId.isValid(req.body.sellerId)) {
        sellerId = req.body.sellerId;
      }
    }

    let parsedSizes = [];
    if (sizes) {
      if (typeof sizes === "string") {
        try {
          parsedSizes = JSON.parse(sizes);
        } catch (e) {
          parsedSizes = sizes.split(",").map((s) => s.trim()).filter(Boolean);
        }
      } else if (Array.isArray(sizes)) {
        parsedSizes = sizes;
      }
    }

    const images = await processUploadedImages(req);

    if (images.length === 0) {
      images.push({
        url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800",
        public_id: "placeholder",
      });
    }

    const productData = {
      seller: sellerId,
      name: name.trim(),
      description: description.trim(),
      price: parsedPrice,
      category: category.trim(),
      subCategory: subCategory?.trim() || "",
      sizes: parsedSizes,
      stock: parsedStock,
      status: status || (parsedStock > 0 ? "active" : "out_of_stock"),
      bestSeller: bestSeller === true || bestSeller === "true",
      images,
      image1: images[0]?.url || "",
      image2: images[1]?.url || "",
      image3: images[2]?.url || "",
      image4: images[3]?.url || "",
      date: Date.now(),
    };

    const product = await Product.create(productData);

    if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") {
      console.log("[ProductAPI] Product saved to MongoDB:", {
        id: String(product._id),
        name: product.name,
        category: product.category,
        subCategory: product.subCategory,
        price: product.price,
        stock: product.stock,
        status: product.status,
        bestSeller: product.bestSeller,
        imagesCount: product.images?.length || 0,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Product created successfully.",
      product,
    });
  } catch (error) {
    console.error("addProduct error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while creating product." });
  }
};

export const listProduct = async (req, res) => {
  try {
    const {
      page,
      limit,
      search,
      category,
      subCategory,
      minPrice,
      maxPrice,
      seller,
      inStock,
      bestSeller,
      minRating,
      sizes,
      sort,
      status,
    } = req.query;

    const query = {};

    if (status && ["active", "out_of_stock"].includes(status)) {
      query.status = status;
    } else {
      query.status = "active";
    }

    if (search && search.trim()) {
      const term = escapeRegex(search.trim());
      query.$or = [
        { name: { $regex: term, $options: "i" } },
        { description: { $regex: term, $options: "i" } },
        { category: { $regex: term, $options: "i" } },
        { subCategory: { $regex: term, $options: "i" } },
      ];
    }

    if (category) {
      const categories = category.split(",").map((c) => c.trim()).filter(Boolean);
      if (categories.length > 0) {
        query.category = { $in: categories.map((c) => new RegExp(`^${escapeRegex(c)}$`, "i")) };
      }
    }

    if (subCategory) {
      const subCategories = subCategory.split(",").map((c) => c.trim()).filter(Boolean);
      if (subCategories.length > 0) {
        query.subCategory = {
          $in: subCategories.map((c) => {
            const flexPattern = escapeRegex(c).replace(/\s+/g, "\\s*");
            const compactPattern = c.replace(/\s+/g, "");
            if (compactPattern !== c) {
              return new RegExp(`^${flexPattern}$`, "i");
            }
            const spacedCamel = escapeRegex(c).replace(/([a-z])([A-Z])/g, "$1\\s*$2");
            return new RegExp(`^${spacedCamel}$`, "i");
          }),
        };
      }
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceFilter = {};
      if (minPrice !== undefined && minPrice !== "" && !isNaN(Number(minPrice))) {
        priceFilter.$gte = Number(minPrice);
      }
      if (maxPrice !== undefined && maxPrice !== "" && !isNaN(Number(maxPrice))) {
        priceFilter.$lte = Number(maxPrice);
      }
      if (Object.keys(priceFilter).length > 0) {
        query.price = priceFilter;
      }
    }

    if (seller && mongoose.Types.ObjectId.isValid(seller)) {
      query.seller = seller;
    }

    if (inStock === "true" || inStock === true) {
      query.stock = { $gt: 0 };
    }

    if (bestSeller === "true" || bestSeller === true) {
      query.bestSeller = true;
    }

    if (minRating !== undefined && minRating !== "" && !isNaN(Number(minRating))) {
      const ratingThreshold = Math.max(0, Math.min(5, Number(minRating)));
      if (ratingThreshold > 0) {
        query.ratingAverage = { $gte: ratingThreshold };
      }
    }

    if (sizes) {
      const sizeList = String(sizes).split(",").map((s) => s.trim()).filter(Boolean);
      if (sizeList.length > 0) {
        query.sizes = { $in: sizeList.map((s) => new RegExp(`^${escapeRegex(s)}$`, "i")) };
      }
    }

    let sortOption = { createdAt: -1 };
    if (sort === "price_asc" || sort === "low-high" || sort === "lowToHigh") {
      sortOption = { price: 1 };
    } else if (sort === "price_desc" || sort === "high-low" || sort === "highToLow") {
      sortOption = { price: -1 };
    } else if (sort === "bestseller" || sort === "popular") {
      sortOption = { bestSeller: -1, createdAt: -1 };
    } else if (sort === "rating") {
      sortOption = { ratingAverage: -1, numReviews: -1 };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const isLegacyCall = req.originalUrl.includes("/api/product/list") && !page && !limit;
    const isDevDebug = process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test";

    if (isLegacyCall) {
      const allProducts = await Product.find(query)
        .populate("seller", "name")
        .sort(sortOption);

      if (isDevDebug) {
        console.log("[ProductAPI] GET", req.originalUrl, {
          statusFilter: query.status,
          returned: allProducts.length,
          responseFormat: "array",
        });
        if (allProducts.length === 0) {
          const totalAll = await Product.countDocuments();
          const outOfStockCount = await Product.countDocuments({ status: "out_of_stock" });
          const draftCount = await Product.countDocuments({ status: "draft" });
          const archivedCount = await Product.countDocuments({ status: "archived" });
          console.log("[ProductAPI] Empty result breakdown:", {
            totalInCollection: totalAll,
            outOfStock: outOfStockCount,
            draft: draftCount,
            archived: archivedCount,
          });
        }
      }

      return res.status(200).json(allProducts);
    }

    const totalProducts = await Product.countDocuments(query);
    const products = await Product.find(query)
      .populate("seller", "name")
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum);

    const totalPages = Math.ceil(totalProducts / limitNum) || 1;

    if (isDevDebug) {
      console.log("[ProductAPI] GET", req.originalUrl, {
        statusFilter: query.status,
        totalMatched: totalProducts,
        returned: products.length,
        page: pageNum,
        limit: limitNum,
        responseFormat: "paginated",
      });
    }

    return res.status(200).json({
      success: true,
      total: totalProducts,
      page: pageNum,
      limit: limitNum,
      totalPages,
      hasPrevPage: pageNum > 1,
      hasNextPage: pageNum < totalPages,
      products,
    });
  } catch (error) {
    console.error("listProduct error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while retrieving products." });
  }
};

export const getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID format." });
    }

    const product = await Product.findById(id).populate("seller", "name");
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    let sellerStore = null;
    if (product.seller) {
      sellerStore = await SellerProfile.findOne({ user: product.seller._id }).select(
        "storeName storeDescription storeLogo"
      );
    }

    return res.status(200).json({
      success: true,
      product,
      sellerStore,
    });
  } catch (error) {
    console.error("getProductById error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while retrieving product." });
  }
};

export const getMyProducts = async (req, res) => {
  try {
    const { page, limit, status, search } = req.query;
    const query = { seller: req.user._id };

    if (status) {
      query.status = status;
    }

    if (search && search.trim()) {
      query.name = { $regex: escapeRegex(search.trim()), $options: "i" };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const totalProducts = await Product.countDocuments(query);
    const products = await Product.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const totalPages = Math.ceil(totalProducts / limitNum) || 1;

    return res.status(200).json({
      success: true,
      total: totalProducts,
      page: pageNum,
      limit: limitNum,
      totalPages,
      products,
    });
  } catch (error) {
    console.error("getMyProducts error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while fetching seller products." });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID format." });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    const isOwner = product.seller.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You do not have permission to modify this product.",
      });
    }

    const {
      name,
      description,
      price,
      category,
      subCategory,
      sizes,
      stock,
      status,
      bestSeller,
    } = req.body;

    if (name) product.name = name.trim();
    if (description) product.description = description.trim();
    if (price !== undefined) {
      const p = Number(price);
      if (isNaN(p) || p <= 0) {
        return res.status(400).json({ success: false, message: "Price must be a valid positive number." });
      }
      product.price = p;
    }
    if (category) product.category = category.trim();
    if (subCategory !== undefined) product.subCategory = subCategory.trim();
    if (stock !== undefined) {
      const s = Number(stock);
      if (!Number.isInteger(s) || s < 0) {
        return res.status(400).json({ success: false, message: "Stock must be a non-negative integer." });
      }
      product.stock = s;
    }
    if (sizes) {
      if (typeof sizes === "string") {
        try {
          product.sizes = JSON.parse(sizes);
        } catch (e) {
          product.sizes = sizes.split(",").map((sz) => sz.trim()).filter(Boolean);
        }
      } else if (Array.isArray(sizes)) {
        product.sizes = sizes;
      }
    }
    if (status) {
      if (!VALID_PRODUCT_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: `Invalid status. Must be one of: ${VALID_PRODUCT_STATUSES.join(", ")}.` });
      }
      product.status = status;
    }
    if (bestSeller !== undefined) product.bestSeller = bestSeller === true || bestSeller === "true";

    const newImages = await processUploadedImages(req);
    if (newImages.length > 0) {
      product.images = [...product.images, ...newImages];
      product.image1 = product.images[0]?.url || "";
      product.image2 = product.images[1]?.url || "";
      product.image3 = product.images[2]?.url || "";
      product.image4 = product.images[3]?.url || "";
    }

    await product.save();

    return res.status(200).json({
      success: true,
      message: "Product updated successfully.",
      product,
    });
  } catch (error) {
    console.error("updateProduct error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while updating product." });
  }
};

export const updateProductStock = async (req, res) => {
  try {
    const { id } = req.params;
    const { stock } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID format." });
    }

    const parsedStock = Number(stock);
    if (stock === undefined || isNaN(parsedStock) || parsedStock < 0) {
      return res.status(400).json({ success: false, message: "Valid non-negative stock quantity is required." });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    const isOwner = product.seller.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You do not own this product.",
      });
    }

    product.stock = parsedStock;
    if (parsedStock === 0 && product.status === "active") {
      product.status = "out_of_stock";
    } else if (parsedStock > 0 && product.status === "out_of_stock") {
      product.status = "active";
    }

    await product.save();

    return res.status(200).json({
      success: true,
      message: "Inventory stock updated successfully.",
      productId: product._id,
      stock: product.stock,
      status: product.status,
    });
  } catch (error) {
    console.error("updateProductStock error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while updating stock." });
  }
};

export const removeProduct = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID format." });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    const isOwner = product.seller.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You do not have permission to delete this product.",
      });
    }

    if (product.images && product.images.length > 0) {
      for (const img of product.images) {
        if (img.public_id && img.public_id !== "placeholder") {
          await deleteFromCloudinary(img.public_id);
        }
      }
    }

    await Product.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: `Product '${product.name}' was successfully removed.`,
      product,
    });
  } catch (error) {
    console.error("removeProduct error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while deleting product." });
  }
};

export const adminGetProducts = async (req, res) => {
  try {
    const { page, limit, status, search, seller } = req.query;
    const query = {};

    if (status) query.status = status;
    if (seller && mongoose.Types.ObjectId.isValid(seller)) query.seller = seller;
    if (search && search.trim()) {
      query.name = { $regex: escapeRegex(search.trim()), $options: "i" };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const totalProducts = await Product.countDocuments(query);
    const products = await Product.find(query)
      .populate("seller", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const totalPages = Math.ceil(totalProducts / limitNum) || 1;

    return res.status(200).json({
      success: true,
      total: totalProducts,
      page: pageNum,
      limit: limitNum,
      totalPages,
      products,
    });
  } catch (error) {
    console.error("adminGetProducts error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while fetching admin products." });
  }
};

export const adminModerateProductStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID format." });
    }

    const validStatuses = ["active", "draft", "out_of_stock", "archived"];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: [${validStatuses.join(", ")}]`,
      });
    }

    const product = await Product.findByIdAndUpdate(id, { status }, { returnDocument: "after" });
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    return res.status(200).json({
      success: true,
      message: `Product status updated to '${status}'.`,
      product,
    });
  } catch (error) {
    console.error("adminModerateProductStatus error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while moderating product status." });
  }
};
