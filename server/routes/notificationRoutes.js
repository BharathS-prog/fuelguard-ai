/**
 * FuelGuard AI - In-App Notification Routes
 */
const express = require("express");
const Storage = require("../models/storage");
const { authenticateToken } = require("../middleware/auth");

const router = express.Router();

// GET /api/notifications - List user's notifications
router.get("/", authenticateToken, async (req, res, next) => {
  try {
    const limit = Number.parseInt(req.query.limit, 10) || 20;
    const notifications = await Storage.getNotificationsByUser(req.user.id, limit);
    res.json({ success: true, count: notifications.length, notifications });
  } catch (err) {
    next(err);
  }
});

// POST /api/notifications/:id/read - Acknowledge / mark as read
router.post("/:id/read", authenticateToken, async (req, res, next) => {
  try {
    const notif = await Storage.markNotificationRead(req.params.id, req.user.id);
    if (!notif) {
      return res.status(404).json({ success: false, error: "Notification not found." });
    }
    res.json({ success: true, notification: notif });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
