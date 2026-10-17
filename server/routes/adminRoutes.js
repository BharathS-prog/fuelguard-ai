/**
 * FuelGuard AI - Administrator & Service Health Routes
 */
const express = require("express");
const os = require("os");
const { authenticateToken, requireRole } = require("../middleware/auth");
const { getDatabaseStatus } = require("../config/db");
const Storage = require("../models/storage");

const router = express.Router();

// GET /api/admin/health - System service availability and infrastructure telemetry
router.get("/health", authenticateToken, requireRole(["admin"]), async (req, res) => {
  const dbStatus = getDatabaseStatus();

  res.json({
    success: true,
    platform: "FuelGuard AI",
    status: "HEALTHY",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    system: {
      platform: process.platform,
      nodeVersion: process.version,
      memoryUsageMB: {
        rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
        heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
      },
      cpuCount: os.cpus().length,
      freeMemoryMB: Math.round(os.freemem() / 1024 / 1024),
    },
    database: dbStatus,
    services: {
      webSocketServer: { port: 3001, status: "ACTIVE" },
      riskRuleEngine: { status: "ACTIVE", version: "1.0.0-PROTOTYPE" },
      wearableAdapter: { status: "ACTIVE" },
      aiAssistant: { status: "ACTIVE" },
    },
  });
});

// GET /api/admin/audit-logs - Global platform audit logs
router.get("/audit-logs", authenticateToken, requireRole(["admin"]), async (req, res, next) => {
  try {
    const limit = Number.parseInt(req.query.limit, 10) || 100;
    const logs = await Storage.getAuditLogs(limit);
    res.json({ success: true, count: logs.length, logs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
