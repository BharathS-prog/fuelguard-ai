/**
 * FuelGuard AI - Voice Check-In (Text + Audio) & Neural TTS Routes
 * Primary TTS: Microsoft Edge Neural TTS (msedge-tts)
 *   - Tamil: ta-IN-ValluvarNeural (rate: "+4%", pitch: "-2Hz") -> fallback ta-IN-PallaviNeural
 *   - English / Tanglish / Multilingual: en-US-AndrewMultilingualNeural -> fallback en-IN-PrabhatNeural
 * Fallbacks: google-tts-api -> Gemini TTS -> browser speechSynthesis
 */
const dns = require("dns");
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Ignore on runtimes that do not support setDefaultResultOrder
}

const express = require("express");
const crypto = require("crypto");
const googleTTS = require("google-tts-api");
const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");
const { config } = require("../config/env");
const { authenticateOptional } = require("../middleware/auth");
const { parseVoiceTranscriptAsync, parseVoiceAudioAsync } = require("../services/voiceParser");

const router = express.Router();

const EDGE_TTS_TIMEOUT_MS = 10000;
const GOOGLE_TTS_TIMEOUT_MS = 8000;

const NEURAL_VOICE_CONFIG = {
  ta: [
    { voice: "ta-IN-ValluvarNeural", rate: "+4%", pitch: "-2Hz" },
    { voice: "ta-IN-PallaviNeural", rate: "+3%", pitch: "0Hz" },
  ],
  en: [
    { voice: "en-US-AndrewMultilingualNeural", rate: "+4%", pitch: "-1Hz" },
    { voice: "en-IN-PrabhatNeural", rate: "+4%", pitch: "-1Hz" },
  ],
  tanglish: [
    { voice: "en-US-AndrewMultilingualNeural", rate: "+4%", pitch: "-1Hz" },
    { voice: "en-IN-PrabhatNeural", rate: "+4%", pitch: "-1Hz" },
  ],
  hi: [{ voice: "hi-IN-MadhurNeural", rate: "+4%", pitch: "-1Hz" }],
  te: [{ voice: "te-IN-MohanNeural", rate: "+4%", pitch: "-1Hz" }],
  ml: [{ voice: "ml-IN-MidhunNeural", rate: "+4%", pitch: "-1Hz" }],
  kn: [{ voice: "kn-IN-GaganNeural", rate: "+4%", pitch: "-1Hz" }],
  bn: [{ voice: "bn-IN-BashkarNeural", rate: "+4%", pitch: "-1Hz" }],
  mr: [{ voice: "mr-IN-ManoharNeural", rate: "+4%", pitch: "-1Hz" }],
};

// --- Gemini Fallback TTS Configuration ---
const PRIMARY_TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts";
const FALLBACK_TTS_MODEL =
  PRIMARY_TTS_MODEL === "gemini-3.8-flash-lite-tts"
    ? "gemini-3.8-flash-tts"
    : "gemini-3.8-flash-lite-tts";
const FIXED_VOICE = process.env.FUELMATE_TTS_VOICE || "Aoede";
const ALLOWED_VOICES = new Set(["Kore", "Aoede", "Charon", "Puck", "Fenrir", "Enceladus"]);
const MAX_CACHE_ITEMS = 80;
const PER_ATTEMPT_TIMEOUT_MS = 9000;

const LANGUAGE_NAMES = {
  en: "English",
  ta: "Tamil",
  tanglish: "Tanglish",
  hi: "Hindi",
  te: "Telugu",
  ml: "Malayalam",
  kn: "Kannada",
  bn: "Bengali",
  mr: "Marathi",
};

const TAMIL_PHONETIC_REPLACEMENTS = [
  [/\bFuelGuard\s*AI\b/gi, "ஃபியூவல்கார்ட் ஏ.ஐ"],
  [/\bFuelMate\s*AI\b/gi, "ஃபியூவல்மேட் ஏ.ஐ"],
  [/\bFuelGuard\b/gi, "ஃபியூவல்கார்ட்"],
  [/\bFuelMate\b/gi, "ஃபியூவல்மேட்"],
  [/\bVyraxon\b/gi, "வைராக்சன்"],
  [/\bESP\s*32\b/gi, "ஈ.எஸ்.பி 32"],
  [/\bWokwi\b/gi, "வோக்வி"],
  [/\bCheck-?in\b/gi, "செக் இன்"],
  [/\bCRITICAL\b/gi, "கிரிட்டிகல்"],
  [/\bSTABLE\b/gi, "சீரான நிலை"],
  [/\bORANGE\b/gi, "ஆரஞ்சு"],
  [/\bYELLOW\b/gi, "மஞ்சள்"],
  [/\bGREEN\b/gi, "பச்சை"],
  [/\bRED\b/gi, "சிவப்பு"],
  [/\bLevel\b/gi, "லெவல்"],
  [/\bRecovery\b/gi, "மீட்பு"],
  [/\bFatigue\b/gi, "சோர்வு"],
  [/\bSoreness\b/gi, "தசை வலி"],
  [/\bHydration\b/gi, "நீர்ச்சத்து"],
  [/\bWorkout\b/gi, "பயிற்சி"],
  [/\bSleep\b/gi, "தூக்கம்"],
  [/\bProtein\b/gi, "புரதம்"],
  [/\bCarbs\b/gi, "கார்போஹைட்ரேட்"],
  [/\bCalories\b/gi, "கலோரிகள்"],
  [/\bRPE\b/gi, "ஆர்.பி.இ"],
  [/\bHRV\b/gi, "எச்.ஆர்.வி"],
  [/\bBPM\b/gi, "பி.பி.எம்"],
  [/\bAPI\b/gi, "ஏ.பி.ஐ"],
  [/\bAI\b/gi, "ஏ.ஐ"],
  [/°C/gi, " டிகிரி செல்சியஸ் "],
  [/(\d+(?:\.\d+)?)\s*\/\s*100\b/g, "100 க்கு $1"],
  [/(\d+(?:\.\d+)?)\s*\/\s*10\b/g, "10 க்கு $1"],
  [/(\d+(?:\.\d+)?)\s*%/g, "$1 சதவீதம்"],
  [/(\d+(?:\.\d+)?)\s*mL\b/gi, "$1 மில்லி லிட்டர்"],
  [/(\d+(?:\.\d+)?)\s*km\b/gi, "$1 கிலோமீட்டர்"],
  [/(\d+(?:\.\d+)?)\s*kg\b/gi, "$1 கிலோகிராம்"],
  [/(\d+(?:\.\d+)?)\s*L\b/g, "$1 லிட்டர்"],
  [/\bhrs\b/gi, " மணி நேரம்"],
  [/\bhr\b/gi, " மணி நேரம்"],
  [/\bmins\b/gi, " நிமிடங்கள்"],
  [/\bmin\b/gi, " நிமிடம்"],
];

const audioCache = new Map();
const inFlightTTS = new Map();
let cachedGenAIModule = null;
let cachedTTSClient = null;

function getApiKey() {
  return String(config.GEMINI_API_KEY || process.env.GEMINI_API_KEY || "").trim();
}

function detectEffectiveSpeechLang(rawText = "", fallbackLang = "en") {
  if (fallbackLang === "tanglish") return "tanglish";
  const s = String(rawText || "");
  if (/[\u0B80-\u0BFF]/.test(s)) return "ta";
  if (/[\u0C00-\u0C7F]/.test(s)) return "te";
  if (/[\u0D00-\u0D7F]/.test(s)) return "ml";
  if (/[\u0C80-\u0CFF]/.test(s)) return "kn";
  if (/[\u0980-\u09FF]/.test(s)) return "bn";
  if (/[\u0900-\u097F]/.test(s)) return fallbackLang === "mr" ? "mr" : "hi";
  return LANGUAGE_NAMES[fallbackLang] ? fallbackLang : "en";
}

function buildSpeechStyle(lang = "en", requestedStyle = "", priority = "normal") {
  if (requestedStyle && String(requestedStyle).trim()) {
    return String(requestedStyle).trim().slice(0, 220);
  }
  const urgentTone = priority === "critical";
  if (lang === "ta") {
    return urgentTone
      ? "Speak in natural native Indian Tamil (ta-IN), urgent yet calm and authoritative, with accurate Tamil vowel lengths, crisp consonants, and brisk clear pacing."
      : "Speak in natural native Indian Tamil (ta-IN), warm and clear, with accurate Tamil vowel lengths, crisp consonants, and a responsive natural conversational pace.";
  }
  if (lang !== "en" && LANGUAGE_NAMES[lang]) {
    const langName = LANGUAGE_NAMES[lang];
    return urgentTone
      ? `Speak in natural native ${langName}, urgent yet calm and crystal clear, with accurate pronunciation and brisk pacing.`
      : `Speak in natural native ${langName}, warm and clear, with accurate pronunciation and a responsive conversational pace.`;
  }
  return urgentTone
    ? "Speak in clear, calm, urgent, authoritative Indian English with crisp articulation and brisk pacing."
    : "Speak in clear, warm, natural Indian English with a responsive conversational pace and crisp pronunciation.";
}

async function getTTSClient() {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured in config/env.");
  if (!cachedGenAIModule) {
    cachedGenAIModule = await import("@google/genai");
  }
  const { GoogleGenAI } = cachedGenAIModule;
  if (!cachedTTSClient) {
    cachedTTSClient = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });
  }
  return cachedTTSClient;
}

function cleanTextForSpeech(rawText = "", language = "en") {
  let text = String(rawText)
    .replace(/\[{1,2}\s*FOLLOWUPS\b[\s\S]*$/i, "")
    .replace(/\[\[REMINDER_PROPOSAL\|[^\]]+\]\]/gi, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/[*_~#>|]+/g, " ")
    .replace(/\r?\n+/g, ". ");

  if (language === "ta") {
    text = text.replace(/([\u0B80-\u0BFF])\s*\([A-Za-z][A-Za-z\s\-/,&]*\)/g, "$1");
    text = text.replace(/([A-Za-z0-9])-([a-z]{1,4})\b/g, "$1 $2");
    for (const [pattern, replacement] of TAMIL_PHONETIC_REPLACEMENTS) {
      text = text.replace(pattern, replacement);
    }
    text = text.replace(/[()[\]]/g, " ").replace(/\s*:\s*/g, ", ");
  } else {
    text = text
      .replace(/°C/gi, " degrees Celsius ")
      .replace(/(\d+(?:\.\d+)?)\s*\/\s*100\b/g, "$1 out of 100")
      .replace(/(\d+(?:\.\d+)?)\s*\/\s*10\b/g, "$1 out of 10")
      .replace(/\bhrs\b/gi, "hours")
      .replace(/\bhr\b/gi, "hour")
      .replace(/\bmins\b/gi, "minutes")
      .replace(/\bmin\b/gi, "minute");
  }

  text = text
    .replace(/\.{2,}/g, ".")
    .replace(/,\s*,+/g, ",")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length > 900) {
    const sliced = text.slice(0, 900);
    const stop = Math.max(sliced.lastIndexOf("."), sliced.lastIndexOf("?"), sliced.lastIndexOf("!"));
    text = stop > 300 ? sliced.slice(0, stop + 1) : sliced;
  }
  return text;
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function synthesizeWithEdgeNeuralTTS({ text, lang, preferFemale = false }) {
  const candidates = [...(NEURAL_VOICE_CONFIG[lang] || NEURAL_VOICE_CONFIG.en)];
  if (lang === "ta" && preferFemale && candidates.length > 1) {
    candidates.reverse();
  }

  let lastErr = null;
  for (const cfg of candidates) {
    const tts = new MsEdgeTTS();
    try {
      await withTimeout(
        tts.setMetadata(cfg.voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3),
        EDGE_TTS_TIMEOUT_MS,
        `edge-tts-init-${cfg.voice}`
      );

      const streamResult = tts.toStream(text, {
        rate: cfg.rate,
        pitch: cfg.pitch,
      });
      const audioStream = streamResult?.audioStream || streamResult;

      const audioBuffer = await withTimeout(
        new Promise((resolve, reject) => {
          const chunks = [];
          audioStream.on("data", (chunk) => chunks.push(chunk));
          audioStream.on("end", () => resolve(Buffer.concat(chunks)));
          audioStream.on("error", reject);
        }),
        EDGE_TTS_TIMEOUT_MS,
        `edge-tts-stream-${cfg.voice}`
      );

      if (!audioBuffer || audioBuffer.length === 0) {
        throw new Error(`Edge Neural TTS (${cfg.voice}) returned empty audio.`);
      }

      return {
        audioBase64: audioBuffer.toString("base64"),
        mimeType: "audio/mpeg",
        voice: cfg.voice,
        model: "edge-neural-tts",
        provider: "edge-neural-tts",
      };
    } catch (err) {
      lastErr = err;
      console.warn(`[Voice TTS] Edge Neural ${cfg.voice} failed (${err?.message || err}); trying next voice...`);
    } finally {
      try {
        tts.close();
      } catch {
        // ignore
      }
    }
  }
  throw lastErr || new Error("Edge Neural TTS failed on all configured voices.");
}

async function synthesizeWithGoogleTTS({ text, lang }) {
  const safeLang = lang === "tanglish" ? "en" : LANGUAGE_NAMES[lang] ? lang : "ta";
  const results = await withTimeout(
    googleTTS.getAllAudioBase64(text, {
      lang: safeLang,
      slow: false,
      host: "https://translate.google.com",
      timeout: GOOGLE_TTS_TIMEOUT_MS,
    }),
    GOOGLE_TTS_TIMEOUT_MS,
    "google-tts"
  );

  const buffers = (results || []).map((r) => Buffer.from(r.base64, "base64"));
  const audioBuffer = Buffer.concat(buffers);

  if (!audioBuffer || audioBuffer.length === 0) {
    throw new Error("Google TTS returned empty audio.");
  }

  return {
    audioBase64: audioBuffer.toString("base64"),
    mimeType: "audio/mpeg",
    voice: `google-tts-${safeLang}`,
    model: "google-tts-api",
    provider: "google-tts",
  };
}

async function synthesizeWithGeminiFallback({ ttsClient, preparedText, effectiveStyle, selectedVoice }) {
  const modelsToTry = [PRIMARY_TTS_MODEL, FALLBACK_TTS_MODEL].filter(
    (m, i, arr) => Boolean(m) && arr.indexOf(m) === i
  );
  let lastErr = null;

  for (const model of modelsToTry) {
    try {
      const speech = await withTimeout(
        ttsClient.interactions.create({
          model,
          input: [
            {
              type: "user_input",
              content: [
                {
                  type: "text",
                  text: preparedText,
                  annotations: [{ type: "speech_metadata", style: effectiveStyle }],
                },
              ],
            },
          ],
          response_format: { type: "audio", mime_type: "audio/wav" },
          generation_config: { speech_config: [{ voice: selectedVoice }] },
        }),
        PER_ATTEMPT_TIMEOUT_MS,
        model
      );

      const audioBase64 = speech?.output_audio?.data;
      if (!audioBase64) throw new Error(`${model} returned empty audio.`);
      return {
        audioBase64,
        mimeType: "audio/wav",
        voice: selectedVoice,
        model,
        provider: "gemini-fallback",
      };
    } catch (err) {
      lastErr = err;
      console.warn(`[Voice TTS] ${model} failed (${err?.message || err}); trying next model if available...`);
    }
  }
  throw lastErr || new Error("TTS generation failed on all models.");
}

async function translateAlertIfNeeded(text, targetLang) {
  const apiKey = getApiKey();
  if (!apiKey || !targetLang || !LANGUAGE_NAMES[targetLang] || targetLang === "en") return text;
  const model = String(process.env.GEMINI_PARSE_MODEL || config.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  try {
    const resp = await withTimeout(
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Connection: "close" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Translate this urgent athlete safety alert into natural, clear spoken ${LANGUAGE_NAMES[targetLang]}. Use strictly ${LANGUAGE_NAMES[targetLang]} script. Output ONLY the translated text:\n\n${text}`,
                },
              ],
            },
          ],
          generationConfig: { temperature: 0.1 },
        }),
      }),
      6000,
      "translateAlert"
    );
    const data = await resp.json().catch(() => ({}));
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || text;
  } catch {
    return text;
  }
}

router.post("/parse", authenticateOptional, async (req, res) => {
  const { transcript, language = "en" } = req.body || {};
  if (!transcript || typeof transcript !== "string") {
    return res.status(400).json({ success: false, error: "Transcript text is required." });
  }
  try {
    const parsed = await parseVoiceTranscriptAsync(transcript, language);
    return res.json({ success: true, result: parsed });
  } catch (err) {
    console.error("[Voice Parse] Error:", err?.message || err);
    return res.status(500).json({ success: false, error: "Unable to parse voice check-in." });
  }
});

router.post("/parse-audio", authenticateOptional, async (req, res) => {
  const { audioBase64, mimeType = "audio/webm", language = "en" } = req.body || {};
  if (!audioBase64 || typeof audioBase64 !== "string") {
    return res.status(400).json({ success: false, error: "Audio payload is required." });
  }
  try {
    const parsed = await parseVoiceAudioAsync(audioBase64, mimeType, language);
    return res.json({ success: true, result: parsed });
  } catch (err) {
    console.error("[Voice Audio Parse] Error:", err?.message || err);
    return res.status(502).json({
      success: false,
      error: err?.message || "Unable to transcribe audio recording.",
    });
  }
});

router.post("/tts", authenticateOptional, async (req, res) => {
  try {
    const { text, language = "en", style, translateTo, voice, priority = "normal" } = req.body || {};
    let targetLang = translateTo || detectEffectiveSpeechLang(text, language);
    let preparedText = cleanTextForSpeech(text, targetLang);
    if (!preparedText) {
      return res.status(400).json({ success: false, error: "Text is required for speech." });
    }

    if (translateTo && translateTo !== "en" && translateTo !== language) {
      preparedText = cleanTextForSpeech(
        await translateAlertIfNeeded(preparedText, translateTo),
        translateTo
      );
      targetLang = translateTo;
    }

    const selectedVoice = ALLOWED_VOICES.has(voice) ? voice : FIXED_VOICE;
    const effectiveStyle = buildSpeechStyle(targetLang, style, priority);

    const cacheKey = crypto
      .createHash("sha1")
      .update(`edge-neural:${targetLang}:${req.body?.voice || ""}:${preparedText}`)
      .digest("hex");

    if (audioCache.has(cacheKey)) {
      const cached = audioCache.get(cacheKey);
      audioCache.delete(cacheKey);
      audioCache.set(cacheKey, cached);
      return res.json({
        success: true,
        ...cached,
        detectedLanguage: targetLang,
        cached: true,
      });
    }

    // Deduplicate concurrent clicks for the exact same audio instead of blocking unrelated clicks
    let pendingPromise = inFlightTTS.get(cacheKey);
    if (!pendingPromise) {
      const preferFemale = String(req.body?.voice || "").toLowerCase().includes("pallavi");
      pendingPromise = (async () => {
        try {
          return await synthesizeWithEdgeNeuralTTS({
            text: preparedText,
            lang: targetLang,
            preferFemale,
          });
        } catch (edgeErr) {
          console.warn(
            `[Voice TTS] Edge Neural TTS failed (${edgeErr?.message || edgeErr}); falling back to Google TTS...`
          );
          try {
            return await synthesizeWithGoogleTTS({
              text: preparedText,
              lang: targetLang,
            });
          } catch (googleErr) {
            console.warn(
              `[Voice TTS] Google TTS failed (${googleErr?.message || googleErr}); falling back to Gemini TTS...`
            );
            const ttsClient = await getTTSClient();
            if (!ttsClient.interactions || typeof ttsClient.interactions.create !== "function") {
              throw googleErr;
            }
            return synthesizeWithGeminiFallback({
              ttsClient,
              preparedText,
              effectiveStyle,
              selectedVoice,
            });
          }
        }
      })();
      inFlightTTS.set(cacheKey, pendingPromise);
      pendingPromise.finally(() => inFlightTTS.delete(cacheKey)).catch(() => { });
    }

    const result = await pendingPromise;

    if (audioCache.size >= MAX_CACHE_ITEMS) {
      audioCache.delete(audioCache.keys().next().value);
    }
    audioCache.set(cacheKey, result);

    return res.json({
      success: true,
      ...result,
      detectedLanguage: targetLang,
      cached: false,
    });
  } catch (err) {
    console.error("[Voice TTS] Failed:", err?.message || err);
    return res.status(502).json({ success: false, error: err?.message || "TTS generation failed." });
  }
});

module.exports = router;