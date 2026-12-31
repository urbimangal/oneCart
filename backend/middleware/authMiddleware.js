import jwt from "jsonwebtoken";
import User from "../model/userModel.js";
import SellerProfile from "../model/sellerProfileModel.js";

const extractBearerToken = (req) => {
  if (req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
    return req.headers.authorization.split(" ")[1];
  }
  return null;
};

const isAdminOrigin = (req) => {
  const origin = String(req.headers?.origin || "").trim().replace(/\/+$/, "");
  if (!origin) return false;
  const adminUrl = String(process.env.ADMIN_URL || "").trim().replace(/\/+$/, "");
  return (
    (adminUrl && origin === adminUrl) ||
    origin === "http://localhost:5174" ||
    origin === "http://127.0.0.1:5174"
  );
};

const createAuthenticator = (resolveCookieToken) => async (req, res, next) => {
  try {
    const token = resolveCookieToken(req) || extractBearerToken(req);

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

    let user;
    if (decoded.userId) {
      user = await User.findById(decoded.userId).select("-password");
    } else if (decoded.email) {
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

export const authenticate = createAuthenticator((req) => req.cookies?.token);

export const authenticateAdmin = createAuthenticator((req) => req.cookies?.admin_token);

export const authenticateProductActor = createAuthenticator((req) => {
  if (isAdminOrigin(req) && req.cookies?.admin_token) {
    return req.cookies.admin_token;
  }
  return req.cookies?.token || req.cookies?.admin_token;
});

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

export const verifyApprovedSeller = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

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

