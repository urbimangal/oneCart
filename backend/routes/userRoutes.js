import express from "express";
import { authenticate, authorize } from "../middleware/authMiddleware.js";
import { getAdmin, getCurrentUser } from "../controller/userController.js";

const userRoutes = express.Router();

userRoutes.get("/getCurrentUser", authenticate, getCurrentUser);

userRoutes.get("/getAdmin", authenticate, authorize("admin"), getAdmin);

export default userRoutes;
