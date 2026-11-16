import express from "express";
import { authenticate, authorize } from "../middleware/authMiddleware.js";
import { getAdmin, getCurrentUser } from "../controller/userController.js";

const userRoutes = express.Router();

// Get profile of authenticated user
userRoutes.get("/getCurrentUser", authenticate, getCurrentUser);

// Get admin status (strictly protected by role === 'admin')
userRoutes.get("/getAdmin", authenticate, authorize("admin"), getAdmin);

export default userRoutes;
