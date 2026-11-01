/**
 * FuelGuard AI - FuelMate Conversational AI Assistant Routes
 */
const express = require("express");
const { authenticateOptional } = require("../middleware/auth");
const { aiLimiter } = require("../middleware/rateLimiters");
const { chatWithFuelMate } = require("../services/aiService");
const Storage = require("../models/storage");

const router = express.Router();

// POST /api/ai/chat - Send message to FuelMate (works authenticated or in guest/demo mode)
router.post("/chat", authenticateOptional, aiLimiter, async (req, res, next) => {
  try {
    const { message, history = [] } = req.body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ success: false, error: "Query message is required." });
    }

    const response = await chatWithFuelMate(req.user.id, message.trim(), history);

    await Storage.recordAuditLog({
      userId: req.user.id,
      action: "AI_CONVERSATION_TURN",
      resourceType: "AI_ASSISTANT",
      details: { queryLength: message.length, provider: response.provider },
      ip: req.ip,
    });

    res.json({
      success: true,
      response,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
