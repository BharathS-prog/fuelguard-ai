/**
 * FuelGuard AI - Unified Frontend API Client
 * Manages JWT authentication headers, API requests, and safe abort/timeout handling.
 */

const API_BASE = import.meta.env.VITE_API_URL || "/api";

const coldStartListeners = new Set();
let slowRequestCount = 0;

function emitColdStart(waking) {
  coldStartListeners.forEach((cb) => {
    try {
      cb(waking);
    } catch {
      // ignore
    }
  });
}

export function subscribeColdStart(listener) {
  coldStartListeners.add(listener);
  return () => coldStartListeners.delete(listener);
}

export function getStoredToken() {
  return localStorage.getItem("fuelguard_token") || "";
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem("fuelguard_token", token);
  } else {
    localStorage.removeItem("fuelguard_token");
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem("fuelguard_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  if (user) {
    localStorage.setItem("fuelguard_user", JSON.stringify(user));
  } else {
    localStorage.removeItem("fuelguard_user");
  }
}

export async function apiRequest(
  endpoint,
  { method = "GET", body = null, headers = {}, signal = null, timeoutMs = 20000 } = {}
) {
  const token = getStoredToken();
  const user = getStoredUser();
  const defaultHeaders = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(user ? { "X-Demo-Role": user.role, "X-Demo-Email": user.email } : {}),
    ...headers,
  };

  const config = {
    method,
    headers: defaultHeaders,
  };

  if (body && method !== "GET") {
    config.body = JSON.stringify(body);
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      const abortErr = new Error("Request cancelled.");
      abortErr.name = "AbortError";
      throw abortErr;
    }
    signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const shouldTrackColdStart = endpoint.startsWith("/health") || endpoint.startsWith("/ai/chat") || endpoint.startsWith("/chat");
  let coldStartTimer = null;
  let markedSlow = false;
  if (shouldTrackColdStart) {
    coldStartTimer = setTimeout(() => {
      markedSlow = true;
      slowRequestCount += 1;
      emitColdStart(true);
    }, 3000);
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...config,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") {
      if (timedOut) {
        throw new Error("Request timed out. Please verify the FuelGuard server is running.");
      }
      // Preserve intentional aborts (e.g., user stopped TTS playback)
      throw err;
    }
    throw new Error(err?.message || "Network error contacting FuelGuard server.");
  } finally {
    clearTimeout(timeoutId);
    if (coldStartTimer) clearTimeout(coldStartTimer);
    if (markedSlow) {
      slowRequestCount = Math.max(0, slowRequestCount - 1);
      if (slowRequestCount === 0) emitColdStart(false);
    }
    if (signal) {
      signal.removeEventListener("abort", onExternalAbort);
    }
  }

  if (response.status === 401) {
    setStoredToken(null);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(data.error || `Request failed with status ${response.status}`);
    err.status = response.status;
    err.errorCode = data.errorCode || null;
    throw err;
  }

  return data;
}

export const api = {
  // Health
  getHealth: () => apiRequest("/health", { timeoutMs: 30000 }),

  // Auth
  login: (email, password) => apiRequest("/auth/login", { method: "POST", body: { email, password } }),
  demoSwitch: (email, role) => apiRequest("/auth/demo-switch", { method: "POST", body: { email, role } }),
  register: (payload) => apiRequest("/auth/register", { method: "POST", body: payload }),
  getMe: () => apiRequest("/auth/me"),
  saveConsent: (consentGranted, scopes) =>
    apiRequest("/auth/consent", { method: "POST", body: { consentGranted, scopes } }),

  // Check-ins & Baseline
  getCheckIns: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/checkins${q ? `?${q}` : ""}`);
  },
  createCheckIn: (payload) => apiRequest("/checkins", { method: "POST", body: payload }),
  updateCheckIn: (id, payload) => apiRequest(`/checkins/${id}`, { method: "PUT", body: payload }),
  deleteCheckIn: (id) => apiRequest(`/checkins/${id}`, { method: "DELETE" }),
  getBaseline: (days = 7) => apiRequest(`/checkins/baseline?days=${days}`),

  // Risk
  getLatestRisk: () => apiRequest("/risk/latest"),
  getRiskHistory: (limit = 14) => apiRequest(`/risk/history?limit=${limit}`),
  evaluateRiskPreview: (payload) => apiRequest("/risk/evaluate", { method: "POST", body: payload }),
  getRiskBands: () => apiRequest("/risk/bands"),

  // Wearables
  getWearableDevices: () => apiRequest("/wearables/devices"),
  getWearableObservations: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/wearables/observations${q ? `?${q}` : ""}`);
  },
  triggerSimulation: (days = 7) => apiRequest("/wearables/simulate", { method: "POST", body: { days } }),
  getWearableProviders: () => apiRequest("/wearables/providers"),

  // AI & Voice
  chatAI: (message, history = [], options = {}) =>
    apiRequest("/ai/chat", {
      method: "POST",
      body: {
        message,
        history,
        preferredLanguage: options.preferredLanguage || "en",
        mode: options.mode || "chat",
        assistantScope: options.assistantScope || "general",
        clientContext: options.clientContext || {},
      },
    }),
  getSupportedLanguages: () => apiRequest("/ai/languages"),
  parseVoice: (transcript, language = "en") =>
    apiRequest("/voice/parse", { method: "POST", body: { transcript, language } }),
  parseVoiceAudio: ({ audioBase64, mimeType = "audio/webm", language = "en" }) =>
    apiRequest("/voice/parse-audio", {
      method: "POST",
      timeoutMs: 25000,
      body: { audioBase64, mimeType, language },
    }),
  synthesizeSpeech: ({ text, language = "en", style, translateTo, priority = "normal", signal }) =>
    apiRequest("/voice/tts", {
      method: "POST",
      signal,
      timeoutMs: 25000,
      body: { text, language, style, translateTo, priority },
    }),

  // Preferences & Reminders
  getPreferences: () => apiRequest("/preferences"),
  updatePreferences: (prefs) => apiRequest("/preferences", { method: "PUT", body: prefs }),
  createReminder: (reminder) => apiRequest("/preferences/reminders", { method: "POST", body: reminder }),
  deleteReminder: (id) => apiRequest(`/preferences/reminders/${id}`, { method: "DELETE" }),

  // Professional
  getProfessionalRoster: () => apiRequest("/professional/roster"),
  getAthleteSummary: (athleteId) => apiRequest(`/professional/athletes/${athleteId}/summary`),
  addProfessionalNote: (athleteId, text, noteType) =>
    apiRequest(`/professional/athletes/${athleteId}/notes`, { method: "POST", body: { text, noteType } }),
  broadcastGuidance: (message, noteType) =>
    apiRequest("/professional/broadcast", { method: "POST", body: { message, noteType } }),
  grantConsent: (professionalEmail, scopes) =>
    apiRequest("/professional/consent-grant", { method: "POST", body: { professionalEmail, scopes } }),
  revokeConsent: (relationshipId) =>
    apiRequest("/professional/consent-revoke", { method: "POST", body: { relationshipId } }),

  // Reports
  getWeeklyReport: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/reports/weekly${q ? `?${q}` : ""}`);
  },

  // Privacy
  getExportData: () => apiRequest("/privacy/export"),
  deleteHealthRecords: () => apiRequest("/privacy/records", { method: "DELETE" }),
  deleteAccount: () => apiRequest("/privacy/account", { method: "DELETE" }),
  getAuditLogs: () => apiRequest("/privacy/audit-logs"),

  // Notifications
  getNotifications: () => apiRequest("/notifications"),
  markNotificationRead: (id) => apiRequest(`/notifications/${id}/read`, { method: "POST" }),

  // Admin
  getAdminHealth: () => apiRequest("/admin/health"),
  getAdminAuditLogs: () => apiRequest("/admin/audit-logs"),
  getAdminUsers: () => apiRequest("/admin/users"),
  getAdminAlerts: () => apiRequest("/admin/alerts"),

  // ML Demo
  trainMLModel: () => apiRequest("/ml/train", { method: "POST" }),
  getMLStatus: () => apiRequest("/ml/status"),
  predictML: (features) => apiRequest("/ml/predict", { method: "POST", body: features }),

  // Hardware / Wokwi IoT (Standard Endpoints)
  getSensorHistory: (limit = 100) => apiRequest(`/history?limit=${limit}`),
  getSensorEvents: (limit = 100) => apiRequest(`/events?limit=${limit}`),
  getSensorData: () => apiRequest("/data"),
};