import User from "../model/userModel.js";
import validator from "validator";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { generateToken } from "../config/token.js";
import { verifyFirebaseIdToken } from "../config/firebase.js";

const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

/**
 * Customer Registration
 * Enforces role: 'customer' to strictly prevent privilege escalation.
 */
export const registration = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ success: false, message: "Name must be at least 2 characters long." });
    }

    if (!email || !validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address." });
    }

    if (!password || password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters long." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ success: false, message: "An account with this email already exists." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // SECURITY: Force role to 'customer' regardless of any role field in req.body
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "customer",
      status: "active",
    });

    const token = generateToken(user._id, "customer");
    res.cookie("token", token, getCookieOptions());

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

/**
 * Universal Login for Customers, Sellers, and Admins
 */
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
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

/**
 * Logout
 * Clears authentication cookie
 */
export const logout = async (req, res) => {
  try {
    res.clearCookie("token", getCookieOptions());
    return res.status(200).json({ success: true, message: "Logged out successfully." });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(500).json({ success: false, message: "Internal server error during logout." });
  }
};

/**
 * Google Login with Cryptographic Firebase ID Token Verification
 * The backend never trusts unverified email or name directly from req.body.
 * Never promotes users to admin or seller via Google Login.
 */
export const googleLogin = async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: "Firebase ID token is required for Google login verification.",
      });
    }

    // Verify token using Firebase Admin SDK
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
      // New user registering via Google: strictly assigned 'customer' role
      const randomPassword = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);
      user = await User.create({
        name: name?.trim() || "Google User",
        email: normalizedEmail,
        password: randomPassword,
        role: "customer",
        status: "active",
      });
    } else {
      // Existing user logging in: NEVER automatically elevate or overwrite their role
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

/**
 * Admin Login
 * Verifies against ADMIN_EMAIL and ADMIN_PASSWORD environment variables.
 * Protects bootstrap process and validates admin account status.
 * Never promotes an existing customer account to admin.
 */
export const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Admin email and password are required." });
    }

    const adminEnvEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
    const adminEnvPassword = process.env.ADMIN_PASSWORD;

    if (!adminEnvEmail || !adminEnvPassword) {
      return res.status(500).json({ success: false, message: "Admin credentials are not configured on server." });
    }

    if (email.toLowerCase().trim() !== adminEnvEmail || password !== adminEnvPassword) {
      return res.status(401).json({ success: false, message: "Invalid administrator credentials." });
    }

    // Check if an account with this email exists
    let adminUser = await User.findOne({ email: adminEnvEmail });
    if (!adminUser) {
      // Initial bootstrap: create dedicated admin account
      const hashedPassword = await bcrypt.hash(adminEnvPassword, 10);
      adminUser = await User.create({
        name: "Platform Administrator",
        email: adminEnvEmail,
        password: hashedPassword,
        role: "admin",
        status: "active",
      });
    } else {
      // Account exists: ensure it is not a compromised or converted customer account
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
    res.cookie("token", token, getCookieOptions());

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
