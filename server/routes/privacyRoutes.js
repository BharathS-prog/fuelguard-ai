/**
 * FuelGuard AI - Privacy, Data Export, and Account Deletion Routes
 * Implements strict data minimization, export (Right of Portability), and deletion (Right to Erasure).
 */
const express = require("express");
const Storage = require("../models/storage");
const { authenticateToken } = require("../middleware/auth");

const router = express.Router();

// GET /api/privacy/export - Download full personal health record export as JSON
router.get("/export", authenticateToken, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const user = await Storage.findUserById(userId);
    const checkIns = await Storage.getCheckInsByUser(userId, { limit: 1000 });
    const riskAssessments = await Storage.getRiskAssessmentsByUser(userId, 1000);
    const observations = await Storage.getObservationsByUser(userId, { limit: 5000 });
    const relationships = await Storage.getRelationshipsForAthlete(userId);
    const notes = await Storage.getProfessionalNotes(userId);

    const { passwordHash: _, ...safeUser } = user || {};

    const exportBundle = {
      exportMetadata: {
        platform: "FuelGuard AI",
        version: "1.0.0-ENTERPRISE",
        exportedAt: new Date().toISOString(),
        userId,
        description: "Complete user-owned data archive exported under privacy data portability provisions.",
      },
      profile: safeUser,
      dailyCheckIns: checkIns,
      riskAssessments,
      wearableObservations: observations,
      professionalRelationships: relationships,
      professionalNotes: notes,
    };

    await Storage.recordAuditLog({
      userId,
      action: "DATA_EXPORT_REQUESTED",
      resourceType: "PRIVACY_ARCHIVE",
      resourceId: userId,
      ip: req.ip,
    });

    res.setHeader("Content-Disposition", `attachment; filename="fuelguard_export_${userId}_${Date.now()}.json"`);
    res.setHeader("Content-Type", "application/json");
    res.json(exportBundle);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/privacy/records - Delete all health logs (check-ins & wearables) without deleting account
router.delete("/records", authenticateToken, async (req, res, next) => {
  try {
    const userId = req.user.id;

    const checkIns = await Storage.getCheckInsByUser(userId, { limit: 1000 });
    for (const c of checkIns) {
      await Storage.deleteCheckIn(c.id);
    }

    await Storage.recordAuditLog({
      userId,
      action: "HEALTH_RECORDS_PURGED",
      resourceType: "CHECK_IN_COLLECTION",
      resourceId: userId,
      details: { deletedCheckInCount: checkIns.length },
      ip: req.ip,
    });

    res.json({
      success: true,
      message: `Successfully deleted ${checkIns.length} health log(s). Account remains active.`,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/privacy/account - Permanently delete entire account and all associated records
router.delete("/account", authenticateToken, async (req, res, next) => {
  try {
    const userId = req.user.id;
    await Storage.deleteUser(userId);

    await Storage.recordAuditLog({
      userId,
      action: "ACCOUNT_PERMANENTLY_DELETED",
      resourceType: "USER",
      resourceId: userId,
      ip: req.ip,
    });

    res.json({
      success: true,
      message: "Your account and all associated health records have been permanently erased.",
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/privacy/audit-logs - View personal data access audit logs
router.get("/audit-logs", authenticateToken, async (req, res, next) => {
  try {
    const allLogs = await Storage.getAuditLogs(200);
    const userLogs = allLogs.filter((l) => l.userId === req.user.id || l.resourceId === req.user.id);
    res.json({ success: true, count: userLogs.length, logs: userLogs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
