/**
 * FuelGuard AI - Wearable and Smartwatch API Routes
 * Modular provider integration layer, observation normalization, and simulation suite.
 */
const express = require("express");
const Storage = require("../models/storage");
const { authenticateToken } = require("../middleware/auth");
const {
  PROVIDER_REGISTRY,
  SUPPORTED_METRICS,
  normalizeObservation,
  generateSimulatedWearableData,
} = require("../services/wearableService");

const router = express.Router();

// GET /api/wearables/providers - List supported providers & documented capabilities
router.get("/providers", (req, res) => {
  res.json({
    success: true,
    providers: PROVIDER_REGISTRY,
    supportedMetrics: SUPPORTED_METRICS,
  });
});

// GET /api/wearables/devices - List devices for the authenticated user
router.get("/devices", authenticateToken, async (req, res, next) => {
  try {
    const devices = await Storage.getWearableDevicesByUser(req.user.id);
    res.json({ success: true, count: devices.length, devices });
  } catch (err) {
    next(err);
  }
});

// POST /api/wearables/simulate - Trigger synthetic wearable simulation for testing
router.post("/simulate", authenticateToken, async (req, res, next) => {
  try {
    const days = Number.parseInt(req.body.days, 10) || 7;
    const result = await generateSimulatedWearableData(req.user.id, days);

    await Storage.recordAuditLog({
      userId: req.user.id,
      action: "WEARABLE_SIMULATION_SYNC",
      resourceType: "WEARABLE",
      details: { days, observationCount: result.count },
      ip: req.ip,
    });

    const summaryMsg =
      result.count > 0
        ? `Synchronized ${result.count} new simulated wearable telemetry observations across ${days} days.`
        : `Sync verified: All ${result.totalProcessed} telemetry records across ${days} days are up-to-date (duplicate prevention active).`;

    res.json({
      success: true,
      message: summaryMsg,
      isSimulated: true,
      device: result.device,
      count: result.count,
      totalProcessed: result.totalProcessed,
      duplicatesSkipped: result.duplicatesSkipped,
      observationsSample: result.observations.slice(0, 6),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/wearables/observations - Retrieve normalized observations
router.get("/observations", authenticateToken, async (req, res, next) => {
  try {
    const { metricType, limit, startDate, endDate } = req.query;
    const observations = await Storage.getObservationsByUser(req.user.id, {
      metricType,
      limit: Number.parseInt(limit, 10) || 100,
      startDate,
      endDate,
    });

    res.json({
      success: true,
      count: observations.length,
      observations,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/wearables/ingest - Ingest and normalize observations from external adapter or app
router.post("/ingest", authenticateToken, async (req, res, next) => {
  try {
    const rawList = Array.isArray(req.body) ? req.body : [req.body];
    const normalizedList = [];

    for (const raw of rawList) {
      const normalized = normalizeObservation({
        ...raw,
        userId: req.user.id, // Enforce current authenticated user ownership
      });
      normalizedList.push(normalized);
    }

    const saved = await Storage.recordWearableObservations(normalizedList);

    res.status(201).json({
      success: true,
      ingestedCount: saved.length,
      observations: saved,
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

module.exports = router;
