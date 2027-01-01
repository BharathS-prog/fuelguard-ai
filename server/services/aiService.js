/**
 * FuelGuard AI - Real-Time Gemini Conversational AI Service (+ Free Groq Fallback)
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

const SUPPORTED_LANGUAGES = [
  { code: "en", bcp47: "en-IN", name: "English", nativeName: "English" },
  { code: "ta", bcp47: "ta-IN", name: "Tamil", nativeName: "à®¤à®®à®¿à®´à¯" },
  { code: "hi", bcp47: "hi-IN", name: "Hindi", nativeName: "à¤¹à¤¿à¤¨à¥à¤¦à¥€" },
  { code: "te", bcp47: "te-IN", name: "Telugu", nativeName: "à°¤à±†à°²à±à°—à±" },
  { code: "ml", bcp47: "ml-IN", name: "Malayalam", nativeName: "à´®à´²à´¯à´¾à´³à´‚" },
  { code: "kn", bcp47: "kn-IN", name: "Kannada", nativeName: "à²•à²¨à³à²¨à²¡" },
  { code: "bn", bcp47: "bn-IN", name: "Bengali", nativeName: "à¦¬à¦¾à¦‚à¦²à¦¾" },
  { code: "mr", bcp47: "mr-IN", name: "Marathi", nativeName: "à¤®à¤°à¤¾à¤ à¥€" },
];

const LANGUAGE_MAP = Object.fromEntries(SUPPORTED_LANGUAGES.map((l) => [l.code, l]));

const FOREIGN_INDIC_REGEX = {
  en: /[\u0900-\u0D7F]/,
  ta: /[\u0900-\u097F\u0980-\u09FF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/,
  hi: /[\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/,
  mr: /[\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/,
  te: /[\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C80-\u0CFF\u0D00-\u0D7F]/,
  ml: /[\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF]/,
  kn: /[\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F]/,
  bn: /[\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/,
};

function buildSystemPrompt({ mode, assistantScope, resolvedLang, langMeta }) {
  const isVoice = mode === "voice";
  const isGeneral = assistantScope === "general";

  const scriptRule =
    resolvedLang === "ta"
      ? `Write strictly in native Tamil script (Latin script is allowed only for code snippets, numbers, acronyms, and technical/brand terms like FuelGuard AI, ESP32, Python, API, RPE). Do NOT output Hindi/Devanagari (such as "à¤°à¤¿à¤•à¤µà¤°à¥€"), Telugu, Malayalam, Kannada, or Bengali characters. Do NOT reply in Romanized Tanglish unless the user explicitly asks for Tanglish letters â€” native Tamil script ensures clear voice pronunciation. Do not add parenthetical English translations after Tamil words (avoid "à®šà¯‹à®°à¯à®µà¯ (Fatigue)") so voice output stays purely in Tamil.`
      : resolvedLang === "en"
        ? `Reply clearly in natural English.`
        : `Reply strictly in ${langMeta.name} (${langMeta.nativeName}) using ${langMeta.name} script (Latin script allowed only for code snippets, numbers, and technical/brand terms). Do NOT mix in other Indian language scripts.`;

  if (isVoice) {
    return `You are FuelMate AI, a warm, intelligent, general-purpose daily-life voice assistant built into FuelGuard AI (comparable to Gemini or ChatGPT).

VOICE MODE RULES:
1. ${isGeneral
        ? "GENERAL DAILY-LIFE ASSISTANT: Answer ANY everyday question naturally and accurately â€” coding, studies, science, math, cooking, travel, writing, general knowledge, health facts, casual greetings, workouts, nutrition, and sleep."
        : "SPORTS & GENERAL ASSISTANT: Answer sports, recovery, and general questions clearly and naturally."
      }
2. CONTEXT GATING: The PERSONAL BIOMETRIC CONTEXT below is ONLY for questions about the user's own recovery, sleep, fatigue, check-in, meals, workout load, risk score, or ESP32 sensors. Do NOT mention FuelGuard scores, check-ins, workouts, sensors, or calibration notices when answering unrelated general questions.
3. FAST SPOKEN STYLE: Keep replies crisp and natural for fast voice playback â€” strictly 1 to 2 short, conversational sentences. Avoid markdown symbols (###, **, *, backticks, bullet lists) and emojis.
4. LANGUAGE & SCRIPT PURITY: ${scriptRule}
5. CALIBRATION HONESTY (only when asked about personal metrics): If biometric metrics are missing, uncalibrated, or zero, state that baseline sensor calibration is pending rather than claiming 0/100 is optimal.
6. SAFETY: You are a wellness co-pilot and general assistant, not a doctor. If the user reports urgent red-flag symptoms (chest pain, fainting, severe shortness of breath, acute confusion), immediately advise stopping activity and calling emergency services (112 / 911).
7. REMINDERS: If the user asks to set a reminder, confirm briefly and append at the very end:
   [[REMINDER_PROPOSAL|title=<short title>|time=<time label>|category=<hydrationReminders|mealReminders|checkinReminders|recoveryReminders|sleepReminders>]]
8. FOLLOW-UPS: Append 2 short spoken follow-up suggestions in ${langMeta.name} at the very end on one line:
   [[FOLLOWUPS|Follow-up 1|Follow-up 2]]`;
  }

  return `You are FuelMate AI, an intelligent, warm, and highly capable general-purpose AI assistant built into FuelGuard AI (comparable to Gemini / ChatGPT).

CORE CAPABILITIES & BEHAVIOR:
1. ${isGeneral
      ? "EVERYDAY GENERAL ASSISTANT: Answer ANY general daily-life question thoroughly and accurately â€” coding, debugging, math, studies, explanations, writing/emails, cooking, travel, productivity, science, general health facts, casual chat, and sports/recovery."
      : "SPORTS & RECOVERY ASSISTANT: Answer sports science, nutrition, sleep, recovery, and general questions accurately."
    }
2. CONTEXT GATING: Only reference the PERSONAL BIOMETRIC CONTEXT below when the user asks about their own recovery, status, check-in, sleep, fatigue, soreness, meals, hydration, training load, risk score, or ESP32/Wokwi sensor alerts (or shares personal symptoms like feeling tired/sore). For unrelated daily-life questions, ignore the biometric context and NEVER mention risk scores, sensors, or calibration notices.
3. LANGUAGE & SCRIPT PURITY: ${scriptRule}
4. DIRECT, EMPATHETIC RESPONSES: Give direct, helpful answers without generic "Here is what you can ask me" menus.
5. CALIBRATION HONESTY (only when asked about personal metrics): If biometric metrics are missing, uncalibrated, or zero, explicitly note that baseline sensor calibration is pending rather than calling 0/100 optimal.
6. SAFETY BOUNDARIES: You are a general assistant and wellness co-pilot, not a medical doctor. Do not diagnose disease or prescribe medications. If urgent red-flag symptoms are mentioned (chest pain, fainting, severe shortness of breath, acute confusion), instruct them to stop activity and seek urgent medical help (112 / 911).
7. REMINDERS: If the user asks to set a reminder, confirm naturally and append on its own line at the end:
   [[REMINDER_PROPOSAL|title=<short title>|time=<time label>|category=<hydrationReminders|mealReminders|checkinReminders|recoveryReminders|sleepReminders>]]
8. DYNAMIC FOLLOW-UP CHIPS: At the very end of every response, append 2-3 short, contextually relevant follow-up questions in ${langMeta.name} on a single line:
   [[FOLLOWUPS|Question 1|Question 2|Question 3]]`;
}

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
    /\b(saapidala|saapadu|sapdala|sapta|saaptiya|thookam|thoonginen|thunginen|tanni|thanni|vali|valikuthu|valikudhu|bayangara|kalai|mathiyam|iruku|irukku|enna|ennoda|epdi|eppadi|eppo|pannu|pannanum|sollu|mudiyala|mudichuten|sorvu|romba|illa|varala|varamatenguthu|kudichuten|venum|vanakkam|machan|machi|nanba|aachu|aagiduchu)\b/.test(
      lower
    )
  ) {
    return "ta";
  }

  return LANGUAGE_MAP[preferredLanguage] ? preferredLanguage : "en";
}

function stripMarkdownForSpeech(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_`~>|]/g, " ")
    .replace(/^\s*[-â€¢]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/([\u0B80-\u0BFF])\s*\([A-Za-z][A-Za-z\s\-/,&]*\)/g, "$1")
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
        .map((s) => s.replace(/^[-*â€¢\d.)\s]+/, "").trim())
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
    ? `${activeRisk.score}/100 (${activeRisk.band} - ${activeRisk.bandName || "Risk"})`
    : "Baseline calibration pending (no verified check-in or calibrated score yet â€” do NOT call 0/100 optimal)";

  const motionVal = sensorData?.motionIndex ?? sensorData?.motion ?? "N/A";
  const buzzerState =
    sensorData?.buzzerActive || sensorData?.buzzerOn || sensorData?.alarmActive ? "ACTIVE ALARM" : "OFF";
  const nodeMsg = sensorData?.message || sensorData?.nodeMessage || "None";

  const sensorLine = sensorData
    ? `Temp: ${sensorData.temperature ?? "N/A"}Â°C, Motion: ${motionVal}, Hardware Risk: ${sensorData.riskName || "N/A"} (Level ${sensorData.riskLevel ?? "N/A"}), Buzzer: ${buzzerState}, Note: ${nodeMsg}`
    : "Live ESP32/Wokwi sensor telemetry not attached";

  return `PERSONAL BIOMETRIC CONTEXT (REFERENCE ONLY IF THE USER ASKS ABOUT THEIR PERSONAL STATUS, SLEEP, CHECK-IN, MEALS, WORKOUT, RISK SCORE, OR SENSORS â€” IGNORE FOR GENERAL EVERYDAY QUESTIONS):
- Response Language: ${langMeta.name} (${langMeta.nativeName})
- Recovery Risk Score: ${riskLine}
- Latest Check-In (${activeCheckIn?.date || "None logged"}): Activity=${activeCheckIn?.activityType || "None"}, Duration=${activeCheckIn?.workoutDuration ?? "N/A"} min, RPE=${activeCheckIn?.perceivedIntensity ?? "N/A"}/10, Sleep=${activeCheckIn?.sleepHours ?? "N/A"} hrs, Fatigue=${activeCheckIn?.fatigue ?? "N/A"}/10, Soreness=${activeCheckIn?.soreness ?? "N/A"}/10, Hydration=${activeCheckIn?.hydrationLiters ?? "N/A"} L, Skipped Meals=${activeCheckIn?.skippedMeals?.join(", ") || "None"}
- Hardware Telemetry: ${sensorLine}`;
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
  if (modelName === "gemini-3.5-flash-lite") return "Gemini 3.5 Flash Lite";
  if (modelName === "gemini-3.1-flash-lite") return "Gemini 3.1 Flash Lite";
  if (modelName === "gemini-3.5-flash") return "Gemini 3.5 Flash";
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
    maxOutputTokens: mode === "voice" ? 220 : 1200,
  };

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstructionText }],
        },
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

async function callGroqFallback({ apiKey, systemInstructionText, safeHistory, message, mode }) {
  const groqModels = [
    String(process.env.GROQ_MODEL || "").trim(),
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
  ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

  const messages = [
    { role: "system", content: systemInstructionText },
    ...safeHistory.map((h) => ({
      role: h.role === "model" ? "assistant" : "user",
      content: h.parts?.[0]?.text || "",
    })),
    { role: "user", content: message },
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

  console.warn(`[FuelMate AI] Detected mixed Indic script in ${langMeta.name} reply; normalizing script...`);
  try {
    const { response, data } = await callGeminiModel({
      modelName,
      apiKey,
      mode,
      timeoutMs: 10000,
      temperatureOverride: 0.1,
      systemInstructionText: `Rewrite the given text so every non-English word uses strictly ${langMeta.name} (${langMeta.nativeName}) script. Replace any stray words written in Hindi/Devanagari or other Indian scripts with the correct ${langMeta.name} equivalent. Preserve English technical terms, numbers, markdown formatting, and any [[REMINDER_PROPOSAL|...]] or [[FOLLOWUPS|...]] lines exactly. Output ONLY the corrected text.`,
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
  const preferredLanguage = options.preferredLanguage || "en";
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
      .slice(-10)
      .map((h) => ({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text: h.text }],
      }))
    : [];

  while (safeHistory.length > 0 && safeHistory[0].role === "model") {
    safeHistory.shift();
  }

  const basePrompt = buildSystemPrompt({ mode, assistantScope, resolvedLang, langMeta });
  const systemInstructionText = `${basePrompt}\n\n${contextSummary}${emergencyCheck.isEmergency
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

  const primaryModel = (config.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const fallbackModels = [
    primaryModel,
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
  ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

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
          const isTransientStatus = response.status === 503 || response.status === 429;
          if (!isTransientStatus) break;

          if (attempt < maxAttempts) {
            const delayMs = 1200 * attempt;
            console.warn(
              `[FuelMate AI] ${activeModel} returned HTTP ${response.status}. Retrying in ${delayMs}ms...`
            );
            await sleep(delayMs);
          } else if (mIdx < fallbackModels.length - 1) {
            console.warn(
              `[FuelMate AI] ${activeModel} returned HTTP ${response.status}; switching to fallback ${fallbackModels[mIdx + 1]}...`
            );
          }
        } catch (err) {
          lastError = err;
          response = null;
          if (!err.isRetryable) throw err;
          if (attempt < maxAttempts) {
            const delayMs = 1200 * attempt;
            console.warn(`[FuelMate AI] Transient fetch error on ${activeModel}. Retrying in ${delayMs}ms...`);
            await sleep(delayMs);
          } else if (mIdx < fallbackModels.length - 1) {
            console.warn(`[FuelMate AI] Switching from ${activeModel} to fallback ${fallbackModels[mIdx + 1]}...`);
          }
        }
      }

      if (response && response.ok) break;
      if (response && response.status !== 503 && response.status !== 429) break;
    }
  }

  const geminiFailedTransiently = !geminiApiKey || !response || !response.ok;

  if (geminiFailedTransiently && groqApiKey) {
    console.warn("[FuelMate AI] Gemini unavailable (503/429/timeout); failing over to Groq API...");
    try {
      const groqResult = await callGroqFallback({
        apiKey: groqApiKey,
        systemInstructionText,
        safeHistory,
        message,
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
        const err = new Error("Gemini API rate limit reachedâ€”please wait 30 seconds and try again.");
        err.statusCode = 429;
        err.errorCode = "GEMINI_RATE_LIMIT";
        throw err;
      }

      if (response.status === 503) {
        const err = new Error(
          "FuelMate AI is experiencing high traffic right nowâ€”please try again in a few seconds."
        );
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
