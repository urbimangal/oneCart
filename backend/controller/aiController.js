import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import Product from "../model/productModel.js";
import SellerProfile from "../model/sellerProfileModel.js";
import SubOrder from "../model/subOrderModel.js";
import {
  AiServiceError,
  explainRecommendations,
  extractSearchCriteria,
  generateComparisonInsights,
  getGeminiModel,
  isGeminiConfigured,
} from "../services/geminiService.js";

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildSpaceTolerantRegex = (value) => {
  const flexPattern = escapeRegex(value).replace(/\s+/g, "\\s*");
  const compactPattern = value.replace(/\s+/g, "");
  if (compactPattern !== value) {
    return new RegExp(`^${flexPattern}$`, "i");
  }
  const spacedCamel = escapeRegex(value).replace(/([a-z])([A-Z])/g, "$1\\s*$2");
  return new RegExp(`^${spacedCamel}$`, "i");
};

const buildMongoQueryFromCriteria = (criteria) => {
  const query = { status: "active" };

  if (criteria.category) {
    query.category = new RegExp(`^${escapeRegex(criteria.category)}$`, "i");
  }
  if (criteria.subCategory) {
    query.subCategory = buildSpaceTolerantRegex(criteria.subCategory);
  }
  if (criteria.minPrice !== null || criteria.maxPrice !== null) {
    const priceFilter = {};
    if (criteria.minPrice !== null) priceFilter.$gte = criteria.minPrice;
    if (criteria.maxPrice !== null) priceFilter.$lte = criteria.maxPrice;
    query.price = priceFilter;
  }
  if (criteria.sizes?.length > 0) {
    query.sizes = { $in: criteria.sizes.map((s) => new RegExp(`^${escapeRegex(s)}$`, "i")) };
  }
  if (criteria.inStock) {
    query.stock = { $gt: 0 };
  }
  if (criteria.bestSeller) {
    query.bestSeller = true;
  }
  if (criteria.minRating !== null) {
    query.ratingAverage = { $gte: criteria.minRating };
  }
  if (criteria.keywords?.length > 0) {
    const keywordClauses = criteria.keywords.map((kw) => {
      const rx = new RegExp(escapeRegex(kw), "i");
      return {
        $or: [{ name: rx }, { description: rx }, { category: rx }, { subCategory: rx }],
      };
    });
    if (keywordClauses.length > 0) {
      query.$and = keywordClauses;
    }
  }

  return query;
};

const getSortOption = (sort) => {
  if (sort === "price_asc") return { price: 1 };
  if (sort === "price_desc") return { price: -1 };
  if (sort === "bestseller") return { bestSeller: -1, createdAt: -1 };
  if (sort === "rating") return { ratingAverage: -1, numReviews: -1 };
  return { createdAt: -1 };
};

const handleAiError = (res, err) => {
  if (err instanceof AiServiceError) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
    });
  }
  console.error("aiController error:", err.message || err);
  return res.status(500).json({
    success: false,
    code: "AI_INTERNAL_ERROR",
    message: "An unexpected error occurred while processing your shopping request.",
  });
};

const getOptionalCustomerId = (req) => {
  const token = req.cookies?.token;
  if (!token || !process.env.JWT_SECRET) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.userId || decoded.role === "admin") return null;
    return mongoose.Types.ObjectId.isValid(decoded.userId) ? decoded.userId : null;
  } catch {
    return null;
  }
};

export const getAiStatus = (_req, res) => {
  return res.status(200).json({
    success: true,
    configured: isGeminiConfigured(),
    model: getGeminiModel(),
  });
};

export const aiShoppingAssistant = async (req, res) => {
  try {
    const rawQuery = req.body?.query;
    if (typeof rawQuery !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide a shopping query string.",
      });
    }
    const query = rawQuery.trim();
    if (query.length < 2 || query.length > 300) {
      return res.status(400).json({
        success: false,
        message: "Shopping query must be between 2 and 300 characters.",
      });
    }

    const criteria = await extractSearchCriteria(query);
    const mongoQuery = buildMongoQueryFromCriteria(criteria);
    const sortOption = getSortOption(criteria.sort);

    let products = await Product.find(mongoQuery)
      .populate("seller", "name")
      .sort(sortOption)
      .limit(6);

    // If strict keyword conjunction returned 0, broaden by dropping keywords while keeping explicit budget/category/size/stock constraints
    let relaxed = false;
    if (products.length === 0 && mongoQuery.$and) {
      const relaxedQuery = { ...mongoQuery };
      delete relaxedQuery.$and;
      const hasStructuredFilter = Boolean(
        relaxedQuery.category ||
          relaxedQuery.subCategory ||
          relaxedQuery.price ||
          relaxedQuery.sizes ||
          relaxedQuery.bestSeller ||
          relaxedQuery.ratingAverage
      );
      if (hasStructuredFilter) {
        const relaxedProducts = await Product.find(relaxedQuery)
          .populate("seller", "name")
          .sort(sortOption)
          .limit(6);
        if (relaxedProducts.length > 0) {
          products = relaxedProducts;
          relaxed = true;
        }
      }
    }

    if (products.length === 0) {
      return res.status(200).json({
        success: true,
        query,
        criteria,
        relaxed: false,
        reply:
          "I couldn't find any matching active products in our catalog right now. Try adjusting your budget, category, or keywords.",
        products: [],
      });
    }

    let reply;
    try {
      reply = await explainRecommendations(query, products);
      if (relaxed) {
        reply = `I didn't find an exact keyword match, so here are the closest matching items from our catalog. ${reply}`;
      }
    } catch {
      reply = relaxed
        ? `I didn't find an exact keyword match, so here are ${products.length} close matches from OneCart.`
        : `Here are ${products.length} matching product${products.length === 1 ? "" : "s"} from OneCart.`;
    }

    return res.status(200).json({
      success: true,
      query,
      criteria,
      relaxed,
      reply,
      products,
    });
  } catch (err) {
    return handleAiError(res, err);
  }
};

export const aiNaturalLanguageSearch = async (req, res) => {
  try {
    const rawQuery = req.body?.query;
    if (typeof rawQuery !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide a search query string.",
      });
    }
    const query = rawQuery.trim();
    if (query.length < 2 || query.length > 200) {
      return res.status(400).json({
        success: false,
        message: "Search query must be between 2 and 200 characters.",
      });
    }

    const filters = await extractSearchCriteria(query);
    const mongoQuery = buildMongoQueryFromCriteria(filters);
    const sortOption = getSortOption(filters.sort);

    const products = await Product.find(mongoQuery)
      .populate("seller", "name")
      .sort(sortOption)
      .limit(24);

    return res.status(200).json({
      success: true,
      query,
      filters,
      total: products.length,
      products,
    });
  } catch (err) {
    return handleAiError(res, err);
  }
};

export const aiCompareProducts = async (req, res) => {
  try {
    const { productIds, focus } = req.body || {};
    if (!Array.isArray(productIds)) {
      return res.status(400).json({
        success: false,
        message: "productIds must be an array containing 2 to 3 valid product IDs.",
      });
    }

    const uniqueValidIds = [...new Set(productIds.filter((id) => typeof id === "string" && mongoose.Types.ObjectId.isValid(id)))];
    if (uniqueValidIds.length < 2 || uniqueValidIds.length > 3) {
      return res.status(400).json({
        success: false,
        message: "Please select between 2 and 3 valid products to compare.",
      });
    }

    const products = await Product.find({
      _id: { $in: uniqueValidIds },
      status: { $in: ["active", "out_of_stock"] },
    }).populate("seller", "name");

    if (products.length < 2) {
      return res.status(404).json({
        success: false,
        message: "At least 2 selected products must exist and be publicly available to compare.",
      });
    }

    const sellerIds = products.map((p) => p.seller?._id).filter(Boolean);
    const profiles = await SellerProfile.find({ user: { $in: sellerIds } }).select("user storeName");
    const storeMap = new Map(profiles.map((pr) => [String(pr.user), pr.storeName]));

    const comparisonProducts = products.map((p) => ({
      _id: p._id,
      name: p.name,
      description: p.description,
      price: p.price,
      category: p.category,
      subCategory: p.subCategory,
      sizes: p.sizes || [],
      stock: p.stock,
      status: p.status,
      bestSeller: Boolean(p.bestSeller),
      ratingAverage: Number(p.ratingAverage || 0),
      numReviews: Number(p.numReviews || 0),
      image: p.image1 || p.images?.[0]?.url || "",
      storeName: storeMap.get(String(p.seller?._id)) || p.seller?.name || "Verified Seller",
    }));

    const userFocus = typeof focus === "string" ? focus.trim().slice(0, 160) : "";

    let aiInsights = null;
    let aiAvailable = isGeminiConfigured();
    let aiError = "";

    if (aiAvailable) {
      try {
        aiInsights = await generateComparisonInsights(comparisonProducts, userFocus);
      } catch (err) {
        aiAvailable = false;
        aiError = err instanceof AiServiceError ? err.message : "AI comparison summary is temporarily unavailable.";
      }
    }

    return res.status(200).json({
      success: true,
      products: comparisonProducts,
      aiAvailable,
      aiError,
      aiInsights,
    });
  } catch (err) {
    return handleAiError(res, err);
  }
};

export const getRecommendations = async (req, res) => {
  try {
    const rawRecent = typeof req.query?.recentIds === "string" ? req.query.recentIds : "";
    const recentIds = [
      ...new Set(
        rawRecent
          .split(",")
          .map((id) => id.trim())
          .filter((id) => mongoose.Types.ObjectId.isValid(id))
      ),
    ].slice(0, 10);

    const preferredCategories = new Set();
    const excludeIds = new Set(recentIds);
    let signalSource = "";

    // 1. Authorized past purchase categories for logged-in customer/seller only
    const userId = getOptionalCustomerId(req);
    if (userId) {
      const recentSubOrders = await SubOrder.find({
        customer: userId,
        fulfillmentStatus: { $ne: "cancelled" },
      })
        .sort({ createdAt: -1 })
        .limit(5)
        .select("items.product");

      const orderedProductIds = recentSubOrders
        .flatMap((so) => so.items.map((it) => it.product))
        .filter(Boolean);

      if (orderedProductIds.length > 0) {
        const orderedProducts = await Product.find({ _id: { $in: orderedProductIds } }).select("category");
        orderedProducts.forEach((p) => {
          if (p.category) preferredCategories.add(p.category);
        });
        if (preferredCategories.size > 0) {
          signalSource = "orders";
        }
      }
    }

    // 2. Recently viewed context (non-PII product IDs passed by client)
    if (recentIds.length > 0) {
      const viewedProducts = await Product.find({ _id: { $in: recentIds } }).select("category");
      viewedProducts.forEach((p) => {
        if (p.category) preferredCategories.add(p.category);
      });
      if (!signalSource && viewedProducts.length > 0) {
        signalSource = "browsing";
      }
    }

    let products = [];
    let mode = "catalog";
    let reason = "Popular and newest picks from OneCart's active catalog.";

    if (preferredCategories.size > 0) {
      products = await Product.find({
        status: "active",
        stock: { $gt: 0 },
        category: { $in: Array.from(preferredCategories).map((c) => new RegExp(`^${escapeRegex(c)}$`, "i")) },
        _id: { $nin: Array.from(excludeIds) },
      })
        .populate("seller", "name")
        .sort({ bestSeller: -1, ratingAverage: -1, createdAt: -1 })
        .limit(4);

      if (products.length > 0) {
        mode = "personalized";
        reason =
          signalSource === "orders"
            ? "Based on categories from your past orders and browsing."
            : "Based on categories you recently viewed.";
      }
    }

    // Honest catalog fallback when insufficient personalization signal exists
    if (products.length === 0) {
      products = await Product.find({
        status: "active",
        stock: { $gt: 0 },
      })
        .populate("seller", "name")
        .sort({ bestSeller: -1, ratingAverage: -1, createdAt: -1 })
        .limit(4);
      mode = "catalog";
      reason = "Top active picks from OneCart.";
    }

    return res.status(200).json({
      success: true,
      mode,
      reason,
      products,
    });
  } catch (err) {
    return handleAiError(res, err);
  }
};
