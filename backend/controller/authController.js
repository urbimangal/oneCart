import User from "../model/userModel.js";
import validator from "validator";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { generateToken } from "../config/token.js";
import { verifyFirebaseIdToken } from "../config/firebase.js";
import { notifyCustomerRegistration, notifyPasswordReset } from "../services/emailService.js";

const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const safeStringEquals = (a, b) => {
  const hashA = crypto.createHash("sha256").update(String(a)).digest();
  const hashB = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

export const registration = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({ success: false, message: "Name must be at least 2 characters long." });
    }

    if (typeof email !== "string" || !validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address." });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters long." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ success: false, message: "An account with this email already exists." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "customer",
      status: "active",
    });

    const token = generateToken(user._id, "customer");
    res.cookie("token", token, getCookieOptions());

    notifyCustomerRegistration(user);

    return res.status(201).json({
      success: true,
      message: "Customer account registered successfully.",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
      token,
    });
  } catch (error) {
    console.error("Registration error:", error);
    return res.status(500).json({ success: false, message: "Internal server error during registration." });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    if (user.status === "suspended") {
      return res.status(403).json({ success: false, message: "Your account has been suspended. Please contact support." });
    }

    const token = generateToken(user._id, user.role);
    res.cookie("token", token, getCookieOptions());

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
      token,
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ success: false, message: "Internal server error during login." });
  }
};

export const logout = async (req, res) => {
  try {
    if (req.query?.scope === "admin") {
      res.clearCookie("admin_token", getCookieOptions());
    } else {
      res.clearCookie("token", getCookieOptions());
    }
    return res.status(200).json({ success: true, message: "Logged out successfully." });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(500).json({ success: false, message: "Internal server error during logout." });
  }
};

export const getSession = async (req, res) => {
  try {
    let token = req.cookies?.token;
    if (!token && req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(200).json({ authenticated: false, user: null });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      if (req.cookies?.token) {
        res.clearCookie("token", getCookieOptions());
      }
      return res.status(200).json({ authenticated: false, user: null });
    }

    let user = null;
    if (decoded.userId) {
      user = await User.findById(decoded.userId).select("-password -passwordResetToken -passwordResetExpires");
    } else if (decoded.email) {
      user = await User.findOne({ email: decoded.email.toLowerCase() }).select(
        "-password -passwordResetToken -passwordResetExpires"
      );
    }

    // Never expose an admin account as an auto-logged-in storefront user.
    // Clears any stale legacy `token` cookie left behind by old adminLogin behavior.
    if (!user || user.status === "suspended" || user.role === "admin") {
      if (req.cookies?.token) {
        res.clearCookie("token", getCookieOptions());
      }
      return res.status(200).json({ authenticated: false, user: null });
    }

    return res.status(200).json({ authenticated: true, user });
  } catch (error) {
    console.error("getSession error:", error.message);
    return res.status(500).json({ authenticated: false, user: null, message: "Failed to check session." });
  }
};

export const googleLogin = async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: "Firebase ID token is required for Google login verification.",
      });
    }

    let verifiedPayload;
    try {
      verifiedPayload = await verifyFirebaseIdToken(idToken);
    } catch (verifyErr) {
      return res.status(401).json({
        success: false,
        message: verifyErr.message || "Failed to verify Firebase authentication token.",
      });
    }

    const { email, name } = verifiedPayload;
    if (!email || !validator.isEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Verified token did not contain a valid email address.",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      const randomPassword = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);
      user = await User.create({
        name: name?.trim() || "Google User",
        email: normalizedEmail,
        password: randomPassword,
        role: "customer",
        status: "active",
      });
      notifyCustomerRegistration(user);
    } else {
      if (user.role === "admin") {
        return res.status(403).json({
          success: false,
          message: "Administrator accounts must sign in through the Admin Portal.",
        });
      }
      if (user.status === "suspended") {
        return res.status(403).json({
          success: false,
          message: "Your account has been suspended. Please contact customer support.",
        });
      }
    }

    const token = generateToken(user._id, user.role);
    res.cookie("token", token, getCookieOptions());

    return res.status(200).json({
      success: true,
      message: "Google login successful.",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
      token,
    });
  } catch (error) {
    console.error("Google login error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during Google login.",
    });
  }
};

export const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return res.status(400).json({ success: false, message: "Admin email and password are required." });
    }

    const adminEnvEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
    const adminEnvPassword = process.env.ADMIN_PASSWORD;

    if (!adminEnvEmail || !adminEnvPassword) {
      return res.status(500).json({ success: false, message: "Admin credentials are not configured on server." });
    }

    const emailMatch = safeStringEquals(email.toLowerCase().trim(), adminEnvEmail);
    const passwordMatch = safeStringEquals(password, adminEnvPassword);
    if (!emailMatch || !passwordMatch) {
      return res.status(401).json({ success: false, message: "Invalid administrator credentials." });
    }

    let adminUser = await User.findOne({ email: adminEnvEmail });
    if (!adminUser) {
      const hashedPassword = await bcrypt.hash(adminEnvPassword, 10);
      adminUser = await User.create({
        name: "Platform Administrator",
        email: adminEnvEmail,
        password: hashedPassword,
        role: "admin",
        status: "active",
      });
    } else {
      if (adminUser.role !== "admin") {
        return res.status(403).json({
          success: false,
          message: "Account role conflict: Existing account is registered as a customer and cannot be promoted to admin via login.",
        });
      }

      if (adminUser.status === "suspended") {
        return res.status(403).json({
          success: false,
          message: "Administrator account is suspended. Please contact root support.",
        });
      }
    }

    const token = generateToken(adminUser._id, "admin");
    res.cookie("admin_token", token, getCookieOptions());

    return res.status(200).json({
      success: true,
      message: "Admin login successful.",
      user: {
        _id: adminUser._id,
        name: adminUser.name,
        email: adminUser.email,
        role: "admin",
      },
      token,
    });
  } catch (error) {
    console.error("Admin login error:", error);
    return res.status(500).json({ success: false, message: "Internal server error during admin login." });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (typeof email !== "string" || !validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: "Please provide a valid email address." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (user) {
      const resetToken = crypto.randomBytes(32).toString("hex");
      const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");

      user.passwordResetToken = hashedToken;
      user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      notifyPasswordReset(user, resetToken);
    }

    return res.status(200).json({
      success: true,
      message: "If an account with that email exists, a password reset link has been dispatched.",
    });
  } catch (error) {
    console.error("forgotPassword error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while processing password reset request." });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (typeof token !== "string" || !token) {
      return res.status(400).json({ success: false, message: "Password reset token is required." });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters long." });
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Password reset token is invalid or has expired.",
      });
    }

    user.password = await bcrypt.hash(password, 10);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password has been successfully updated. You may now log in.",
    });
  } catch (error) {
    console.error("resetPassword error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while resetting password." });
  }
};
