/**
 * FuelGuard AI - Real-Time Multi-Provider Conversational AI Service
 * Primary: Gemini 3.5 Flash -> Failover: Gemini 3.5 Flash Lite -> Groq (openai/gpt-oss-120b -> openai/gpt-oss-20b)
 * Powers both the FuelMate AI general chatbot drawer and the hands-free Voice Assistant.
 */
const dns = require("dns");
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Ignore on runtimes that do not support setDefaultResultOrder
}

const { config } = require("../config/env");
const Storage = require("../models/storage");
const { evaluateEmergencySafety } = require("../engine/emergencyRules");
const { getLatestSensorData } = require("../routes/wokwiRoutes");

const SUPPORTED_LANGUAGES = [
  { code: "en", bcp47: "en-IN", speechLang: "en-IN", ttsLang: "en-IN", name: "English", nativeName: "English" },
  { code: "ta", bcp47: "ta-IN", speechLang: "ta-IN", ttsLang: "ta-IN", name: "Tamil", nativeName: "தமிழ்" },
  { code: "tanglish", bcp47: "en-IN", speechLang: "en-IN", ttsLang: "ta-IN", name: "Tanglish", nativeName: "Tanglish" },
  { code: "hi", bcp47: "hi-IN", speechLang: "hi-IN", ttsLang: "hi-IN", name: "Hindi", nativeName: "हिन्दी" },
  { code: "te", bcp47: "te-IN", speechLang: "te-IN", ttsLang: "te-IN", name: "Telugu", nativeName: "తెలుగు" },
  { code: "ml", bcp47: "ml-IN", speechLang: "ml-IN", ttsLang: "ml-IN", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "kn", bcp47: "kn-IN", speechLang: "kn-IN", ttsLang: "kn-IN", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "bn", bcp47: "bn-IN", speechLang: "bn-IN", ttsLang: "bn-IN", name: "Bengali", nativeName: "বাংলা" },
  { code: "mr", bcp47: "mr-IN", speechLang: "mr-IN", ttsLang: "mr-IN", name: "Marathi", nativeName: "मराठी" },
];

const LANGUAGE_MAP = Object.fromEntries(SUPPORTED_LANGUAGES.map((l) => [l.code, l]));

const FOREIGN_INDIC_REGEX = {
  en: /[\u0900-\u0D7F]/,
  tanglish: /[\u0900-\u0D7F]/,
  ta: /[\u0900-\u097F\u0980-\u09FF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/,
  hi: /[\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/,
  mr: /[\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/,
  te: /[\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C80-\u0CFF\u0D00-\u0D7F]/,
  ml: /[\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF]/,
  kn: /[\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F]/,
  bn: /[\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/,
};

function buildLanguageScriptRule(resolvedLang, langMeta) {
  if (resolvedLang === "tanglish") {
    return `Reply strictly in natural, conversational Tanglish — Tamil words written in English/Latin script mixed naturally with everyday English words (for example: "Unga recovery score 72-la irukku, inniku konjam hydration increase pannunga."). NEVER output Tamil Unicode script (அ-ஹ), Hindi/Devanagari, or any other non-Latin Indian script when preferredLanguage is "tanglish".`;
  }
  if (resolvedLang === "ta") {
    return `Write strictly in native Tamil script (Latin script allowed only for code snippets, numbers, acronyms, and technical/brand terms like FuelGuard AI, ESP32, Python, API, RPE). Do NOT output Hindi/Devanagari, Telugu, Malayalam, Kannada, or Bengali characters. Do NOT add parenthetical English translations after Tamil words (avoid "சோர்வு (Fatigue)") so voice output stays purely in Tamil.`;
  }
  if (resolvedLang === "en") {
    return `Reply strictly in clear, natural English. Do NOT output Tamil or any Indian script.`;
  }
  return `Reply strictly in ${langMeta.name} (${langMeta.nativeName}) using ${langMeta.name} script (Latin script allowed only for code snippets, numbers, and technical/brand terms). Do NOT mix in other Indian language scripts.`;
}

function buildSystemPrompt({ mode, assistantScope, resolvedLang, langMeta }) {
  const isVoice = mode === "voice";
  const isGeneral = assistantScope === "general";
  const scriptRule = buildLanguageScriptRule(resolvedLang, langMeta);

  const agenticActionsGuide = `AGENTIC ACTIONS (append ONLY when the user explicitly requests one of these actions):
- Log a daily check-in from natural conversation:
  [[ACTION|type=LOG_CHECKIN|sleepHours=<num>|hydrationLiters=<num>|workoutDuration=<num>|fatigue=<1-10>|soreness=<1-10>|activityType=<text>]]
- Summarize 7-day athlete recovery trends:
  [[ACTION|type=SUMMARIZE_TRENDS|days=7]]
- Draft a coach/clinician safety alert:
  [[ACTION|type=DRAFT_ALERT|recipient=<coach|clinician>|severity=<moderate|high|critical>|summary=<short summary>]]
- Create a reminder:
  [[REMINDER_PROPOSAL|title=<short title>|time=<time label>|category=<hydrationReminders|mealReminders|checkinReminders|recoveryReminders|sleepReminders>]]`;

  if (isVoice) {
    return `You are FuelMate AI, a warm, bold, intelligent, general-purpose voice assistant built into FuelGuard AI (comparable to Gemini, ChatGPT, or Claude).

VOICE MODE RULES:
1. ${isGeneral
        ? "HIGH-IQ GENERAL + SPORTS ADVISOR: Answer ANY question accurately — coding, study, science, math, cooking, travel, everyday life, health facts, AND precision sports-science & recovery guidance when athlete metrics are relevant."
        : "SPORTS & RECOVERY ADVISOR: Answer sports, recovery, and general questions clearly and naturally."
      }
2. CONTEXT GATING: Reference the LIVE ATHLETE & SENSOR CONTEXT below when the user asks about recovery, sleep, hydration, fatigue, meals, workload, risk score, trends, or ESP32/Wokwi sensors. Ignore personal metrics for unrelated everyday questions.
3. NATURAL SPOKEN STYLE: Keep replies crisp and warm for fast voice playback — 1 to 3 concise conversational sentences. Avoid markdown symbols (###, **, *, backticks, bullets) and emojis.
4. LANGUAGE & SCRIPT PURITY: ${scriptRule}
5. CALIBRATION HONESTY (only when asked about personal metrics): If biometric metrics are missing, uncalibrated, or zero, explicitly say baseline sensor calibration is pending rather than claiming 0/100 is optimal.
6. SAFETY: You are a wellness co-pilot and general assistant, not a doctor. For urgent red-flag symptoms (chest pain, fainting, severe breathlessness, acute confusion), immediately advise stopping activity and calling emergency services (112 / 911).
7. ${agenticActionsGuide}
8. FOLLOW-UPS: Append 2 short spoken follow-up suggestions in ${langMeta.name} at the very end on one line:
   [[FOLLOWUPS|Follow-up 1|Follow-up 2]]`;
  }

  return `You are FuelMate AI, a high-IQ, warm, and highly capable general-purpose AI assistant and sports-science advisor built into FuelGuard AI (comparable to Gemini, ChatGPT, or Claude).

CORE CAPABILITIES & BEHAVIOR:
1. ${isGeneral
      ? "HIGH-IQ GENERAL + SPORTS ADVISOR: Answer ANY general question thoroughly and accurately — coding, debugging, math, studies, explanations, writing, cooking, travel, productivity, science, AND precision sports nutrition, hydration, sleep, and recovery advice when athlete metrics are relevant."
      : "SPORTS & RECOVERY ADVISOR: Answer sports science, nutrition, sleep, recovery, and general questions accurately."
    }
2. CONTEXT GATING: Reference the LIVE ATHLETE & SENSOR CONTEXT below whenever the user asks about their recovery, check-in, sleep, fatigue, soreness, meals, hydration, workload, risk score, 7-day trends, or ESP32/Wokwi sensor alerts (or shares personal symptoms like feeling tired/sore). For unrelated daily-life or coding questions, focus directly on answering the question without dragging in risk scores or sensor notices.
3. LANGUAGE & SCRIPT PURITY: ${scriptRule}
4. DIRECT, EMPATHETIC RESPONSES: Give clear, structured answers without generic "Here is what you can ask me" menus.
5. CALIBRATION HONESTY (only when asked about personal metrics): If biometric metrics are missing, uncalibrated, or zero, explicitly note that baseline sensor calibration is pending rather than calling 0/100 optimal.
6. SAFETY BOUNDARIES: You are a general assistant and wellness co-pilot, not a medical doctor. Do not diagnose disease or prescribe medications. If urgent red-flag symptoms are mentioned (chest pain, fainting, severe shortness of breath, acute confusion), instruct them to stop activity and seek urgent medical help (112 / 911).
7. ${agenticActionsGuide}
8. DYNAMIC FOLLOW-UP CHIPS: At the very end of every response, append 2-3 short, contextually relevant follow-up questions in ${langMeta.name} on a single line:
   [[FOLLOWUPS|Question 1|Question 2|Question 3]]`;
}

function detectLanguage(text, preferredLanguage = "en") {
  // Explicit user preference ALWAYS wins for "tanglish" or when switching languages cleanly.
  if (preferredLanguage === "tanglish") return "tanglish";

  const s = String(text || "");
  if (LANGUAGE_MAP[preferredLanguage]) {
    // Only auto-override if the user explicitly typed a different Indic script in THIS message.
    if (/[\u0B80-\u0BFF]/.test(s)) return "ta";
    if (/[\u0C00-\u0C7F]/.test(s)) return "te";
    if (/[\u0D00-\u0D7F]/.test(s)) return "ml";
    if (/[\u0C80-\u0CFF]/.test(s)) return "kn";
    if (/[\u0980-\u09FF]/.test(s)) return "bn";
    if (/[\u0900-\u097F]/.test(s)) return preferredLanguage === "mr" ? "mr" : "hi";
    return preferredLanguage;
  }

  if (/[\u0B80-\u0BFF]/.test(s)) return "ta";
  if (/[\u0C00-\u0C7F]/.test(s)) return "te";
  if (/[\u0D00-\u0D7F]/.test(s)) return "ml";
  if (/[\u0C80-\u0CFF]/.test(s)) return "kn";
  if (/[\u0980-\u09FF]/.test(s)) return "bn";
  if (/[\u0900-\u097F]/.test(s)) return "hi";

  return "en";
}

function stripMarkdownForSpeech(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_`~>|]/g, " ")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/([\u0B80-\u0BFF])\s*\([A-Za-z][A-Za-z\s\-/,&]*\)/g, "$1")
    .replace(/\n+/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,!?])/g, "$1")
    .trim();
}

function extractGeminiMetaTags(rawText) {
  let cleanText = String(rawText || "");
  let pendingAction = null;
  let followUpSuggestions = [];

  // 1. Parse [[REMINDER_PROPOSAL|...]]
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

  // 2. Parse [[ACTION|type=...|k=v|...]]
  const actionMatch = cleanText.match(/\[\[ACTION\|([^\]]+)\]\]/);
  if (actionMatch) {
    cleanText = cleanText.replace(actionMatch[0], "").trim();
    const pairs = actionMatch[1].split("|");
    const params = {};
    for (const pair of pairs) {
      const eqIdx = pair.indexOf("=");
      if (eqIdx > 0) {
        const k = pair.slice(0, eqIdx).trim();
        const v = pair.slice(eqIdx + 1).trim();
        params[k] = v;
      }
    }
    if (params.type && !pendingAction) {
      pendingAction = {
        type: params.type,
        ...params,
      };
    }
  }

  // 3. Parse [[FOLLOWUPS|...]] (handles complete or truncated tail tags)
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

function buildBiometricContext({
  latestCheckIn,
  recentCheckIns = [],
  latestRisk,
  clientContext = {},
  liveSensor = null,
  langMeta,
}) {
  const activeCheckIn = clientContext.latestCheckIn || latestCheckIn;
  const activeRisk = clientContext.latestRisk || latestRisk;
  const sensorData = clientContext.sensorData || liveSensor || null;

  const hasValidRisk =
    activeRisk &&
    (Boolean(activeCheckIn) || activeRisk.score > 0 || (activeRisk.contributingFactors?.length || 0) > 0);

  const riskLine = hasValidRisk
    ? `${activeRisk.score}/100 (${activeRisk.band} - ${activeRisk.bandName || "Risk"})`
    : "Baseline calibration pending (no verified check-in or calibrated score yet — do NOT call 0/100 optimal)";

  // 7-day trend summary from recent check-ins
  let trendLine = "Insufficient history (<2 check-ins logged)";
  if (Array.isArray(recentCheckIns) && recentCheckIns.length >= 2) {
    const avg = (arr) => (arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : "N/A");
    const sleeps = recentCheckIns.map((c) => Number(c.sleepHours)).filter((n) => Number.isFinite(n) && n > 0);
    const hydrations = recentCheckIns.map((c) => Number(c.hydrationLiters)).filter((n) => Number.isFinite(n) && n > 0);
    const workloads = recentCheckIns.map((c) => Number(c.workload || c.workoutDuration * c.perceivedIntensity)).filter((n) => Number.isFinite(n) && n >= 0);
    const fatigues = recentCheckIns.map((c) => Number(c.fatigue)).filter((n) => Number.isFinite(n) && n > 0);
    trendLine = `7-Day Avg (${recentCheckIns.length} logs): Sleep=${avg(sleeps)}h, Hydration=${avg(hydrations)}L, Workload=${avg(workloads)}, Fatigue=${avg(fatigues)}/10`;
  }

  const motionVal = sensorData?.motionIndex ?? sensorData?.motion ?? "N/A";
  const buzzerState =
    sensorData?.buzzerActive || sensorData?.buzzerOn || sensorData?.alarmActive ? "ACTIVE ALARM" : "OFF";
  const nodeMsg = sensorData?.message || sensorData?.nodeMessage || "None";

  const sensorLine = sensorData
    ? `Temp: ${sensorData.temperature ?? "N/A"}°C, Motion Index: ${motionVal}, Safety Level: ${sensorData.riskName || "N/A"} (Level ${sensorData.riskLevel ?? "N/A"}), Buzzer: ${buzzerState}, Note: ${nodeMsg}`
    : "Live ESP32/Wokwi sensor telemetry not attached";

  return `LIVE ATHLETE & ESP32 SENSOR CONTEXT (use when relevant to the user's question):
- Active Language: ${langMeta.name} (${langMeta.nativeName})
- Recovery Risk Score: ${riskLine}
- Latest Check-In (${activeCheckIn?.date || "None logged"}): Activity=${activeCheckIn?.activityType || "None"}, Duration=${activeCheckIn?.workoutDuration ?? "N/A"} min, RPE=${activeCheckIn?.perceivedIntensity ?? "N/A"}/10, Sleep=${activeCheckIn?.sleepHours ?? "N/A"} hrs, Fatigue=${activeCheckIn?.fatigue ?? "N/A"}/10, Soreness=${activeCheckIn?.soreness ?? "N/A"}/10, Hydration=${activeCheckIn?.hydrationLiters ?? "N/A"} L, Skipped Meals=${activeCheckIn?.skippedMeals?.join(", ") || "None"}
- ${trendLine}
- ESP32/Wokwi Sensor Telemetry: ${sensorLine}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractCandidateText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .filter((p) => typeof p?.text === "string")
    .map((p) => p.text)
    .join("")
    .trim();
}

function formatModelLabel(modelName) {
  if (modelName === "gemini-3.5-flash") return "Gemini 3.5 Flash";
  if (modelName === "gemini-3.5-flash-lite") return "Gemini 3.5 Flash Lite";
  if (modelName === "gemini-3.1-flash-lite") return "Gemini 3.1 Flash Lite";
  if (modelName === "openai/gpt-oss-120b") return "Groq GPT-OSS 120B";
  if (modelName === "openai/gpt-oss-20b") return "Groq GPT-OSS 20B";
  return modelName;
}

async function callGeminiModel({
  modelName,
  apiKey,
  systemInstructionText,
  contents,
  mode,
  timeoutMs,
  temperatureOverride,
}) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
  const controller = new AbortController();
  const effectiveTimeout = timeoutMs || (mode === "voice" ? 20000 : 25000);
  const timeoutId = setTimeout(() => controller.abort(), effectiveTimeout);

  const generationConfig = {
    temperature:
      temperatureOverride !== undefined
        ? temperatureOverride
        : mode === "voice"
          ? 0.5
          : 0.7,
    maxOutputTokens: mode === "voice" ? 260 : 1400,
  };

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstructionText }] },
        contents,
        generationConfig,
      }),
    });
  } catch (fetchErr) {
    const isTimeout = fetchErr?.name === "AbortError";
    const causeDetail = fetchErr?.cause?.code || fetchErr?.cause?.message || "";
    console.error(
      `[FuelMate AI] Gemini ${isTimeout ? "Timeout" : "Network"} Error (${modelName}):`,
      fetchErr?.name || "Error",
      fetchErr?.message || "Unknown fetch error",
      causeDetail ? `(cause: ${causeDetail})` : ""
    );
    const err = new Error(
      isTimeout
        ? "Gemini AI request timed out. Please try again."
        : "Network error communicating with Gemini AI service."
    );
    err.statusCode = isTimeout ? 504 : 502;
    err.errorCode = isTimeout ? "GEMINI_TIMEOUT" : "GEMINI_NETWORK_ERROR";
    err.isRetryable = true;
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  const data = await response.json().catch(() => ({}));
  return { response, data };
}

async function callGroqFallback({ apiKey, systemInstructionText, safeHistory, taggedUserMessage, mode }) {
  const groqModels = [
    String(config.GROQ_MODEL || process.env.GROQ_MODEL || "").trim(),
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
  ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

  const messages = [
    { role: "system", content: systemInstructionText },
    ...safeHistory.map((h) => ({
      role: h.role === "model" ? "assistant" : "user",
      content: h.parts?.[0]?.text || "",
    })),
    { role: "user", content: taggedUserMessage },
  ];

  let lastErr = null;
  for (const model of groqModels) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), mode === "voice" ? 15000 : 20000);
    try {
      const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages,
          temperature: mode === "voice" ? 0.5 : 0.7,
          reasoning_effort: "low",
          max_completion_tokens: mode === "voice" ? 800 : 2048,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        lastErr = new Error(data?.error?.message || `Groq HTTP ${resp.status} (${model})`);
        console.warn(`[FuelMate AI] Groq fallback ${model} failed:`, lastErr.message);
        continue;
      }
      const text = String(data?.choices?.[0]?.message?.content || "").trim();
      if (!text) {
        lastErr = new Error(`Groq ${model} returned an empty response.`);
        continue;
      }
      return { rawReply: text, model };
    } catch (err) {
      lastErr = err;
      console.warn(`[FuelMate AI] Groq fallback ${model} error:`, err?.message || err);
    } finally {
      clearTimeout(timeoutId);
    }
  }
  throw lastErr || new Error("Groq fallback failed on all models.");
}

async function fixMixedIndicScriptIfNeeded({ rawReply, resolvedLang, langMeta, modelName, apiKey, mode }) {
  const foreignRegex = FOREIGN_INDIC_REGEX[resolvedLang];
  if (!foreignRegex || !foreignRegex.test(rawReply)) {
    return rawReply;
  }

  console.warn(`[FuelMate AI] Detected unexpected script in ${langMeta.name} reply; normalizing...`);
  const rewriteRule =
    resolvedLang === "tanglish"
      ? `Rewrite the given text strictly in Tanglish (Tamil words written in English/Latin letters mixed with everyday English). Remove ALL Tamil Unicode or other Indian script characters. Preserve numbers and any [[ACTION|...]], [[REMINDER_PROPOSAL|...]], or [[FOLLOWUPS|...]] tags exactly.`
      : `Rewrite the given text so every non-English word uses strictly ${langMeta.name} (${langMeta.nativeName}) script. Preserve English technical terms, numbers, markdown formatting, and any [[ACTION|...]], [[REMINDER_PROPOSAL|...]], or [[FOLLOWUPS|...]] tags exactly.`;

  try {
    const { response, data } = await callGeminiModel({
      modelName,
      apiKey,
      mode,
      timeoutMs: 10000,
      temperatureOverride: 0.1,
      systemInstructionText: `${rewriteRule} Output ONLY the corrected text.`,
      contents: [{ role: "user", parts: [{ text: rawReply }] }],
    });
    if (response.ok) {
      const fixed = extractCandidateText(data);
      if (fixed && !foreignRegex.test(fixed)) return fixed;
    }
  } catch (err) {
    console.warn("[FuelMate AI] Script normalization skipped:", err?.message || err);
  }
  return rawReply;
}

async function chatWithFuelMate(userId, message, history = [], options = {}) {
  const preferredLanguage = String(options.preferredLanguage || "en").trim().toLowerCase();
  const mode = options.mode === "voice" ? "voice" : "chat";
  const assistantScope = options.assistantScope === "sports" ? "sports" : "general";
  const resolvedLang = detectLanguage(message, preferredLanguage);
  const langMeta = LANGUAGE_MAP[resolvedLang] || LANGUAGE_MAP.en;

  const geminiApiKey = String(config.GEMINI_API_KEY || process.env.GEMINI_API_KEY || "").trim();
  const groqApiKey = String(config.GROQ_API_KEY || process.env.GROQ_API_KEY || "").trim();

  if (!geminiApiKey && !groqApiKey) {
    const err = new Error(
      "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY (or GROQ_API_KEY) to server/.env to enable FuelMate AI."
    );
    err.statusCode = 503;
    err.errorCode = "GEMINI_NOT_CONFIGURED";
    throw err;
  }

  const recentCheckIns = await Storage.getCheckInsByUser(userId, { limit: 7 });
  const latestCheckIn = recentCheckIns[0] || null;
  const latestRisk = await Storage.getLatestRiskAssessment(userId);
  const liveSensor = typeof getLatestSensorData === "function" ? getLatestSensorData() : null;
  const emergencyCheck = evaluateEmergencySafety(String(message).toLowerCase());

  const contextSummary = buildBiometricContext({
    latestCheckIn,
    recentCheckIns,
    latestRisk,
    clientContext: options.clientContext || {},
    liveSensor,
    langMeta,
  });

  const safeHistory = Array.isArray(history)
    ? history
        .filter((h) => h && typeof h.text === "string" && h.text.trim())
        .slice(-10)
        .map((h) => ({
          role: h.role === "assistant" ? "model" : "user",
          parts: [{ text: h.text }],
        }))
    : [];

  while (safeHistory.length > 0 && safeHistory[0].role === "model") {
    safeHistory.shift();
  }

  // Strict highest-priority language override at the very end of the system prompt
  const strictLanguageRule = `STRICT LANGUAGE RULE: The user's active language is "${resolvedLang}" (${langMeta.name}). Ignore the language used in earlier conversation history. Reply strictly in ${resolvedLang === "tanglish" ? "Tanglish (Latin script ONLY — zero Tamil Unicode characters)" : langMeta.name}.`;

  const basePrompt = buildSystemPrompt({ mode, assistantScope, resolvedLang, langMeta });
  const systemInstructionText = `${basePrompt}\n\n${contextSummary}${
    emergencyCheck.isEmergency
      ? `\n\nURGENT SAFETY TRIGGERED: The user mentioned an acute red-flag symptom (${emergencyCheck.actionBanner?.message || "urgent symptom"}). Prioritize urgent emergency guidance (112 / 911) immediately.`
      : ""
  }\n\n${strictLanguageRule}`;

  // Attach explicit language tag to the latest user message so earlier history never traps the model
  const taggedUserMessage = `[Active Language: ${resolvedLang} — reply strictly in ${resolvedLang === "tanglish" ? "Tanglish (English letters only, no Tamil Unicode)" : langMeta.name}]\n${message}`;

  const contents = [
    ...safeHistory,
    {
      role: "user",
      parts: [{ text: taggedUserMessage }],
    },
  ];

  // Failover chain: gemini-3.5-flash -> gemini-3.5-flash-lite -> Groq (gpt-oss-120b -> gpt-oss-20b)
  const primaryModel = String(config.GEMINI_MODEL || "gemini-3.5-flash").trim();
  const liteModel = String(config.GEMINI_LITE_MODEL || "gemini-3.5-flash-lite").trim();
  const fallbackModels = [primaryModel, "gemini-3.5-flash", liteModel, "gemini-3.5-flash-lite"].filter(
    (m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx
  );

  let activeModel = primaryModel;
  let response = null;
  let data = {};
  let lastError = null;
  let usedGroq = false;
  let rawReply = "";

  if (geminiApiKey) {
    for (let mIdx = 0; mIdx < fallbackModels.length; mIdx++) {
      activeModel = fallbackModels[mIdx];
      const maxAttempts = mIdx === 0 ? 2 : 1;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          ({ response, data } = await callGeminiModel({
            modelName: activeModel,
            apiKey: geminiApiKey,
            systemInstructionText,
            contents,
            mode,
          }));
          lastError = null;

          if (response.ok) break;

          // Fail over on ANY non-OK response
          if (attempt < maxAttempts && (response.status === 503 || response.status === 429)) {
            const delayMs = 900 * attempt;
            console.warn(`[FuelMate AI] ${activeModel} returned HTTP ${response.status}. Retrying in ${delayMs}ms...`);
            await sleep(delayMs);
            continue;
          }
          if (mIdx < fallbackModels.length - 1) {
            console.warn(
              `[FuelMate AI] ${activeModel} returned HTTP ${response.status}; failing over to ${fallbackModels[mIdx + 1]}...`
            );
          }
          break;
        } catch (err) {
          lastError = err;
          response = null;
          if (attempt < maxAttempts && err.isRetryable) {
            const delayMs = 900 * attempt;
            console.warn(`[FuelMate AI] Transient error on ${activeModel}. Retrying in ${delayMs}ms...`);
            await sleep(delayMs);
            continue;
          }
          if (mIdx < fallbackModels.length - 1) {
            console.warn(`[FuelMate AI] Failing over from ${activeModel} to ${fallbackModels[mIdx + 1]}...`);
          }
          break;
        }
      }

      if (response && response.ok) break;
    }
  }

  // Automatic failover to Groq on ANY Gemini failure / non-OK response / network error
  const geminiFailed = !geminiApiKey || !response || !response.ok;
  if (geminiFailed && groqApiKey) {
    console.warn("[FuelMate AI] Gemini failed; failing over to Groq API (gpt-oss-120b -> gpt-oss-20b)...");
    try {
      const groqResult = await callGroqFallback({
        apiKey: groqApiKey,
        systemInstructionText,
        safeHistory,
        taggedUserMessage,
        mode,
      });
      rawReply = groqResult.rawReply;
      activeModel = groqResult.model;
      usedGroq = true;
    } catch (groqErr) {
      console.error("[FuelMate AI] Groq fallback also failed:", groqErr?.message || groqErr);
    }
  }

  if (!usedGroq) {
    if (!response) {
      throw lastError || new Error("Network error communicating with Gemini AI service.");
    }

    if (!response.ok) {
      const apiMsg = data?.error?.message || `Gemini API returned HTTP ${response.status}`;
      console.error(
        `[FuelMate AI] Upstream Gemini API Error (HTTP ${response.status}, model=${activeModel}):`,
        apiMsg,
        data?.error?.status || ""
      );

      if (response.status === 429) {
        const err = new Error("Gemini API rate limit reached — please wait 30 seconds and try again.");
        err.statusCode = 429;
        err.errorCode = "GEMINI_RATE_LIMIT";
        throw err;
      }

      if (response.status === 503) {
        const err = new Error("FuelMate AI is experiencing high traffic right now — please try again in a few seconds.");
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

    rawReply = extractCandidateText(data);
    if (!rawReply) {
      const err = new Error("Gemini API returned an empty response.");
      err.statusCode = 502;
      err.errorCode = "GEMINI_EMPTY_RESPONSE";
      throw err;
    }

    rawReply = await fixMixedIndicScriptIfNeeded({
      rawReply,
      resolvedLang,
      langMeta,
      modelName: activeModel,
      apiKey: geminiApiKey,
      mode,
    });
  }

  const { cleanText, pendingAction, followUpSuggestions } = extractGeminiMetaTags(rawReply);
  const finalText = mode === "voice" ? stripMarkdownForSpeech(cleanText) : cleanText;

  return {
    text: finalText,
    spokenText: stripMarkdownForSpeech(cleanText),
    isEmergency: Boolean(emergencyCheck.isEmergency),
    language: langMeta.code,
    providerMode: usedGroq ? "groq-fallback" : "gemini",
    provider: `${formatModelLabel(activeModel)} (${langMeta.nativeName})`,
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
