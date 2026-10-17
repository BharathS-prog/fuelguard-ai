/**
 * FuelGuard AI - Report Compilation & Export Routes
 */
const express = require("express");
const { authenticateToken, requireOwnershipOrConsent } = require("../middleware/auth");
const { generateWeeklySummary } = require("../services/reportGenerator");
const Storage = require("../models/storage");

const router = express.Router();

// GET /api/reports/weekly - Generate weekly summary JSON for authenticated athlete
router.get("/weekly", authenticateToken, async (req, res, next) => {
  try {
    const targetUserId = req.query.athleteId || req.user.id;

    // Check ownership or consent if requesting for an athleteId other than self
    if (targetUserId !== req.user.id && req.user.role !== "admin") {
      const relationships = await Storage.getRelationshipsForAthlete(targetUserId);
      const activeConsent = relationships.find(
        (r) => r.professionalId === req.user.id && r.status === "active"
      );
      if (!activeConsent) {
        return res.status(403).json({
          success: false,
          error: "Access denied. Active athlete consent required to view reports.",
        });
      }
    }

    const report = await generateWeeklySummary(targetUserId, req.query.endDate);

    await Storage.recordAuditLog({
      userId: req.user.id,
      action: "WEEKLY_REPORT_GENERATED",
      resourceType: "REPORT",
      resourceId: report.reportId,
      details: { targetUserId },
      ip: req.ip,
    });

    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
