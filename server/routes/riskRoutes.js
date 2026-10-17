/**
 * FuelGuard AI - Risk Assessment & Recovery Explanation Routes
 */
const express = require("express");
const Storage = require("../models/storage");
const { authenticateToken } = require("../middleware/auth");
const { evaluateRisk, getBandForScore, RISK_BANDS, RULE_ENGINE_VERSION } = require("../engine/riskEngine");
const { calculatePersonalBaseline } = require("../services/baselineService");

const router = express.Router();

// GET /api/risk/latest - Get user's latest computed risk assessment
router.get("/latest", authenticateToken, async (req, res, next) => {
  try {
    const latest = await Storage.getLatestRiskAssessment(req.user.id);
    if (!latest) {
      return res.json({
        success: true,
        assessment: null,
        message: "No risk assessment computed yet. Complete a daily check-in to generate recovery insights.",
      });
    }
    res.json({ success: true, assessment: latest });
  } catch (err) {
    next(err);
  }
});

// GET /api/risk/history - Historical risk scores and contributing factors
router.get("/history", authenticateToken, async (req, res, next) => {
  try {
    const limit = Number.parseInt(req.query.limit, 10) || 14;
    const history = await Storage.getRiskAssessmentsByUser(req.user.id, limit);
    res.json({ success: true, count: history.length, history });
  } catch (err) {
    next(err);
  }
});

// POST /api/risk/evaluate - On-the-fly preview evaluation without persisting
router.post("/evaluate", authenticateToken, async (req, res, next) => {
  try {
    const baseline = await calculatePersonalBaseline(req.user.id, 7);
    const assessment = evaluateRisk(req.body, baseline.hasSufficientHistory ? baseline.metrics : null);
    res.json({ success: true, assessment });
  } catch (err) {
    next(err);
  }
});

// GET /api/risk/bands - Get documented risk bands & metadata
router.get("/bands", (req, res) => {
  res.json({
    success: true,
    ruleEngineVersion: RULE_ENGINE_VERSION,
    bands: RISK_BANDS,
    disclaimer:
      "Risk bands represent engineering decision-support heuristics, not clinical diagnosis.",
  });
});

module.exports = router;
