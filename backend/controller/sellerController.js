import SellerProfile from "../model/sellerProfileModel.js";
import SubOrder from "../model/subOrderModel.js";
import Product from "../model/productModel.js";
import mongoose from "mongoose";
import validator from "validator";

/**
 * Apply for a seller account
 * Endpoint: POST /api/sellers/apply
 * Access: Authenticated Customer
 */
export const applySeller = async (req, res) => {
  try {
    const {
      storeName,
      storeDescription,
      businessEmail,
      businessPhone,
      businessAddress,
      taxId,
    } = req.body;

    // Validation
    if (!storeName || storeName.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: "Store name must be at least 3 characters long.",
      });
    }

    if (!businessEmail || !validator.isEmail(businessEmail)) {
      return res.status(400).json({
        success: false,
        message: "A valid business email address is required.",
      });
    }

    if (!businessPhone || businessPhone.trim().length < 7) {
      return res.status(400).json({
        success: false,
        message: "A valid business contact phone number is required.",
      });
    }

    if (!taxId || taxId.trim().length < 4) {
      return res.status(400).json({
        success: false,
        message: "Tax ID / GSTIN / PAN is required.",
      });
    }

    if (
      !businessAddress ||
      !businessAddress.street ||
      !businessAddress.city ||
      !businessAddress.state ||
      !businessAddress.postalCode
    ) {
      return res.status(400).json({
        success: false,
        message: "Complete business address (street, city, state, postal code) is required.",
      });
    }

    // Check store name uniqueness
    const existingStore = await SellerProfile.findOne({
      storeName: { $regex: new RegExp(`^${storeName.trim()}$`, "i") },
      user: { $ne: req.user._id },
    });
    if (existingStore) {
      return res.status(400).json({
        success: false,
        message: "This store name is already registered by another vendor. Please choose a different name.",
      });
    }

    // Check if current user already has an application
    const existingApplication = await SellerProfile.findOne({ user: req.user._id });
    if (existingApplication) {
      if (existingApplication.status === "pending") {
        return res.status(400).json({
          success: false,
          message: "You already have a pending seller application under review.",
          status: "pending",
        });
      }
      if (existingApplication.status === "approved") {
        return res.status(400).json({
          success: false,
          message: "You are already an approved seller.",
          status: "approved",
        });
      }
      if (existingApplication.status === "suspended") {
        return res.status(403).json({
          success: false,
          message: "Your seller account is suspended. Please contact platform administrators.",
          status: "suspended",
        });
      }

      // If previously rejected, allow re-application by updating profile back to pending
      existingApplication.storeName = storeName.trim();
      existingApplication.storeDescription = storeDescription?.trim() || "";
      existingApplication.businessEmail = businessEmail.toLowerCase().trim();
      existingApplication.businessPhone = businessPhone.trim();
      existingApplication.businessAddress = businessAddress;
      existingApplication.taxId = taxId.trim();
      existingApplication.status = "pending";
      existingApplication.rejectionReason = "";
      existingApplication.reviewedAt = undefined;
      existingApplication.reviewedBy = undefined;

      await existingApplication.save();

      return res.status(200).json({
        success: true,
        message: "Seller application re-submitted successfully and is pending administrator review.",
        application: existingApplication,
      });
    }

    // Create new seller profile
    const newProfile = await SellerProfile.create({
      user: req.user._id,
      storeName: storeName.trim(),
      storeDescription: storeDescription?.trim() || "",
      businessEmail: businessEmail.toLowerCase().trim(),
      businessPhone: businessPhone.trim(),
      businessAddress,
      taxId: taxId.trim(),
      status: "pending",
    });

    return res.status(201).json({
      success: true,
      message: "Seller application submitted successfully and is pending administrator review.",
      application: newProfile,
    });
  } catch (error) {
    console.error("applySeller error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while submitting seller application.",
    });
  }
};

/**
 * Get current user's seller application status and profile
 * Endpoint: GET /api/sellers/profile
 * Access: Authenticated User
 */
export const getSellerProfile = async (req, res) => {
  try {
    const profile = await SellerProfile.findOne({ user: req.user._id });
    if (!profile) {
      return res.status(200).json({
        success: true,
        hasApplied: false,
        status: null,
      });
    }

    return res.status(200).json({
      success: true,
      hasApplied: true,
      status: profile.status,
      profile,
    });
  } catch (error) {
    console.error("getSellerProfile error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while retrieving seller profile.",
    });
  }
};

/**
 * Seller Dashboard Protected API
 * Endpoint: GET /api/sellers/dashboard
 * Access: Approved Sellers & Admin
 */
export const getSellerDashboard = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: `Welcome to the Seller Portal, ${req.sellerProfile?.storeName || req.user.name}!`,
      seller: {
        storeName: req.sellerProfile?.storeName,
        status: req.sellerProfile?.status,
        businessEmail: req.sellerProfile?.businessEmail,
      },
    });
  } catch (error) {
    console.error("getSellerDashboard error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while loading seller dashboard.",
    });
  }
};

/**
 * Seller Analytics & Performance Metrics
 * Endpoint: GET /api/sellers/analytics
 * Access: Approved Seller (strictly isolated to own store data)
 * Query: ?range=7d|30d|90d|all&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
 */
export const getSellerAnalytics = async (req, res) => {
  try {
    const sellerId = new mongoose.Types.ObjectId(req.userId);
    const { range, startDate, endDate } = req.query;

    // 1. Calculate Date Range
    const now = new Date();
    let start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // default 30d
    let end = now;

    if (startDate && endDate) {
      start = new Date(startDate);
      end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
    } else if (range === "7d") {
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === "30d") {
      start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (range === "90d") {
      start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    } else if (range === "all") {
      start = new Date(0);
    }

    // 2. Financial Summary (excluding cancelled orders)
    const financialSummary = await SubOrder.aggregate([
      {
        $match: {
          seller: sellerId,
          createdAt: { $gte: start, $lte: end },
          fulfillmentStatus: { $ne: "cancelled" },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalAmount" },
          itemsRevenue: { $sum: "$subtotal" },
          totalOrders: { $sum: 1 },
          avgOrderValue: { $avg: "$totalAmount" },
        },
      },
    ]);

    const revenue = financialSummary[0]?.totalRevenue || 0;
    const itemsRevenue = financialSummary[0]?.itemsRevenue || 0;
    const totalOrders = financialSummary[0]?.totalOrders || 0;
    const avgOrderValue = Math.round((financialSummary[0]?.avgOrderValue || 0) * 100) / 100;

    // 3. Orders Breakdown by Status (all statuses in range)
    const statusBreakdownRaw = await SubOrder.aggregate([
      {
        $match: {
          seller: sellerId,
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: "$fulfillmentStatus",
          count: { $sum: 1 },
        },
      },
    ]);

    const statusBreakdown = {
      pending: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    statusBreakdownRaw.forEach((item) => {
      if (statusBreakdown[item._id] !== undefined) {
        statusBreakdown[item._id] = item.count;
      }
    });

    // 4. Sales Timeline (daily trend for visualization)
    const salesTrend = await SubOrder.aggregate([
      {
        $match: {
          seller: sellerId,
          createdAt: { $gte: start, $lte: end },
          fulfillmentStatus: { $ne: "cancelled" },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          revenue: { $sum: "$totalAmount" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          date: "$_id",
          revenue: 1,
          orders: 1,
          _id: 0,
        },
      },
    ]);

    // 5. Inventory Health Metrics
    const inventoryStats = await Product.aggregate([
      { $match: { seller: sellerId } },
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalStockUnits: { $sum: "$stock" },
          outOfStock: {
            $sum: {
              $cond: [{ $or: [{ $eq: ["$stock", 0] }, { $eq: ["$status", "out_of_stock"] }] }, 1, 0],
            },
          },
          lowStock: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gt: ["$stock", 0] },
                    { $lte: ["$stock", 5] },
                    { $ne: ["$status", "out_of_stock"] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          inStock: {
            $sum: {
              $cond: [{ $and: [{ $gt: ["$stock", 5] }, { $eq: ["$status", "active"] }] }, 1, 0],
            },
          },
        },
      },
    ]);

    const inventory = inventoryStats[0] || {
      totalProducts: 0,
      totalStockUnits: 0,
      outOfStock: 0,
      lowStock: 0,
      inStock: 0,
    };

    // 6. Top Selling Products
    const topProducts = await SubOrder.aggregate([
      {
        $match: {
          seller: sellerId,
          createdAt: { $gte: start, $lte: end },
          fulfillmentStatus: { $ne: "cancelled" },
        },
      },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.product",
          name: { $first: "$items.name" },
          image: { $first: "$items.image" },
          price: { $first: "$items.price" },
          unitsSold: { $sum: "$items.quantity" },
          revenue: { $sum: "$items.subtotal" },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
      {
        $project: {
          productId: "$_id",
          name: 1,
          image: 1,
          price: 1,
          unitsSold: 1,
          revenue: 1,
          _id: 0,
        },
      },
    ]);

    // 7. Recent Sub-Orders (limit 5)
    const recentOrders = await SubOrder.find({ seller: sellerId })
      .populate("customer", "name email phone")
      .populate("parentOrder", "orderNumber paymentStatus paymentMethod shippingAddress")
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      success: true,
      timeframe: {
        range: range || "30d",
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      },
      summary: {
        totalRevenue: revenue,
        itemsRevenue,
        totalOrders,
        avgOrderValue,
      },
      statusBreakdown,
      salesTrend,
      inventory: {
        totalProducts: inventory.totalProducts,
        totalStockUnits: inventory.totalStockUnits,
        inStock: inventory.inStock,
        lowStock: inventory.lowStock,
        outOfStock: inventory.outOfStock,
      },
      topProducts,
      recentOrders,
    });
  } catch (error) {
    console.error("getSellerAnalytics error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while computing seller analytics.",
    });
  }
};

