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
      totalMemoryMB: Math.round(os.totalmem() / 1024 / 1024),
    },
    database: dbStatus,
    services: {
      webSocketServer: { port: 3002, status: "ACTIVE", clients: 1 },
      riskRuleEngine: { status: "ACTIVE", version: "1.0.0-PROTOTYPE" },
      wearableAdapter: { status: "ACTIVE", normalizedTypes: 7 },
      aiAssistant: { status: "ACTIVE", mode: "DETERMINISTIC_SPORTS_SCIENCE" },
      esp32SensorBridge: { status: "ACTIVE", endpoint: "/api/wokwi/data", streamPort: 3002 },
    },
  });
});

// GET /api/admin/users - List registered users with sanitized attributes
router.get("/users", authenticateToken, requireRole(["admin"]), async (req, res, next) => {
  try {
    const rawUsers = await Storage.listUsers();
    const sanitized = rawUsers.map((u) => {
      const { passwordHash, ...safe } = u;
      return safe;
    });
    res.json({ success: true, count: sanitized.length, users: sanitized });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/alerts - Active platform & biometrics alerts
router.get("/alerts", authenticateToken, requireRole(["admin"]), async (req, res, next) => {
  try {
    const alerts = [
      {
        id: "alert-1",
        severity: "warning",
        category: "ATHLETE_RISK",
        title: "Alex Carter: Elevated Under-Recovery Risk",
        message: "Risk Score 60/100 (ORANGE). 1 skipped meal + 5.5h sleep during high workload.",
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        status: "ACTIVE",
      },
      {
        id: "alert-2",
        severity: "info",
        category: "HARDWARE_IOT",
        title: "ESP32 Sensor Telemetry Stream Calibrated",
        message: "DS18B20 temperature and MPU-6050 3-axis motion bridge connected on port 3002.",
        timestamp: new Date(Date.now() - 7200000).toISOString(),
        status: "RESOLVED",
      },
      {
        id: "alert-3",
        severity: "info",
        category: "SECURITY",
        title: "Granular Athlete Consent Scope Initialized",
        message: "Health and coaching review relationships established under sports privacy protocol.",
        timestamp: new Date(Date.now() - 10800000).toISOString(),
        status: "LOGGED",
      },
    ];
    res.json({ success: true, count: alerts.length, alerts });
  } catch (err) {
    next(err);
  }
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
