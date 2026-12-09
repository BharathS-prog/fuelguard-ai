import React, { useState, useEffect } from "react";
import {
  Sun,
  Moon,
  Eye,
  Bell,
  Globe,
  CheckCircle,
  Volume2,
  Type,
  Sliders,
  Trash2,
  ShieldAlert,
} from "lucide-react";
import { LANGUAGE_OPTIONS, getLanguageMeta } from "../services/preferencesService";
import {
  getAvailableTTSVoices,
  getSpeechCapabilities,
  speakText,
  stopSpeaking,
} from "../services/voiceService";
import { api } from "../api/client";

const CATEGORY_LABELS = [
  { key: "checkinReminders", label: "Daily Check-In Reminders" },
  { key: "hydrationReminders", label: "Hydration Reminders" },
  { key: "mealReminders", label: "Meal & Fueling Reminders" },
  { key: "recoveryReminders", label: "Post-Workout Recovery Reminders" },
  { key: "sleepReminders", label: "Sleep Routine Reminders" },
  { key: "riskChanges", label: "Important Risk-Status Changes" },
  { key: "deviceAlerts", label: "Device Connection & Sensor Alerts" },
];

export function SettingsPage({
  theme,
  onThemeChange,
  preferences = {},
  onUpdatePreferences,
}) {
  const [localPrefs, setLocalPrefs] = useState(preferences);
  const [voices, setVoices] = useState([]);
  const [capabilities, setCapabilities] = useState(() => getSpeechCapabilities());
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingVoice, setTestingVoice] = useState(false);

  useEffect(() => {
    setLocalPrefs(preferences);
  }, [preferences]);

  useEffect(() => {
    const loadVoices = () => {
      setVoices(getAvailableTTSVoices(localPrefs.preferredLanguage));
    };
    loadVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, [localPrefs.preferredLanguage]);

  const updateField = (key, value) => {
    setLocalPrefs((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "preferredLanguage") {
        next.voiceRecognitionLang = getLanguageMeta(value).bcp47;
      }
      return next;
    });
  };

  const toggleCategory = (catKey) => {
    setLocalPrefs((prev) => ({
      ...prev,
      voiceAlertCategories: {
        ...(prev.voiceAlertCategories || {}),
        [catKey]: !(prev.voiceAlertCategories?.[catKey] !== false),
      },
    }));
  };

  const handleRequestBrowserNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    await window.Notification.requestPermission();
    setCapabilities(getSpeechCapabilities());
  };

  const handleTestVoice = () => {
    if (testingVoice) {
      stopSpeaking();
      setTestingVoice(false);
      return;
    }
    const sample =
      localPrefs.preferredLanguage === "ta"
        ? "வணக்கம்! FuelGuard AI குரல் உதவியாளர் தயாராக உள்ளது."
        : "Hello! FuelGuard AI voice guidance and alerts are active.";
    speakText(sample, {
      language: localPrefs.preferredLanguage || "en",
      voiceURI: localPrefs.ttsVoiceURI,
      rate: localPrefs.ttsSpeed || 1.0,
      onStart: () => setTestingVoice(true),
      onEnd: () => setTestingVoice(false),
      onError: () => setTestingVoice(false),
    });
  };

  const handleDeleteReminder = async (id) => {
    try {
      const res = await api.deleteReminder(id);
      if (res?.success) {
        const nextReminders = res.reminders || [];
        setLocalPrefs((prev) => ({ ...prev, reminders: nextReminders }));
        onUpdatePreferences?.({ reminders: nextReminders });
      }
    } catch {
      // ignore
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (onUpdatePreferences) {
        await onUpdatePreferences(localPrefs);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="settings-view-root">
      <div className="view-header-row">
        <div>
          <h2>Settings, Language & Accessibility</h2>
          <p className="subtext">
            Centralized preferences for themes, text scale, multilingual AI, speech I/O, and opt-in voice alerts.
          </p>
        </div>
      </div>

      {saved && (
        <div className="auth-alert-box success">
          <CheckCircle size={16} />
          <span>Preferences saved and applied across FuelGuard AI.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="settings-cards-grid">
        {/* Appearance & Themes */}
        <div className="dash-card">
          <h4>Visual Theme & Contrast</h4>
          <p className="subtext">Select an interface theme meeting WCAG 2.2 AA contrast targets.</p>

          <div className="theme-options-grid">
            <button
              type="button"
              className={`theme-card-option ${theme === "dark" ? "selected" : ""}`}
              onClick={() => {
                onThemeChange("dark");
                updateField("theme", "dark");
              }}
            >
              <Moon size={20} className="icon-blue" />
              <strong>Sleek Dark Mode</strong>
              <small>Deep navy & cyan surfaces</small>
            </button>

            <button
              type="button"
              className={`theme-card-option ${theme === "light" ? "selected" : ""}`}
              onClick={() => {
                onThemeChange("light");
                updateField("theme", "light");
              }}
            >
              <Sun size={20} className="icon-gold" />
              <strong>Clean Light Mode</strong>
              <small>High daylight legibility</small>
            </button>

            <button
              type="button"
              className={`theme-card-option ${theme === "contrast" ? "selected" : ""}`}
              onClick={() => {
                onThemeChange("contrast");
                updateField("theme", "contrast");
              }}
            >
              <Eye size={20} className="icon-green" />
              <strong>High Contrast Mode</strong>
              <small>Maximum border & text contrast</small>
            </button>
          </div>

          <div className="form-grid-2col" style={{ marginTop: "14px" }}>
            <div className="form-field-group">
              <label>
                <Type size={13} /> Text Size
              </label>
              <select
                value={localPrefs.textSize || "normal"}
                onChange={(e) => {
                  updateField("textSize", e.target.value);
                  onUpdatePreferences?.({ textSize: e.target.value });
                }}
              >
                <option value="compact">Compact (11px base)</option>
                <option value="normal">Normal (12px base)</option>
                <option value="large">Large Accessible (14px base)</option>
              </select>
            </div>

            <div className="form-field-group">
              <label>
                <Sliders size={13} /> Measurement Units
              </label>
              <select
                value={localPrefs.unitSystem || "metric"}
                onChange={(e) => updateField("unitSystem", e.target.value)}
              >
                <option value="metric">Metric (Liters, °C, km)</option>
                <option value="imperial">Imperial (Ounces, °F, mi)</option>
              </select>
            </div>
          </div>

          <div className="toggle-setting-row">
            <div>
              <strong>Reduced Motion</strong>
              <small>Minimize animations and transitions across the interface</small>
            </div>
            <input
              type="checkbox"
              checked={Boolean(localPrefs.reducedMotion)}
              onChange={(e) => {
                updateField("reducedMotion", e.target.checked);
                onUpdatePreferences?.({ reducedMotion: e.target.checked });
              }}
            />
          </div>
        </div>

        {/* Language & Speech I/O */}
        <div className="dash-card">
          <h4>
            <Globe size={14} /> Multilingual AI & Speech Configuration
          </h4>
          <p className="subtext">
            Applies to FuelMate AI chatbot, Voice Assistant, and spoken alerts.
          </p>

          <div className="form-grid-2col">
            <div className="form-field-group">
              <label>Preferred Language (AI & UI)</label>
              <select
                value={localPrefs.preferredLanguage || "en"}
                onChange={(e) => updateField("preferredLanguage", e.target.value)}
              >
                {LANGUAGE_OPTIONS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} — {l.name} {l.fallbackSupported ? "(Full Offline/Online)" : "(Requires Gemini Key)"}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field-group">
              <label>Speech Recognition Locale</label>
              <select
                value={localPrefs.voiceRecognitionLang || "en-US"}
                onChange={(e) => updateField("voiceRecognitionLang", e.target.value)}
              >
                {LANGUAGE_OPTIONS.map((l) => (
                  <option key={l.bcp47} value={l.bcp47}>
                    {l.bcp47} ({l.name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid-2col">
            <div className="form-field-group">
              <label>Text-to-Speech Voice</label>
              <select
                value={localPrefs.ttsVoiceURI || ""}
                onChange={(e) => updateField("ttsVoiceURI", e.target.value)}
                disabled={!capabilities.hasSynthesis}
              >
                <option value="">System Default ({localPrefs.preferredLanguage || "en"})</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field-group">
              <label>
                Speech Speed: <strong>{(localPrefs.ttsSpeed || 1.0).toFixed(2)}x</strong>
              </label>
              <input
                type="range"
                min="0.75"
                max="1.5"
                step="0.05"
                value={localPrefs.ttsSpeed || 1.0}
                onChange={(e) => updateField("ttsSpeed", Number(e.target.value))}
              />
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginTop: "8px", flexWrap: "wrap" }}>
            <small>
              Browser Recognition: <strong>{capabilities.hasRecognition ? "Supported" : "Unsupported"}</strong> &bull; Speech Output: <strong>{capabilities.hasSynthesis ? "Supported" : "Unsupported"}</strong>
            </small>
            <button
              type="button"
              className="secondary-button small-btn"
              onClick={handleTestVoice}
              disabled={!capabilities.hasSynthesis}
            >
              <Volume2 size={14} /> {testingVoice ? "Stop Test" : "Test Voice"}
            </button>
          </div>
        </div>

        {/* Opt-In Voice Alerts & Quiet Hours */}
        <div className="dash-card">
          <h4>
            <Bell size={14} /> Opt-In Voice Alerts & Notification Rules
          </h4>
          <p className="subtext">
            Voice alerts speak only when FuelGuard AI is open in an active browser tab (no always-on background wake word).
          </p>

          <div className="toggle-setting-row">
            <div>
              <strong>Enable Opt-In Voice Alerts</strong>
              <small>Speak high-priority reminders and risk updates aloud while tab is active</small>
            </div>
            <input
              type="checkbox"
              checked={Boolean(localPrefs.voiceAlertsEnabled)}
              onChange={(e) => updateField("voiceAlertsEnabled", e.target.checked)}
            />
          </div>

          <div className="toggle-setting-row">
            <div>
              <strong>Quiet Hours ({localPrefs.quietStart || "22:00"} &mdash; {localPrefs.quietEnd || "07:00"})</strong>
              <small>Suppress non-urgent spoken alerts during sleep window</small>
            </div>
            <input
              type="checkbox"
              checked={Boolean(localPrefs.quietHoursEnabled)}
              onChange={(e) => updateField("quietHoursEnabled", e.target.checked)}
            />
          </div>

          {localPrefs.quietHoursEnabled && (
            <div className="form-grid-2col" style={{ marginTop: "8px" }}>
              <div className="form-field-group">
                <label>Quiet Start</label>
                <input
                  type="time"
                  value={localPrefs.quietStart || "22:00"}
                  onChange={(e) => updateField("quietStart", e.target.value)}
                />
              </div>
              <div className="form-field-group">
                <label>Quiet End</label>
                <input
                  type="time"
                  value={localPrefs.quietEnd || "07:00"}
                  onChange={(e) => updateField("quietEnd", e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="form-field-group" style={{ marginTop: "8px" }}>
            <label>Alert Frequency Cap</label>
            <select
              value={localPrefs.alertFrequencyMinutes || 60}
              onChange={(e) => updateField("alertFrequencyMinutes", Number(e.target.value))}
            >
              <option value={30}>At most every 30 minutes</option>
              <option value={60}>At most every 60 minutes</option>
              <option value={120}>At most every 2 hours</option>
            </select>
          </div>

          <div style={{ marginTop: "10px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <small>
              Browser Notification Permission: <strong>{capabilities.notificationPermission}</strong>
            </small>
            {capabilities.hasNotifications && capabilities.notificationPermission !== "granted" && (
              <button
                type="button"
                className="secondary-button small-btn"
                onClick={handleRequestBrowserNotifications}
              >
                Enable Browser Notifications
              </button>
            )}
          </div>
        </div>

        {/* Alert Categories & Saved Reminders */}
        <div className="dash-card">
          <h4>Alert Categories & Active Reminders</h4>
          <p className="subtext">Choose which events trigger notifications, and manage confirmed reminders.</p>

          <div className="alert-categories-grid">
            {CATEGORY_LABELS.map((cat) => (
              <label key={cat.key} className="category-checkbox-row">
                <input
                  type="checkbox"
                  checked={localPrefs.voiceAlertCategories?.[cat.key] !== false}
                  onChange={() => toggleCategory(cat.key)}
                />
                <span>{cat.label}</span>
              </label>
            ))}
          </div>

          <div style={{ marginTop: "14px", borderTop: "1px solid var(--border-color)", paddingTop: "10px" }}>
            <label style={{ display: "block", marginBottom: "6px" }}>
              Saved Reminders ({localPrefs.reminders?.length || 0})
            </label>
            {localPrefs.reminders?.length > 0 ? (
              <div className="saved-reminders-list">
                {localPrefs.reminders.map((r) => (
                  <div key={r.id} className="saved-reminder-item">
                    <div>
                      <strong>{r.title}</strong>
                      <small>{r.timeLabel}</small>
                    </div>
                    <button
                      type="button"
                      className="icon-action-btn-3d close"
                      onClick={() => handleDeleteReminder(r.id)}
                      title="Delete reminder"
                      aria-label="Delete reminder"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <small>No reminders scheduled yet. Ask FuelMate AI or Voice Assistant to create one.</small>
            )}
          </div>

          <div className="voice-safety-note">
            <ShieldAlert size={14} className="icon-red" />
            <small>
              Urgent red-flag symptoms always display immediate visual emergency guidance regardless of voice alert settings.
            </small>
          </div>
        </div>

        <div className="settings-footer-row">
          <button type="submit" className="primary-button" disabled={saving}>
            {saving ? "Saving..." : "Save All Preferences"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default SettingsPage;
