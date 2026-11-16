import User from "../model/userModel.js";

/**
 * Get current authenticated user profile
 * Endpoint: GET /api/user/getCurrentUser
 * Access: Authenticated
 */
export const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.status(200).json(user);
  } catch (error) {
    console.error("getCurrentUser error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while retrieving user profile." });
  }
};

/**
 * Get current authenticated admin details
 * Endpoint: GET /api/user/getAdmin
 * Access: Admin Only
 */
export const getAdmin = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      email: req.user.email,
      role: "admin",
      name: req.user.name,
      _id: req.user._id,
    });
  } catch (error) {
    console.error("getAdmin error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while retrieving admin profile." });
  }
};
