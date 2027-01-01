/**
 * FuelGuard AI - FuelMate Conversational AI Assistant Routes
 * Wires directly to Gemini with honest diagnostic errors when unconfigured/unavailable.
 */
const express = require("express");
const { authenticateOptional } = require("../middleware/auth");
const { aiLimiter } = require("../middleware/rateLimiters");
const { chatWithFuelMate, SUPPORTED_LANGUAGES } = require("../services/aiService");
const Storage = require("../models/storage");

const router = express.Router();

// GET /api/ai/languages - Return supported languages
router.get("/languages", (req, res) => {
  res.json({
    success: true,
    languages: SUPPORTED_LANGUAGES,
  });
});

// POST /api/ai/chat (and /api/chat) - Send message to Gemini AI
router.post("/chat", authenticateOptional, aiLimiter, async (req, res) => {
  try {
    const {
      message,
      history = [],
      preferredLanguage = "en",
      mode = "chat",
      assistantScope = "general",
      clientContext = {},
    } = req.body || {};

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ success: false, error: "Query message is required." });
    }
    if (message.trim().length > 2000) {
      return res.status(400).json({ success: false, error: "Query message exceeds 2000 character limit." });
    }
    if (!Array.isArray(history)) {
      return res.status(400).json({ success: false, error: "Conversation history must be an array." });
    }
    if (!["chat", "voice"].includes(mode)) {
      return res.status(400).json({ success: false, error: "Invalid assistant mode." });
    }
    if (!["general", "sports"].includes(assistantScope)) {
      return res.status(400).json({ success: false, error: "Invalid assistantScope." });
    }
    if (typeof preferredLanguage !== "string" || preferredLanguage.length > 10) {
      return res.status(400).json({ success: false, error: "Invalid preferredLanguage." });
    }

    const response = await chatWithFuelMate(req.user.id, message.trim(), history, {
      preferredLanguage,
      mode,
      assistantScope,
      clientContext,
    });

    await Storage.recordAuditLog({
      userId: req.user.id,
      action: mode === "voice" ? "VOICE_ASSISTANT_TURN" : "AI_CONVERSATION_TURN",
      resourceType: "AI_ASSISTANT",
      details: {
        queryLength: message.length,
        language: response.language,
        assistantScope,
        providerMode: response.providerMode,
        provider: response.provider,
      },
      ip: req.ip,
    });

    res.json({
      success: true,
      response,
    });
  } catch (err) {
    const status = err.statusCode || 502;
    res.status(status).json({
      success: false,
      errorCode: err.errorCode || "AI_PROVIDER_ERROR",
      error: err.message || "Unable to reach Gemini AI service.",
    });
  }
});

module.exports = router;