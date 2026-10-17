/**
 * FuelGuard AI - Machine Learning Demonstration Routes
 */
const express = require("express");
const { authenticateToken } = require("../middleware/auth");
const { trainModelPipeline, predictRecoveryStrain, FEATURE_DEFINITIONS } = require("../services/mlService");

const router = express.Router();

// POST /api/ml/train - Retrain/evaluate ML model pipeline on synthetic dataset
router.post("/train", authenticateToken, (req, res) => {
  const artifact = trainModelPipeline();
  res.json({
    success: true,
    message: "Synthetic dataset training and validation completed.",
    model: artifact,
  });
});

// GET /api/ml/status - Get current model artifact, metrics, and feature importances
router.get("/status", authenticateToken, (req, res) => {
  const artifact = trainModelPipeline(); // Returns existing or newly trained
  res.json({
    success: true,
    model: artifact,
    featureDefinitions: FEATURE_DEFINITIONS,
  });
});

// POST /api/ml/predict - Test inference on custom or check-in features
router.post("/predict", authenticateToken, (req, res) => {
  const prediction = predictRecoveryStrain(req.body);
  res.json({
    success: true,
    prediction,
  });
});

module.exports = router;
