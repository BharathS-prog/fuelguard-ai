/**
 * FuelGuard AI - Voice Assistant Processing Routes
 */
const express = require("express");
const { authenticateToken } = require("../middleware/auth");
const { parseVoiceTranscript } = require("../services/voiceParser");

const router = express.Router();

// POST /api/voice/parse - Parse spoken transcript into structured check-in fields
router.post("/parse", authenticateToken, (req, res) => {
  const { transcript } = req.body;

  if (!transcript || typeof transcript !== "string") {
    return res.status(400).json({
      success: false,
      error: "Transcript text is required.",
    });
  }

  const parsed = parseVoiceTranscript(transcript);

  res.json({
    success: true,
    result: parsed,
  });
});

module.exports = router;
