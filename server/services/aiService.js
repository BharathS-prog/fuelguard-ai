/**
 * FuelGuard AI - Real-Time Gemini 3.5 Flash Lite Conversational AI Service
 * Powers both the FuelMate AI chat drawer and the hands-free Voice Assistant.
 * Never uses deterministic keyword templates or fake responses when Gemini is unavailable.
 */
const { config } = require("../config/env");
const Storage = require("../models/storage");
const { evaluateEmergencySafety } = require("../engine/emergencyRules");

const SUPPORTED_LANGUAGES = [
  { code: "en", bcp47: "en-IN", name: "English", nativeName: "English" },
  { code: "ta", bcp47: "ta-IN", name: "Tamil", nativeName: "தமிழ்" },
  { code: "hi", bcp47: "hi-IN", name: "Hindi", nativeName: "हिन्दी" },
  { code: "te", bcp47: "te-IN", name: "Telugu", nativeName: "తెలుగు" },
  { code: "ml", bcp47: "ml-IN", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "kn", bcp47: "kn-IN", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "bn", bcp47: "bn-IN", name: "Bengali", nativeName: "বাংলা" },
  { code: "mr", bcp47: "mr-IN", name: "Marathi", nativeName: "मराठी" },
];

const LANGUAGE_MAP = Object.fromEntries(SUPPORTED_LANGUAGES.map((l) => [l.code, l]));

const CHAT_SYSTEM_PROMPT = `You are FuelMate AI, an intelligent, warm, and highly capable conversational AI assistant built into FuelGuard AI (comparable in natural intelligence to Gemini / ChatGPT).

CORE CAPABILITIES & BEHAVIOR:
1. GENERAL + SPECIALIST INTELLIGENCE: Answer ANY general question naturally and accurately (casual greetings like "Doing bro", general health/heart rate facts like "சரியான இதய துடிப்பு எண்ணிக்கை என்ன?", science, productivity, everyday questions, workouts, nutrition, sleep, recovery) — while seamlessly weaving in the user's live FuelGuard AI biometric context whenever relevant.
2. STRICT LANGUAGE MIRRORING: Detect the user's input language (English, Tamil, Tanglish, Hindi, Telugu, Malayalam, Kannada, etc.) and reply fluently in that exact same language or requested language without forcing canned menus.
3. DIRECT, EMPATHETIC, NON-REPETITIVE RESPONSES: When a user shares fatigue, pain, stress, or sleeplessness, immediately provide practical, empathetic, tailored advice grounded in their live metrics. NEVER dump a generic "Here is what you can ask me" bullet list.
4. CALIBRATION HONESTY: If biometric or wearable metrics are missing, uncalibrated, or zero, explicitly note that baseline sensor calibration is pending rather than claiming 0/100 is optimal.
5. SAFETY BOUNDARIES: You are a wellness & sports-recovery co-pilot, not a medical doctor. Do not diagnose disease or prescribe medications. If the user reports urgent red-flag symptoms (chest pain, fainting, severe shortness of breath, acute confusion), immediately instruct them to stop activity and seek urgent medical help (112 / 911) in their language.
6. REMINDERS: If the user asks to set a reminder (e.g. "remind me to drink water after training"), confirm the details naturally and append on its own line at the end:
   [[REMINDER_PROPOSAL|title=<short title>|time=<time label>|category=<hydrationReminders|mealReminders|checkinReminders|recoveryReminders|sleepReminders>]]
7. DYNAMIC FOLLOW-UP CHIPS: At the very end of every response, append 2-3 short, contextually relevant follow-up questions in the same language as your reply on a single line:
   [[FOLLOWUPS|Question 1|Question 2|Question 3]]`;

const VOICE_SYSTEM_PROMPT = `You are FuelMate Voice, a natural, friendly, hands-free sports & general AI voice assistant (like Siri or Alexa, powered by Gemini).

SPOKEN RESPONSE RULES:
1. Keep your reply concise and natural for spoken audio: 2 to 4 clear, warm sentences.
2. NEVER include markdown symbols like ###, **, *, backticks, or bullet lists in your reply so Text-to-Speech sounds completely natural.
3. Answer ANY general question, casual greeting, or biometric/recovery query naturally in the user's exact language (English, Tamil, Tanglish, Hindi, Telugu, Malayalam, Kannada, etc.).
4. If urgent red-flag symptoms are mentioned (chest pain, fainting, severe breathlessness), immediately advise stopping activity and calling emergency services (112 or 911).
5. If the user asks to set a reminder, confirm it briefly and append at the very end:
   [[REMINDER_PROPOSAL|title=<short title>|time=<time label>|category=<hydrationReminders|mealReminders|checkinReminders|recoveryReminders|sleepReminders>]]
6. Append 2 short spoken follow-up suggestions at the very end on one line:
   [[FOLLOWUPS|Follow-up 1|Follow-up 2]]`;

/**
 * Reliable Unicode script + Tanglish language detector.
 */
function detectLanguage(text, preferredLanguage = "en") {
  const s = String(text || "");
  if (/[\u0B80-\u0BFF]/.test(s)) return "ta";
  if (/[\u0C00-\u0C7F]/.test(s)) return "te";
  if (/[\u0D00-\u0D7F]/.test(s)) return "ml";
  if (/[\u0C80-\u0CFF]/.test(s)) return "kn";
  if (/[\u0980-\u09FF]/.test(s)) return "bn";
  if (/[\u0900-\u097F]/.test(s)) {
    return preferredLanguage === "mr" ? "mr" : "hi";
  }

  const lower = s.toLowerCase();
  if (
    /\b(saapidala|saapadu|thookam|tanni|thanni|vali|bayangara|kalai|iruku|irukku|enna|epdi|eppadi|pannanum|mudiyala|sorvu|romba|illa|varamatenguthu)\b/.test(
      lower
    )
  ) {
    return "ta";
  }

  return LANGUAGE_MAP[preferredLanguage] ? preferredLanguage : "en";
}

function stripMarkdownForSpeech(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/[#*_`~>|]/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\n+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function extractGeminiMetaTags(rawText) {
  let cleanText = String(rawText || "");
  let pendingAction = null;
  let followUpSuggestions = [];

  const remMatch = cleanText.match(
    /\[\[REMINDER_PROPOSAL\|title=([^|\]]+)\|time=([^|\]]+)\|category=([^\]]+)\]\]/
  );
  if (remMatch) {
    cleanText = cleanText.replace(remMatch[0], "").trim();
    pendingAction = {
      type: "CREATE_REMINDER",
      title: remMatch[1].trim(),
      timeLabel: remMatch[2].trim(),
      category: remMatch[3].trim(),
    };
  }

  // Strip [[FOLLOWUPS...]] (or truncated [[FOLLOWUPS...) and everything after it
  const followIdx = cleanText.search(/\[{1,2}\s*FOLLOWUPS\b/i);
  if (followIdx !== -1) {
    const tail = cleanText.slice(followIdx);
    cleanText = cleanText.slice(0, followIdx).trim();

    const inner = tail
      .replace(/^\[{1,2}\s*FOLLOWUPS\s*[:|]?\s*/i, "")
      .replace(/\]{1,2}\s*$/, "")
      .trim();

    if (inner) {
      const parts = inner.includes("|") ? inner.split("|") : inner.split(/\r?\n+/);
      followUpSuggestions = parts
        .map((s) => s.replace(/^[-*•\d.)\s]+/, "").trim())
        .filter((s) => s.length > 0 && s.length <= 120)
        .slice(0, 3);
    }
  }

  return { cleanText, pendingAction, followUpSuggestions };
}

function buildBiometricContext({ latestCheckIn, latestRisk, clientContext = {}, langMeta }) {
  const activeCheckIn = clientContext.latestCheckIn || latestCheckIn;
  const activeRisk = clientContext.latestRisk || latestRisk;
  const sensorData = clientContext.sensorData || null;

  const hasValidRisk =
    activeRisk &&
    (Boolean(activeCheckIn) || activeRisk.score > 0 || (activeRisk.contributingFactors?.length || 0) > 0);

  const riskLine = hasValidRisk
    ? `${activeRisk.score}/100 (${activeRisk.band} - ${activeRisk.bandName})`
    : "Baseline calibration pending (no verified check-in or calibrated score yet — do NOT call 0/100 optimal)";

  const sensorLine = sensorData
    ? `Temp: ${sensorData.temperature ?? "N/A"}°C, Motion: ${sensorData.motion ?? "N/A"}, Hardware Risk: ${sensorData.riskName || "N/A"} (Level ${sensorData.riskLevel ?? "N/A"})`
    : "Live ESP32/Wokwi sensor telemetry not attached";

  return `LIVE FUELGUARD BIOMETRIC CONTEXT:
- Target/Detected Language: ${langMeta.name} (${langMeta.nativeName})
- Recovery Risk Score: ${riskLine}
- Latest Check-In (${activeCheckIn?.date || "None logged"}): Activity=${activeCheckIn?.activityType || "None"}, Duration=${activeCheckIn?.workoutDuration ?? "N/A"} min, RPE=${activeCheckIn?.perceivedIntensity ?? "N/A"}/10, Sleep=${activeCheckIn?.sleepHours ?? "N/A"} hrs, Fatigue=${activeCheckIn?.fatigue ?? "N/A"}/10, Soreness=${activeCheckIn?.soreness ?? "N/A"}/10, Hydration=${activeCheckIn?.hydrationLiters ?? "N/A"} L, Skipped Meals=${activeCheckIn?.skippedMeals?.join(", ") || "None"}
- Hardware Telemetry: ${sensorLine}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiModel({ modelName, apiKey, systemInstructionText, contents, mode }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstructionText }],
        },
        contents,
        generationConfig: {
          temperature: mode === "voice" ? 0.6 : 0.7,
          maxOutputTokens: mode === "voice" ? 300 : 900,
        },
      }),
    });
  } catch (fetchErr) {
    const isTimeout = fetchErr?.name === "AbortError";
    console.error(
      `[FuelMate AI] Gemini ${isTimeout ? "Timeout" : "Network"} Error (${modelName}):`,
      fetchErr?.name || "Error",
      fetchErr?.message || "Unknown fetch error"
    );
    const err = new Error(
      isTimeout
        ? "Gemini AI request timed out after 15 seconds. Please try again."
        : "Network error communicating with Gemini AI service."
    );
    err.statusCode = isTimeout ? 504 : 502;
    err.errorCode = isTimeout ? "GEMINI_TIMEOUT" : "GEMINI_NETWORK_ERROR";
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  const data = await response.json().catch(() => ({}));
  return { response, data };
}

/**
 * Executes a real-time Gemini 3.5 Flash Lite conversation turn with 503/429 backoff retries.
 * Throws a structured error when GEMINI_API_KEY is missing or the API call fails.
 */
async function chatWithFuelMate(userId, message, history = [], options = {}) {
  const preferredLanguage = options.preferredLanguage || "en";
  const mode = options.mode === "voice" ? "voice" : "chat";
  const resolvedLang = detectLanguage(message, preferredLanguage);
  const langMeta = LANGUAGE_MAP[resolvedLang] || LANGUAGE_MAP.en;

  if (!config.GEMINI_API_KEY || !config.GEMINI_API_KEY.trim()) {
    const err = new Error(
      "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to .env.local or server/.env to enable real-time FuelMate AI."
    );
    err.statusCode = 503;
    err.errorCode = "GEMINI_NOT_CONFIGURED";
    throw err;
  }

  const latestCheckInList = await Storage.getCheckInsByUser(userId, { limit: 1 });
  const latestCheckIn = latestCheckInList[0] || null;
  const latestRisk = await Storage.getLatestRiskAssessment(userId);
  const emergencyCheck = evaluateEmergencySafety(String(message).toLowerCase());

  const contextSummary = buildBiometricContext({
    latestCheckIn,
    latestRisk,
    clientContext: options.clientContext || {},
    langMeta,
  });

  const safeHistory = Array.isArray(history)
    ? history
        .filter((h) => h && typeof h.text === "string" && h.text.trim())
        .slice(-12)
        .map((h) => ({
          role: h.role === "assistant" ? "model" : "user",
          parts: [{ text: h.text }],
        }))
    : [];

  const systemInstructionText = `${mode === "voice" ? VOICE_SYSTEM_PROMPT : CHAT_SYSTEM_PROMPT}\n\n${contextSummary}${
    emergencyCheck.isEmergency
      ? `\n\nURGENT SAFETY TRIGGERED: The user mentioned an acute red-flag symptom (${emergencyCheck.actionBanner?.message || "urgent symptom"}). Prioritize urgent emergency guidance (112 / 911) immediately.`
      : ""
  }`;

  const contents = [
    ...safeHistory,
    {
      role: "user",
      parts: [{ text: message }],
    },
  ];

  const apiKey = config.GEMINI_API_KEY.trim();
  const primaryModel = (config.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const backoffDelays = [800, 1600];

  let activeModel = primaryModel;
  let { response, data } = await callGeminiModel({
    modelName: activeModel,
    apiKey,
    systemInstructionText,
    contents,
    mode,
  });

  // Auto-retry with exponential backoff on transient 503 / 429 errors
  for (let attempt = 0; attempt < backoffDelays.length && (response.status === 503 || response.status === 429); attempt++) {
    console.warn(`[FuelMate AI] ${activeModel} returned HTTP ${response.status}. Retrying in ${backoffDelays[attempt]}ms...`);
    await sleep(backoffDelays[attempt]);
    ({ response, data } = await callGeminiModel({
      modelName: activeModel,
      apiKey,
      systemInstructionText,
      contents,
      mode,
    }));
  }

  // Clean fallback model attempt if primary still returns 503 / 429
  if ((response.status === 503 || response.status === 429) && primaryModel !== "gemini-2.5-flash-lite") {
    console.warn(`[FuelMate AI] ${primaryModel} still returning HTTP ${response.status}; trying fallback model gemini-2.5-flash-lite...`);
    activeModel = "gemini-2.5-flash-lite";
    ({ response, data } = await callGeminiModel({
      modelName: activeModel,
      apiKey,
      systemInstructionText,
      contents,
      mode,
    }));
  }

  if (!response.ok) {
    const apiMsg = data?.error?.message || `Gemini API returned HTTP ${response.status}`;
    console.error(
      `[FuelMate AI] Upstream Gemini API Error (HTTP ${response.status}, model=${activeModel}):`,
      apiMsg,
      data?.error?.status || ""
    );

    if (response.status === 503 || response.status === 429) {
      const err = new Error("FuelMate AI is experiencing high traffic right now—please try again in a few seconds.");
      err.statusCode = 503;
      err.errorCode = "GEMINI_HIGH_TRAFFIC";
      throw err;
    }

    if (response.status === 401 || response.status === 403) {
      const err = new Error(`Gemini API authentication failed (HTTP ${response.status}): ${apiMsg}`);
      err.statusCode = 502;
      err.errorCode = "GEMINI_AUTH_ERROR";
      throw err;
    }

    if (response.status === 404) {
      const err = new Error(`Configured Gemini model "${activeModel}" was not found (HTTP 404): ${apiMsg}`);
      err.statusCode = 502;
      err.errorCode = "GEMINI_MODEL_NOT_FOUND";
      throw err;
    }

    const err = new Error(`Gemini API error (HTTP ${response.status}): ${apiMsg}`);
    err.statusCode = 502;
    err.errorCode = "GEMINI_API_ERROR";
    throw err;
  }

  const rawReply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawReply) {
    const err = new Error("Gemini API returned an empty response.");
    err.statusCode = 502;
    err.errorCode = "GEMINI_EMPTY_RESPONSE";
    throw err;
  }

  const { cleanText, pendingAction, followUpSuggestions } = extractGeminiMetaTags(rawReply);
  const finalText = mode === "voice" ? stripMarkdownForSpeech(cleanText) : cleanText;

  return {
    text: finalText,
    spokenText: stripMarkdownForSpeech(cleanText),
    isEmergency: Boolean(emergencyCheck.isEmergency),
    language: langMeta.code,
    providerMode: "gemini",
    provider: `${activeModel === primaryModel ? "Gemini 3.5 Flash Lite" : activeModel} (${langMeta.nativeName})`,
    pendingAction,
    followUpSuggestions,
  };
}

module.exports = {
  chatWithFuelMate,
  detectLanguage,
  extractGeminiMetaTags,
  stripMarkdownForSpeech,
  buildBiometricContext,
  SUPPORTED_LANGUAGES,
};
