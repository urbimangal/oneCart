import SellerProfile from "../model/sellerProfileModel.js";
import User from "../model/userModel.js";
import Order from "../model/orderModel.js";
import SubOrder from "../model/subOrderModel.js";
import Product from "../model/productModel.js";
import Category from "../model/categoryModel.js";
import mongoose from "mongoose";

/**
 * List all seller applications
 * Endpoint: GET /api/admin/sellers
 * Access: Admin Only
 * Query: ?status=pending|approved|rejected|suspended
 */
export const getSellerApplications = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && ["pending", "approved", "rejected", "suspended"].includes(status)) {
      filter.status = status;
    }

    const applications = await SellerProfile.find(filter)
      .populate("user", "name email role createdAt")
      .populate("reviewedBy", "name email")
      .sort({ createdAt: -1 });

    const counts = {
      pending: await SellerProfile.countDocuments({ status: "pending" }),
      approved: await SellerProfile.countDocuments({ status: "approved" }),
      rejected: await SellerProfile.countDocuments({ status: "rejected" }),
      suspended: await SellerProfile.countDocuments({ status: "suspended" }),
      total: await SellerProfile.countDocuments(),
    };

    return res.status(200).json({
      success: true,
      counts,
      applications,
    });
  } catch (error) {
    console.error("getSellerApplications error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while retrieving seller applications.",
    });
  }
};

/**
 * Get details of a single seller application
 * Endpoint: GET /api/admin/sellers/:id
 * Access: Admin Only
 */
export const getSellerApplicationById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid application ID format." });
    }

    const application = await SellerProfile.findById(id)
      .populate("user", "name email role phone createdAt")
      .populate("reviewedBy", "name email");

    if (!application) {
      return res.status(404).json({ success: false, message: "Seller application not found." });
    }

    return res.status(200).json({
      success: true,
      application,
    });
  } catch (error) {
    console.error("getSellerApplicationById error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while retrieving seller application details.",
    });
  }
};

/**
 * Approve a seller application
 * Endpoint: PUT /api/admin/sellers/:id/approve
 * Access: Admin Only
 */
export const approveSellerApplication = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid application ID format." });
    }

    const application = await SellerProfile.findById(id);
    if (!application) {
      return res.status(404).json({ success: false, message: "Seller application not found." });
    }

    // Update SellerProfile to approved
    application.status = "approved";
    application.rejectionReason = "";
    application.reviewedAt = new Date();
    application.reviewedBy = req.user._id;
    await application.save();

    // Elevate user's role to 'seller'
    await User.findByIdAndUpdate(application.user, { role: "seller" });

    return res.status(200).json({
      success: true,
      message: `Seller application for '${application.storeName}' has been successfully approved.`,
      application,
    });
  } catch (error) {
    console.error("approveSellerApplication error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while approving seller application.",
    });
  }
};

/**
 * Reject a seller application
 * Endpoint: PUT /api/admin/sellers/:id/reject
 * Access: Admin Only
 */
export const rejectSellerApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid application ID format." });
    }

    const application = await SellerProfile.findById(id);
    if (!application) {
      return res.status(404).json({ success: false, message: "Seller application not found." });
    }

    // Update SellerProfile to rejected
    application.status = "rejected";
    application.rejectionReason = rejectionReason?.trim() || "Application did not meet seller guidelines.";
    application.reviewedAt = new Date();
    application.reviewedBy = req.user._id;
    await application.save();

    // Ensure user remains 'customer'
    await User.findByIdAndUpdate(application.user, { role: "customer" });

    return res.status(200).json({
      success: true,
      message: `Seller application for '${application.storeName}' has been rejected.`,
      application,
    });
  } catch (error) {
    console.error("rejectSellerApplication error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while rejecting seller application.",
    });
  }
};

/**
 * Suspend an approved seller
 * Endpoint: PUT /api/admin/sellers/:id/suspend
 * Access: Admin Only
 */
export const suspendSeller = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid application ID format." });
    }

    const application = await SellerProfile.findById(id);
    if (!application) {
      return res.status(404).json({ success: false, message: "Seller application not found." });
    }

    application.status = "suspended";
    await application.save();

    return res.status(200).json({
      success: true,
      message: `Seller '${application.storeName}' has been suspended.`,
      application,
    });
  } catch (error) {
    console.error("suspendSeller error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while suspending seller.",
    });
  }
};

/**
 * Platform-Wide Analytics for Executive Admin Dashboard
 * Endpoint: GET /api/admin/analytics
 * Access: Admin Only
 * Query: ?range=7d|30d|90d|all&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
 */
export const getAdminAnalytics = async (req, res) => {
  try {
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

    // 2. Platform Financials (from Order model)
    const financialStats = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          orderStatus: { $ne: "cancelled" },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalPrice" },
          itemsRevenue: { $sum: "$itemsPrice" },
          shippingRevenue: { $sum: "$shippingPrice" },
          totalOrders: { $sum: 1 },
          avgOrderValue: { $avg: "$totalPrice" },
        },
      },
    ]);

    const revenue = financialStats[0]?.totalRevenue || 0;
    const itemsRevenue = financialStats[0]?.itemsRevenue || 0;
    const shippingRevenue = financialStats[0]?.shippingRevenue || 0;
    const totalOrders = financialStats[0]?.totalOrders || 0;
    const avgOrderValue = Math.round((financialStats[0]?.avgOrderValue || 0) * 100) / 100;

    // 3. Platform Order Status Distribution
    const statusCountsRaw = await Order.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
    ]);
    const orderStatuses = {
      pending: 0,
      processing: 0,
      partially_shipped: 0,
      completed: 0,
      cancelled: 0,
    };
    statusCountsRaw.forEach((item) => {
      if (orderStatuses[item._id] !== undefined) {
        orderStatuses[item._id] = item.count;
      }
    });

    // 4. Payment Method & Status Distribution
    const paymentMethodsRaw = await Order.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: "$paymentMethod", count: { $sum: 1 }, total: { $sum: "$totalPrice" } } },
    ]);

    const paymentStatusesRaw = await Order.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: "$paymentStatus", count: { $sum: 1 } } },
    ]);

    // 5. Platform Sales Trend (Daily for visualization)
    const salesTrend = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          orderStatus: { $ne: "cancelled" },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          revenue: { $sum: "$totalPrice" },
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

    // 6. Seller Ecosystem Metrics
    const sellerCounts = {
      total: await SellerProfile.countDocuments(),
      pending: await SellerProfile.countDocuments({ status: "pending" }),
      approved: await SellerProfile.countDocuments({ status: "approved" }),
      rejected: await SellerProfile.countDocuments({ status: "rejected" }),
      suspended: await SellerProfile.countDocuments({ status: "suspended" }),
    };

    // Top Performing Sellers Leaderboard
    const topSellers = await SubOrder.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          fulfillmentStatus: { $ne: "cancelled" },
        },
      },
      {
        $group: {
          _id: "$seller",
          totalRevenue: { $sum: "$totalAmount" },
          totalOrders: { $sum: 1 },
          storeName: { $first: "$sellerStoreName" },
        },
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "userDetails",
        },
      },
      { $unwind: { path: "$userDetails", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          sellerId: "$_id",
          storeName: 1,
          totalRevenue: 1,
          totalOrders: 1,
          sellerName: "$userDetails.name",
          sellerEmail: "$userDetails.email",
          _id: 0,
        },
      },
    ]);

    // 7. Customers & Catalog Metrics
    const customerCount = await User.countDocuments({ role: "customer" });
    const productStats = await Product.aggregate([
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          outOfStock: {
            $sum: {
              $cond: [{ $or: [{ $eq: ["$stock", 0] }, { $eq: ["$status", "out_of_stock"] }] }, 1, 0],
            },
          },
          activeProducts: {
            $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] },
          },
        },
      },
    ]);

    const catalog = {
      totalCustomers: customerCount,
      totalProducts: productStats[0]?.totalProducts || 0,
      activeProducts: productStats[0]?.activeProducts || 0,
      outOfStockProducts: productStats[0]?.outOfStock || 0,
      totalCategories: await Category.countDocuments(),
    };

    // 8. Recent Activity
    const recentOrders = await Order.find()
      .populate("customer", "name email")
      .populate({ path: "subOrders", select: "sellerStoreName totalAmount fulfillmentStatus" })
      .sort({ createdAt: -1 })
      .limit(5);

    const pendingApplications = await SellerProfile.find({ status: "pending" })
      .populate("user", "name email createdAt")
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
        shippingRevenue,
        totalOrders,
        avgOrderValue,
      },
      orderStatuses,
      paymentBreakdown: {
        byMethod: paymentMethodsRaw,
        byStatus: paymentStatusesRaw,
      },
      salesTrend,
      sellers: {
        counts: sellerCounts,
        topSellers,
        pendingApplications,
      },
      catalog,
      recentOrders,
    });
  } catch (error) {
    console.error("getAdminAnalytics error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while computing platform analytics.",
    });
  }
};

