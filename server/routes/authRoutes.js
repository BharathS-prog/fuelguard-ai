/**
 * FuelGuard AI - Authentication & Consent Routes
 */
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { config } = require("../config/env");
const Storage = require("../models/storage");
const { authenticateToken } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiters");

const router = express.Router();

function createToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    config.JWT_SECRET,
    { expiresIn: config.JWT_EXPIRES_IN }
  );
}

// POST /api/auth/register
router.post("/register", authLimiter, async (req, res, next) => {
  try {
    const { email, password, name, role = "athlete", sport = "Athletics", primaryGoal } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({
        success: false,
        error: "Name, email, and password are required.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 8 characters long.",
      });
    }

    const existingUser = await Storage.findUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: "An account with this email address already exists.",
      });
    }

    const passwordHash = await bcrypt.hash(password, config.BCRYPT_SALT_ROUNDS);

    const newUser = await Storage.createUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      role: ["athlete", "coach", "healthcare", "admin"].includes(role) ? role : "athlete",
      sport: sport.trim(),
      primaryGoal: primaryGoal || "Performance & Recovery",
      consentGranted: false,
      consentScopes: [],
    });

    const token = createToken(newUser);

    await Storage.recordAuditLog({
      userId: newUser.id,
      action: "ACCOUNT_REGISTERED",
      resourceType: "USER",
      resourceId: newUser.id,
      ip: req.ip,
    });

    const { passwordHash: _, ...safeUser } = newUser;

    res.status(201).json({
      success: true,
      message: "Account registered successfully.",
      token,
      user: safeUser,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post("/login", authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: "Email and password are required.",
      });
    }

    const user = await Storage.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "Invalid email or password.",
      });
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({
        success: false,
        error: "Invalid email or password.",
      });
    }

    const token = createToken(user);

    await Storage.recordAuditLog({
      userId: user.id,
      action: "USER_LOGIN",
      resourceType: "USER",
      resourceId: user.id,
      ip: req.ip,
    });

    const { passwordHash: _, ...safeUser } = user;

    res.json({
      success: true,
      message: "Login successful.",
      token,
      user: safeUser,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/demo-switch - Instant token exchange for demo personas
router.post("/demo-switch", async (req, res, next) => {
  try {
    const { email, role } = req.body;
    let user = null;

    if (email) {
      user = await Storage.findUserByEmail(email);
    } else if (role) {
      const allUsers = await Storage.listUsers(role);
      user = allUsers[0] || null;
    }

    if (!user) {
      // If store is freshly started without seeds or user missing, fallback to Alex
      user = await Storage.findUserByEmail("alex@fuelguard.ai");
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        error: "Demo persona could not be resolved.",
      });
    }

    const token = createToken(user);
    const { passwordHash: _, ...safeUser } = user;

    res.json({
      success: true,
      token,
      user: safeUser,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get("/me", authenticateToken, async (req, res, next) => {
  try {
    const user = await Storage.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, error: "User not found." });
    }
    const { passwordHash: _, ...safeUser } = user;
    res.json({ success: true, user: safeUser });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/consent
router.post("/consent", authenticateToken, async (req, res, next) => {
  try {
    const { consentGranted, scopes = [] } = req.body;
    const updated = await Storage.updateUser(req.user.id, {
      consentGranted: Boolean(consentGranted),
      consentTimestamp: new Date().toISOString(),
      consentScopes: scopes,
    });

    await Storage.recordAuditLog({
      userId: req.user.id,
      action: consentGranted ? "CONSENT_GRANTED" : "CONSENT_REVOKED",
      resourceType: "CONSENT",
      resourceId: req.user.id,
      details: { scopes },
      ip: req.ip,
    });

    const { passwordHash: _, ...safeUser } = updated;
    res.json({ success: true, user: safeUser });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/recover
router.post("/recover", authLimiter, async (req, res) => {
  const { email } = req.body;
  // Safe mock recovery flow: never reveal if email exists
  res.json({
    success: true,
    message: "If an account matches that email address, password recovery instructions have been initiated.",
  });
});

module.exports = router;
