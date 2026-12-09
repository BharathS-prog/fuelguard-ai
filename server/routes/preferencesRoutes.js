/**
 * FuelGuard AI - User Preferences, Language, Accessibility & Reminder Routes
 */
const express = require("express");
const { v4: uuidv4 } = require("uuid");
const { authenticateOptional } = require("../middleware/auth");
const Storage = require("../models/storage");

const router = express.Router();

const DEFAULT_PREFERENCES = {
  preferredLanguage: "en",
  voiceRecognitionLang: "en-US",
  ttsVoiceURI: "",
  ttsSpeed: 1.0,
  theme: "dark",
  textSize: "normal",
  reducedMotion: false,
  unitSystem: "metric",
  voiceAlertsEnabled: false,
  voiceAlertCategories: {
    checkinReminders: true,
    hydrationReminders: true,
    mealReminders: true,
    recoveryReminders: true,
    sleepReminders: true,
    riskChanges: true,
    deviceAlerts: true,
  },
  quietHoursEnabled: true,
  quietStart: "22:00",
  quietEnd: "07:00",
  alertFrequencyMinutes: 60,
  reminders: [],
};

// GET /api/preferences - Fetch user preferences
router.get("/", authenticateOptional, async (req, res, next) => {
  try {
    const user = await Storage.findUserById(req.user.id);
    const merged = {
      ...DEFAULT_PREFERENCES,
      ...(user?.preferences || {}),
      voiceAlertCategories: {
        ...DEFAULT_PREFERENCES.voiceAlertCategories,
        ...(user?.preferences?.voiceAlertCategories || {}),
      },
    };
    res.json({ success: true, preferences: merged });
  } catch (err) {
    next(err);
  }
});

// PUT /api/preferences - Update user preferences
router.put("/", authenticateOptional, async (req, res, next) => {
  try {
    const user = await Storage.findUserById(req.user.id);
    const incoming = req.body && typeof req.body === "object" ? req.body : {};

    const updatedPreferences = {
      ...DEFAULT_PREFERENCES,
      ...(user?.preferences || {}),
      ...incoming,
      voiceAlertCategories: {
        ...DEFAULT_PREFERENCES.voiceAlertCategories,
        ...(user?.preferences?.voiceAlertCategories || {}),
        ...(incoming.voiceAlertCategories || {}),
      },
    };

    if (user) {
      await Storage.updateUser(req.user.id, { preferences: updatedPreferences });
      await Storage.recordAuditLog({
        userId: req.user.id,
        action: "PREFERENCES_UPDATED",
        resourceType: "USER_PREFERENCES",
        resourceId: req.user.id,
        details: {
          preferredLanguage: updatedPreferences.preferredLanguage,
          theme: updatedPreferences.theme,
          voiceAlertsEnabled: updatedPreferences.voiceAlertsEnabled,
        },
        ip: req.ip,
      });
    }

    res.json({ success: true, preferences: updatedPreferences });
  } catch (err) {
    next(err);
  }
});

// POST /api/preferences/reminders - Create a confirmed reminder
router.post("/reminders", authenticateOptional, async (req, res, next) => {
  try {
    const { title, timeLabel = "After training", category = "hydrationReminders" } = req.body || {};
    if (!title || typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ success: false, error: "Reminder title is required." });
    }

    const user = await Storage.findUserById(req.user.id);
    const currentPrefs = { ...DEFAULT_PREFERENCES, ...(user?.preferences || {}) };
    const existingReminders = Array.isArray(currentPrefs.reminders) ? currentPrefs.reminders : [];

    const reminder = {
      id: `rem-${uuidv4().slice(0, 8)}`,
      title: title.trim(),
      timeLabel: String(timeLabel).trim(),
      category,
      enabled: true,
      createdAt: new Date().toISOString(),
    };

    const updatedPreferences = {
      ...currentPrefs,
      reminders: [reminder, ...existingReminders].slice(0, 20),
    };

    if (user) {
      await Storage.updateUser(req.user.id, { preferences: updatedPreferences });
    }

    res.status(201).json({ success: true, reminder, reminders: updatedPreferences.reminders });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/preferences/reminders/:id - Remove a reminder
router.delete("/reminders/:id", authenticateOptional, async (req, res, next) => {
  try {
    const user = await Storage.findUserById(req.user.id);
    const currentPrefs = { ...DEFAULT_PREFERENCES, ...(user?.preferences || {}) };
    const existingReminders = Array.isArray(currentPrefs.reminders) ? currentPrefs.reminders : [];
    const updatedReminders = existingReminders.filter((r) => r.id !== req.params.id);

    const updatedPreferences = {
      ...currentPrefs,
      reminders: updatedReminders,
    };

    if (user) {
      await Storage.updateUser(req.user.id, { preferences: updatedPreferences });
    }

    res.json({ success: true, reminders: updatedReminders });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
