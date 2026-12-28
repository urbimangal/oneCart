import jwt from "jsonwebtoken";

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

export const verifyJwtToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

export const genToken = async (userId) => {
  return generateToken(userId, "customer");
};

export const genToken1 = async (email) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured in environment variables");
  }
  return jwt.sign({ email, role: "admin" }, process.env.JWT_SECRET, { expiresIn: "1d" });
};
