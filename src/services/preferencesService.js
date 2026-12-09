/**
 * FuelGuard AI - Shared Language, Accessibility & Alert Preferences Service
 * Single source of truth for UI, Voice Assistant, FuelMate AI, and Alert Scheduler.
 */

export const LANGUAGE_OPTIONS = [
  { code: "en", bcp47: "en-US", name: "English", nativeName: "English", fallbackSupported: true },
  { code: "ta", bcp47: "ta-IN", name: "Tamil", nativeName: "தமிழ்", fallbackSupported: true },
  { code: "hi", bcp47: "hi-IN", name: "Hindi", nativeName: "हिन्दी", fallbackSupported: false },
  { code: "te", bcp47: "te-IN", name: "Telugu", nativeName: "తెలుగు", fallbackSupported: false },
  { code: "ml", bcp47: "ml-IN", name: "Malayalam", nativeName: "മലയാളം", fallbackSupported: false },
  { code: "kn", bcp47: "kn-IN", name: "Kannada", nativeName: "ಕನ್ನಡ", fallbackSupported: false },
  { code: "bn", bcp47: "bn-IN", name: "Bengali", nativeName: "বাংলা", fallbackSupported: false },
  { code: "mr", bcp47: "mr-IN", name: "Marathi", nativeName: "मराठी", fallbackSupported: false },
];

export const DEFAULT_PREFERENCES = {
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

const STORAGE_KEY = "fuelguard_preferences_v1";

export function getLanguageMeta(code) {
  return LANGUAGE_OPTIONS.find((l) => l.code === code) || LANGUAGE_OPTIONS[0];
}

export function loadLocalPreferences() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      voiceAlertCategories: {
        ...DEFAULT_PREFERENCES.voiceAlertCategories,
        ...(parsed.voiceAlertCategories || {}),
      },
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function saveLocalPreferences(prefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function isWithinQuietHours(prefs, now = new Date()) {
  if (!prefs?.quietHoursEnabled) return false;
  const [startH, startM] = String(prefs.quietStart || "22:00").split(":").map(Number);
  const [endH, endM] = String(prefs.quietEnd || "07:00").split(":").map(Number);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = (startH || 22) * 60 + (startM || 0);
  const endMins = (endH || 7) * 60 + (endM || 0);

  if (startMins <= endMins) {
    return currentMins >= startMins && currentMins < endMins;
  }
  // Overnight quiet window (e.g. 22:00 -> 07:00)
  return currentMins >= startMins || currentMins < endMins;
}
