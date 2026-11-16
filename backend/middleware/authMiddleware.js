import jwt from "jsonwebtoken";
import User from "../model/userModel.js";
import SellerProfile from "../model/sellerProfileModel.js";

/**
 * Authentication middleware:
 * Validates JWT from cookie or Authorization header and attaches the authenticated user to req.user
 */
export const authenticate = async (req, res, next) => {
  try {
    let token = req.cookies?.token;

    // Check Authorization header fallback: 'Bearer <token>'
    if (!token && req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please log in to continue.",
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        return res.status(401).json({
          success: false,
          message: "Session has expired. Please log in again.",
        });
      }
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token. Please log in again.",
      });
    }

    // Resolve user from token
    let user;
    if (decoded.userId) {
      user = await User.findById(decoded.userId).select("-password");
    } else if (decoded.email) {
      // Legacy admin token fallback
      user = await User.findOne({ email: decoded.email.toLowerCase() }).select("-password");
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account no longer exists.",
      });
    }

    if (user.status === "suspended") {
      return res.status(403).json({
        success: false,
        message: "Your account has been suspended. Please contact customer support.",
      });
    }

    // Attach user and userId to request object
    req.user = user;
    req.userId = user._id;
    next();
  } catch (error) {
    console.error("authenticate middleware error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server authentication error.",
    });
  }
};

/**
 * Role-based authorization middleware:
 * Ensures the authenticated user possesses at least one of the specified roles.
 * @param  {...string} allowedRoles - e.g. "admin", "seller", "customer"
 */
export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required before role check.",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Requires one of [${allowedRoles.join(", ")}] permissions. Current role: ${req.user.role}`,
      });
    }

    next();
  };
};

/**
 * Seller approval verification middleware:
 * Ensures the user has an approved seller profile in the database.
 * Blocks pending, rejected, or suspended sellers from accessing seller endpoints.
 */
export const verifyApprovedSeller = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    // Admin can bypass seller verification for administrative inspection if needed
    if (req.user.role === "admin") {
      return next();
    }

    const sellerProfile = await SellerProfile.findOne({ user: req.user._id });

    if (!sellerProfile) {
      return res.status(403).json({
        success: false,
        message: "Seller account not found. Please apply to become a seller first.",
      });
    }

    if (sellerProfile.status === "pending") {
      return res.status(403).json({
        success: false,
        message: "Your seller application is currently pending admin review. You cannot access seller dashboard features until approved.",
      });
    }

    if (sellerProfile.status === "rejected") {
      return res.status(403).json({
        success: false,
        message: `Your seller application was rejected. Reason: ${sellerProfile.rejectionReason || "Requirements not met."}`,
      });
    }

    if (sellerProfile.status === "suspended") {
      return res.status(403).json({
        success: false,
        message: "Your seller account has been suspended by an administrator.",
      });
    }

    if (sellerProfile.status !== "approved") {
      return res.status(403).json({
        success: false,
        message: `Seller account is not approved. Current status: ${sellerProfile.status}`,
      });
    }

    // Attach verified seller profile to request
    req.sellerProfile = sellerProfile;
    next();
  } catch (error) {
    console.error("verifyApprovedSeller middleware error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during seller status verification.",
    });
  }
};

