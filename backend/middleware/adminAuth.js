import { authenticate, authorize } from "./authMiddleware.js";

/**
 * Backward-compatible adminAuth middleware
 * Fixes critical privilege escalation vulnerability:
 * Validates JWT, fetches user, and strictly verifies role === 'admin'
 */
const adminAuth = (req, res, next) => {
  authenticate(req, res, (err) => {
    if (err) return next(err);
    authorize("admin")(req, res, (roleErr) => {
      if (roleErr) return next(roleErr);
      req.adminEmail = req.user.email;
      next();
    });
  });
};

export default adminAuth;
