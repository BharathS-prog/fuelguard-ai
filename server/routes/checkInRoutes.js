/**
 * FuelGuard AI - Daily Check-In & Fueling Logging Routes
 */
const express = require("express");
const Storage = require("../models/storage");
const { authenticateToken, requireOwnershipOrConsent } = require("../middleware/auth");
const { evaluateRisk } = require("../engine/riskEngine");
const { calculatePersonalBaseline } = require("../services/baselineService");
const { sendSafetyAlert } = require("../services/alertService");

const router = express.Router();

// POST /api/checkins - Create daily check-in
router.post("/", authenticateToken, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const body = req.body;

    const date = body.date || new Date().toISOString().split("T")[0];

    // Compute workload = duration * intensity
    const workoutDuration = Number(body.workoutDuration) || 0;
    const perceivedIntensity = Number(body.perceivedIntensity) || 5;
    const workload = workoutDuration * perceivedIntensity;

    const checkInData = {
      userId,
      date,
      checkInTime: new Date().toISOString(),
      activityType: body.activityType || "Training",
      workoutDuration,
      perceivedIntensity,
      workload,
      skippedMeals: Array.isArray(body.skippedMeals) ? body.skippedMeals : [],
      mealRegularity: body.mealRegularity || "regular",
      postWorkoutFueling: body.postWorkoutFueling !== undefined ? Boolean(body.postWorkoutFueling) : true,
      postWorkoutFoodDescription: body.postWorkoutFoodDescription || "",
      hydrationLiters: Number(body.hydrationLiters) || 2.0,
      hydrationAdequacy: body.hydrationAdequacy || "adequate",
      sleepHours: Number(body.sleepHours) !== undefined ? Number(body.sleepHours) : 7.5,
      sleepQuality: Number(body.sleepQuality) || 7,
      fatigue: Number(body.fatigue) || 3,
      soreness: Number(body.soreness) || 3,
      energyLevel: Number(body.energyLevel) || 7,
      performanceChange: body.performanceChange || "stable",
      performanceNotes: body.performanceNotes || "",
      symptoms: Array.isArray(body.symptoms) ? body.symptoms : [],
      notes: body.notes || "",
      isPartial: Boolean(body.isPartial),
      missingFields: Array.isArray(body.missingFields) ? body.missingFields : [],
      voiceAssisted: Boolean(body.voiceAssisted),
    };

    const savedCheckIn = await Storage.createCheckIn(checkInData);

    // Calculate baseline to pass into risk engine
    const baseline = await calculatePersonalBaseline(userId, 7);

    // Compute explainable risk assessment
    const riskResult = evaluateRisk(savedCheckIn, baseline.hasSufficientHistory ? baseline.metrics : null);

    const savedAssessment = await Storage.createRiskAssessment({
      userId,
      checkInId: savedCheckIn.id,
      ...riskResult,
    });

    // If emergency symptoms were detected, dispatch an immediate in-app critical alert
    if (riskResult.isEmergency) {
      await Storage.createNotification({
        userId,
        type: "emergency",
        severity: "critical",
        title: "URGENT MEDICAL ATTENTION RECOMMENDED",
        message: riskResult.emergencyAlert.actionBanner.message,
        link: "/dashboard",
      });
      sendSafetyAlert({
        eventKey: `emergency-${userId}-${date}`,
        severity: "critical",
        source: "risk-engine",
        title: "Urgent Medical Symptom Reported",
        message: riskResult.emergencyAlert.actionBanner.message,
        metadata: { userId, date, riskScore: riskResult.score, band: riskResult.band },
      }).catch(() => {});
    } else if (String(riskResult.band || "").toUpperCase() === "RED" || riskResult.score >= 80) {
      sendSafetyAlert({
        eventKey: `red-risk-${userId}-${date}`,
        severity: "high",
        source: "risk-engine",
        title: `RED Recovery Risk (${riskResult.score}/100)`,
        message:
          riskResult.recommendations?.[0] ||
          "Athlete entered RED recovery risk zone. Prioritize rest, fueling, and hydration.",
        metadata: {
          userId,
          date,
          score: riskResult.score,
          band: riskResult.band,
          fatigue: savedCheckIn.fatigue,
          sleepHours: savedCheckIn.sleepHours,
        },
      }).catch(() => {});
    }

    res.status(201).json({
      success: true,
      checkIn: savedCheckIn,
      riskAssessment: savedAssessment,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/checkins/baseline - Get athlete's moving baseline
router.get("/baseline", authenticateToken, async (req, res, next) => {
  try {
    const days = Number.parseInt(req.query.days, 10) || 7;
    const baseline = await calculatePersonalBaseline(req.user.id, days);
    res.json({ success: true, baseline });
  } catch (err) {
    next(err);
  }
});

// GET /api/checkins - List authenticated athlete's check-ins
router.get("/", authenticateToken, async (req, res, next) => {
  try {
    const limit = Number.parseInt(req.query.limit, 10) || 30;
    const startDate = req.query.startDate;
    const endDate = req.query.endDate;

    const checkIns = await Storage.getCheckInsByUser(req.user.id, { limit, startDate, endDate });
    res.json({ success: true, count: checkIns.length, checkIns });
  } catch (err) {
    next(err);
  }
});

// GET /api/checkins/:id - Get specific check-in
router.get("/:id", authenticateToken, async (req, res, next) => {
  try {
    const checkIn = await Storage.getCheckInById(req.params.id);
    if (!checkIn) {
      return res.status(404).json({ success: false, error: "Check-in not found." });
    }
    if (checkIn.userId !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ success: false, error: "Access denied." });
    }
    res.json({ success: true, checkIn });
  } catch (err) {
    next(err);
  }
});

// PUT /api/checkins/:id - Update check-in and re-calculate risk
router.put("/:id", authenticateToken, async (req, res, next) => {
  try {
    const existing = await Storage.getCheckInById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, error: "Check-in not found." });
    }
    if (existing.userId !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ success: false, error: "Access denied." });
    }

    const updated = await Storage.updateCheckIn(req.params.id, req.body);
    const baseline = await calculatePersonalBaseline(req.user.id, 7);
    const riskResult = evaluateRisk(updated, baseline.hasSufficientHistory ? baseline.metrics : null);
    const savedAssessment = await Storage.createRiskAssessment({
      userId: req.user.id,
      checkInId: updated.id,
      ...riskResult,
    });

    res.json({
      success: true,
      checkIn: updated,
      riskAssessment: savedAssessment,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/checkins/:id - Delete check-in
router.delete("/:id", authenticateToken, async (req, res, next) => {
  try {
    const existing = await Storage.getCheckInById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, error: "Check-in not found." });
    }
    if (existing.userId !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ success: false, error: "Access denied." });
    }

    await Storage.deleteCheckIn(req.params.id);
    res.json({ success: true, message: "Check-in record deleted." });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
