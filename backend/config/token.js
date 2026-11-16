import jwt from "jsonwebtoken";

/**
 * Generate a JWT token containing the user's ID and role
 * @param {string|mongoose.Types.ObjectId} userId
 * @param {string} role - 'customer' | 'seller' | 'admin'
 * @returns {string} Signed JWT string
 */
export const generateToken = (userId, role = "customer") => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured in environment variables");
  }
  return jwt.sign(
    { userId: userId.toString(), role },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

/**
 * Verify a JWT token against JWT_SECRET
 * @param {string} token
 * @returns {object} Decoded token payload
 */
export const verifyJwtToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

// Backward-compatible wrappers for existing code
export const genToken = async (userId) => {
  return generateToken(userId, "customer");
};

export const genToken1 = async (email) => {
  return jwt.sign({ email, role: "admin" }, process.env.JWT_SECRET, { expiresIn: "1d" });
};
