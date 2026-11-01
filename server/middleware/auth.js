/**
 * FuelGuard AI - Authentication, RBAC, and Resource Ownership Middleware
 * Enforces JWT verification, role-based access, and athlete-professional consent verification.
 */
const jwt = require("jsonwebtoken");
const { config } = require("../config/env");
const Storage = require("../models/storage");

/**
 * Extracts and verifies JWT from Bearer Authorization header.
 * In DEMO_MODE, falls back seamlessly to demo headers or seeded profiles so the UI is 100% resilient.
 */
async function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"] || req.headers["Authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (token) {
    try {
      const decoded = jwt.verify(token, config.JWT_SECRET);
      const user = await Storage.findUserById(decoded.userId);

      if (user) {
        req.user = {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          consentGranted: user.consentGranted,
        };
        return next();
      }
    } catch (err) {
      // In non-demo mode, reject invalid/expired tokens
      if (!config.DEMO_MODE) {
        return res.status(403).json({
          success: false,
          error: err.name === "TokenExpiredError" ? "Session expired. Please sign in again." : "Invalid authentication token.",
        });
      }
    }
  }

  // Resilient fallback in DEMO_MODE
  if (config.DEMO_MODE) {
    const demoEmail = req.headers["x-demo-email"];
    const demoRole = req.headers["x-demo-role"];
    let user = null;

    if (demoEmail) {
      user = await Storage.findUserByEmail(demoEmail);
    }
    if (!user && demoRole) {
      const users = await Storage.listUsers(demoRole);
      user = users[0];
    }
    if (!user) {
      user = await Storage.findUserByEmail("alex@fuelguard.ai");
    }

    if (user) {
      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        consentGranted: user.consentGranted,
      };
      return next();
    }
  }

  return res.status(401).json({
    success: false,
    error: "Authentication token missing. Please sign in to access this resource.",
  });
}

/**
 * Optional authentication middleware:
 * Populates req.user if a valid token exists; otherwise falls back gracefully
 * to the demo athlete profile so features like the AI chatbot never fail.
 */
async function authenticateOptional(req, res, next) {
  const authHeader = req.headers["authorization"] || req.headers["Authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (token) {
    try {
      const decoded = jwt.verify(token, config.JWT_SECRET);
      const user = await Storage.findUserById(decoded.userId);
      if (user) {
        req.user = {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          consentGranted: user.consentGranted,
        };
        return next();
      }
    } catch {
      // Proceed to fallback
    }
  }

  // Default to standard demo athlete
  const demoAthlete = await Storage.findUserByEmail("alex@fuelguard.ai");
  if (demoAthlete) {
    req.user = {
      id: demoAthlete.id,
      email: demoAthlete.email,
      name: demoAthlete.name,
      role: demoAthlete.role,
      consentGranted: demoAthlete.consentGranted,
    };
  } else {
    req.user = {
      id: "demo-athlete-1",
      email: "athlete@fuelguard.ai",
      name: "Alex Carter",
      role: "athlete",
      consentGranted: true,
    };
  }
  next();
}

/**
 * Enforces role-based permissions (least-privilege model).
 * @param {Array<string>} allowedRoles - e.g. ['athlete', 'coach', 'healthcare', 'admin']
 */
function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Access denied. Role '${req.user.role}' is not authorized for this action.`,
      });
    }

    next();
  };
}

/**
 * Enforces that a resource can only be accessed by its owner (the athlete)
 * OR by a professional (coach/healthcare) who has an active consented relationship.
 * @param {Function} getResourceOwnerId - function(req) => target athlete userId
 */
function requireOwnershipOrConsent(getResourceOwnerId) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }

    const targetUserId = getResourceOwnerId(req);
    if (!targetUserId) {
      return res.status(400).json({ success: false, error: "Target athlete resource ID not specified." });
    }

    // 1. Direct ownership
    if (req.user.id === targetUserId) {
      return next();
    }

    // 2. Administrators can view system records
    if (req.user.role === "admin") {
      return next();
    }

    // 3. For coaches and healthcare professionals, verify active athlete consent
    if (req.user.role === "coach" || req.user.role === "healthcare") {
      const relationships = await Storage.getRelationshipsForAthlete(targetUserId);
      const activeConsent = relationships.find(
        (r) => r.professionalId === req.user.id && r.status === "active"
      );

      if (activeConsent) {
        req.authorizedConsent = activeConsent;
        return next();
      }

      return res.status(403).json({
        success: false,
        error: "Access denied. Athlete has not granted explicit active consent for your account to review this data.",
      });
    }

    return res.status(403).json({
      success: false,
      error: "Access denied. You do not own this record.",
    });
  };
}

module.exports = {
  authenticateToken,
  authenticateOptional,
  requireRole,
  requireOwnershipOrConsent,
};
