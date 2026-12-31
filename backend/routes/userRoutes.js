import express from "express";
import { authenticate, authenticateAdmin, authorize } from "../middleware/authMiddleware.js";
import { getAdmin, getCurrentUser } from "../controller/userController.js";

const userRoutes = express.Router();

userRoutes.get("/getCurrentUser", authenticate, getCurrentUser);

userRoutes.get("/getAdmin", authenticateAdmin, authorize("admin"), getAdmin);

export default userRoutes;
