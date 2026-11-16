import express from "express";
import {
  adminLogin,
  googleLogin,
  login,
  logout,
  registration,
} from "../controller/authController.js";

const authRoute = express.Router();

// Customer registration
authRoute.post("/registration", registration);
authRoute.post("/register", registration);

// Login (Customer, Seller, Admin)
authRoute.post("/login", login);

// Admin specific login
authRoute.post("/adminLogin", adminLogin);
authRoute.post("/admin/login", adminLogin);
authRoute.post("/admin", adminLogin);

// Google authentication
authRoute.post("/googleLogin", googleLogin);
authRoute.post("/google", googleLogin);

// Logout (supports POST and GET for backward compatibility)
authRoute.post("/logout", logout);
authRoute.get("/logout", logout);

export default authRoute;
