import express from "express";
import {
  adminLogin,
  forgotPassword,
  getSession,
  googleLogin,
  login,
  logout,
  registration,
  resetPassword,
} from "../controller/authController.js";

const authRoute = express.Router();

authRoute.get("/session", getSession);

authRoute.post("/registration", registration);
authRoute.post("/register", registration);

authRoute.post("/login", login);

authRoute.post("/forgot-password", forgotPassword);
authRoute.post("/reset-password/:token", resetPassword);

authRoute.post("/adminLogin", adminLogin);
authRoute.post("/admin/login", adminLogin);
authRoute.post("/admin", adminLogin);

authRoute.post("/googleLogin", googleLogin);
authRoute.post("/google", googleLogin);

authRoute.post("/logout", logout);
authRoute.get("/logout", logout);

export default authRoute;
