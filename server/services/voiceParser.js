/**
 * FuelGuard AI - Fast Voice Check-In Parser (Direct Gemini REST + Hardened Fallback)
 */
const dns = require("dns");
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Ignore on runtimes that do not support setDefaultResultOrder
}

const { config } = require("../config/env");

const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, "one hundred": 100,
};

const VALID_MEALS = ["Breakfast", "Lunch", "Dinner", "Snacks"];

const LANGUAGE_LABELS = {
  en: "English", ta: "Tamil", hi: "Hindi", te: "Telugu",
  ml: "Malayalam", kn: "Kannada", bn: "Bengali", mr: "Marathi",
};

function parseSpokenNumber(text) {
  if (text === null || text === undefined) return null;
  const s = String(text).trim().toLowerCase();
  const numMatch = s.match(/-?\d+(?:\.\d+)?/);
  if (numMatch) {
    const n = Number.parseFloat(numMatch[0]);
    return Number.isNaN(n) ? null : n;
  }
  if (s === "half" || s === "half an" || s === "half an hour") return 0.5;
  if (NUMBER_WORDS[s] !== undefined) return NUMBER_WORDS[s];

  const tokens = s.split(/[\s-]+/);
  if (tokens.length === 2 && NUMBER_WORDS[tokens[0]] !== undefined && NUMBER_WORDS[tokens[1]] !== undefined) {
    return NUMBER_WORDS[tokens[0]] + NUMBER_WORDS[tokens[1]];
  }
  return null;
}

function normalizeExtractedFields(raw = {}) {
  const cleaned = {};
  const setBoundedInt = (key, val, min, max) => {
    if (val === null || val === undefined || val === "") return;
    const n = Math.round(Number(val));
    if (!Number.isNaN(n) && n >= min && n <= max) cleaned[key] = n;
  };
  const setBoundedNum = (key, val, min, max, roundFn = (x) => x) => {
    if (val === null || val === undefined || val === "") return;
    const n = Number(val);
    if (!Number.isNaN(n) && n >= min && n <= max) cleaned[key] = roundFn(n);
  };

  setBoundedNum("sleepHours", raw.sleepHours, 0, 24, (v) => Math.round(v * 2) / 2);
  if (typeof raw.activityType === "string" && raw.activityType.trim()) {
    cleaned.activityType = raw.activityType.trim().slice(0, 60);
  }
  setBoundedInt("workoutDuration", raw.workoutDuration, 0, 600);
  setBoundedInt("perceivedIntensity", raw.perceivedIntensity, 1, 10);
  setBoundedInt("fatigue", raw.fatigue, 1, 10);
  setBoundedInt("soreness", raw.soreness, 1, 10);
  setBoundedInt("skippedMealsCount", raw.skippedMealsCount, 0, 6);
  setBoundedNum("hydrationLiters", raw.hydrationLiters, 0, 15, (v) => Math.round(v * 100) / 100);

  if (Array.isArray(raw.skippedMeals) && raw.skippedMeals.length > 0) {
    const out = [];
    for (const m of raw.skippedMeals) {
      const low = String(m || "").toLowerCase();
      if (low.includes("break") || low.includes("morn")) out.push("Breakfast");
      else if (low.includes("lunch") || low.includes("afternoon")) out.push("Lunch");
      else if (low.includes("din") || low.includes("night")) out.push("Dinner");
      else if (low.includes("snack")) out.push("Snacks");
      else if (VALID_MEALS.includes(m)) out.push(m);
    }
    const unique = [...new Set(out)];
    if (unique.length > 0) cleaned.skippedMeals = unique;
  }

  if (typeof raw.postWorkoutFueling === "boolean") cleaned.postWorkoutFueling = raw.postWorkoutFueling;
  if (typeof raw.hasIllnessOrInjury === "boolean") cleaned.hasIllnessOrInjury = raw.hasIllnessOrInjury;
  if (typeof raw.illnessDetails === "string" && raw.illnessDetails.trim()) {
    cleaned.illnessDetails = raw.illnessDetails.trim().slice(0, 140);
  }
  if (typeof raw.injuryDetails === "string" && raw.injuryDetails.trim()) {
    cleaned.injuryDetails = raw.injuryDetails.trim().slice(0, 140);
  }
  return cleaned;
}

function buildSpokenSummary(extracted, recognizedFields, language = "en") {
  if (recognizedFields.length === 0) {
    return language === "ta"
      ? "செக்-இன் தகவல்கள் கிடைக்கவில்லை. தூக்கம், பயிற்சி, உணவு அல்லது சோர்வை மீண்டும் கூறுங்கள்."
      : "No check-in values detected. Please mention sleep, workout, meals, hydration, or fatigue.";
  }

  const parts = [];
  if (language === "ta") {
    if (extracted.sleepHours !== undefined) parts.push(`தூக்கம் ${extracted.sleepHours} மணி நேரம்`);
    if (extracted.activityType) parts.push(`பயிற்சி ${extracted.activityType}`);
    if (extracted.workoutDuration !== undefined) parts.push(`நேரம் ${extracted.workoutDuration} நிமிடங்கள்`);
    if (extracted.perceivedIntensity !== undefined) parts.push(`தீவிரம் ${extracted.perceivedIntensity}`);
    if (extracted.fatigue !== undefined) parts.push(`சோர்வு ${extracted.fatigue}`);
    if (extracted.soreness !== undefined) parts.push(`தசை வலி ${extracted.soreness}`);
    if (extracted.hydrationLiters !== undefined) parts.push(`தண்ணீர் ${extracted.hydrationLiters} லிட்டர்`);
    if (extracted.skippedMeals?.length) parts.push(`தவிர்த்த உணவு ${extracted.skippedMeals.join(", ")}`);
    if (extracted.postWorkoutFueling !== undefined) {
      parts.push(extracted.postWorkoutFueling ? "பயிற்சிக்குப் பின் உணவு எடுத்தீர்கள்" : "பயிற்சிக்குப் பின் உணவு தவிர்க்கப்பட்டது");
    }
    if (extracted.hasIllnessOrInjury) parts.push("உடல்நலக் குறைவு அல்லது காயம் பதிவு செய்யப்பட்டது");
    return `பதிவானது: ${parts.join(", ")}. சரிபார்த்து சேமிக்கவும்.`;
  }

  if (extracted.sleepHours !== undefined) parts.push(`sleep ${extracted.sleepHours} hours`);
  if (extracted.activityType) parts.push(`activity ${extracted.activityType}`);
  if (extracted.workoutDuration !== undefined) parts.push(`duration ${extracted.workoutDuration} minutes`);
  if (extracted.perceivedIntensity !== undefined) parts.push(`intensity ${extracted.perceivedIntensity} out of 10`);
  if (extracted.fatigue !== undefined) parts.push(`fatigue ${extracted.fatigue} out of 10`);
  if (extracted.soreness !== undefined) parts.push(`soreness ${extracted.soreness} out of 10`);
  if (extracted.hydrationLiters !== undefined) parts.push(`hydration ${extracted.hydrationLiters} liters`);
  if (extracted.skippedMeals?.length) parts.push(`skipped ${extracted.skippedMeals.join(" and ")}`);
  if (extracted.skippedMealsCount !== undefined && !extracted.skippedMeals?.length) {
    parts.push(`${extracted.skippedMealsCount} meals skipped`);
  }
  if (extracted.postWorkoutFueling !== undefined) {
    parts.push(extracted.postWorkoutFueling ? "post-workout fueling completed" : "post-workout fueling skipped");
  }
  if (extracted.hasIllnessOrInjury) parts.push("illness or injury noted");

  return `Extracted ${parts.join(", ")}. Review and save.`;
}

function parseVoiceTranscript(rawTranscript = "", language = "en") {
  const text = String(rawTranscript).toLowerCase().trim();
  if (!text) {
    return {
      success: false, transcript: "", extracted: {}, recognizedFields: [],
      ambiguous: [], confidence: 0, requiresReview: true, parserMode: "regex",
      spokenSummary: buildSpokenSummary({}, [], language),
    };
  }

  const extracted = {};
  const ambiguous = [];

  const sleepRegex =
    /(?:slept|sleep|sleeping|thookam|thoonginen|thunginen|except\s+for|slip)(?:\s+(?:only|for|around|about|was|is|just))*\s+(\d+(?:\.\d+)?|half|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:hours|hrs|hr|h|mani(?:\s*neram)?)?|(\d+(?:\.\d+)?|half|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:hours|hrs|hr|h|mani(?:\s*neram)?)\s*(?:of\s+)?(?:sleep|thookam)|(\d+(?:\.\d+)?)\s*(?:மணி\s*நேரம்|மணி)\s*(?:மட்டுமே\s*)?(?:தூங்க|தூக்கம்)/i;
  const sleepMatch = text.match(sleepRegex);
  if (sleepMatch) {
    const hours = parseSpokenNumber(sleepMatch[1] || sleepMatch[2] || sleepMatch[3]);
    if (hours !== null && hours >= 0 && hours <= 24) extracted.sleepHours = hours;
  } else if (/^\s*for\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:hours|hrs|hr)/i.test(text)) {
    const leadMatch = text.match(/^\s*for\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:hours|hrs|hr)/i);
    const hours = parseSpokenNumber(leadMatch?.[1]);
    if (hours !== null && hours >= 1 && hours <= 16) extracted.sleepHours = hours;
  }

  const skipped = [];
  const skipCue = /(skipped|missed|skip|no\s+|didn'?t\s+eat|did\s+not\s+eat|saapidala|sapudala|சாப்பிடவில்லை|சாப்பிடல|தவிர்த்த)/.test(text);
  if (skipCue && /(breakfast|morning meal|tiffin|kalai|காலை\s*உணவு)/.test(text)) skipped.push("Breakfast");
  if (skipCue && /(lunch|afternoon meal|mathiyam|மதிய\s*உணவு)/.test(text)) skipped.push("Lunch");
  if (skipCue && /(dinner|night meal|iravu|இரவு\s*உணவு)/.test(text)) skipped.push("Dinner");
  if (skipCue && text.includes("snack")) skipped.push("Snacks");
  if (skipped.length > 0) extracted.skippedMeals = skipped;

  const sports = [
    ["football", "Football"], ["soccer", "Soccer"], ["basketball", "Basketball"],
    ["running", "Running"], ["jogging", "Jogging"], ["gym", "Gym"],
    ["weightlifting", "Weightlifting"], ["cycling", "Cycling"], ["swimming", "Swimming"],
    ["tennis", "Tennis"], ["badminton", "Badminton"], ["cricket", "Cricket"],
    ["athletics", "Athletics"], ["hiit", "HIIT"], ["yoga", "Yoga"],
    ["கால்பந்து", "Football"], ["கிரிக்கெட்", "Cricket"], ["ஓட்டம்", "Running"], ["ஜிம்", "Gym"],
    ["practice", "Athletic Training"], ["training", "Athletic Training"],
    ["workout", "Athletic Training"], ["பயிற்சி", "Athletic Training"],
  ];
  for (const [token, label] of sports) {
    if (text.includes(token)) {
      extracted.activityType = label;
      break;
    }
  }

  const numAlt = "(\\d+(?:\\.\\d+)?|half(?:\\s+an)?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)";
  const unitAlt = "(minutes|mins|min|hours|hrs|hr|நிமிடம்|நிமிடங்கள்|மணி\\s*நேரம்)";
  const durGlobal = new RegExp(`${numAlt}\\s*${unitAlt}`, "gi");
  const strippedSleep = text.replace(sleepRegex, " ");
  const candidates = [];
  for (const m of strippedSleep.matchAll(durGlobal)) {
    const val = parseSpokenNumber(m[1]);
    if (val === null) continue;
    const unit = m[2].toLowerCase();
    const isMin = unit.startsWith("min") || unit.includes("நிமிட");
    const mins = isMin ? Math.round(val) : Math.round(val * 60);
    if (mins > 0 && mins <= 600) candidates.push({ mins, isMin });
  }
  if (candidates.length > 0) {
    extracted.workoutDuration = (candidates.find((c) => c.isMin) || candidates[0]).mins;
  }

  const fatigueMatch = text.match(
    /(?:fatigue|fatigues|fatting|fatig|tiredness|சோர்வு)(?:\s+(?:is|was|level|at|than))*\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\b/i
  );
  if (fatigueMatch) {
    const fVal = parseSpokenNumber(fatigueMatch[1]);
    if (fVal !== null && fVal >= 1 && fVal <= 10) extracted.fatigue = Math.round(fVal);
  }

  const sorenessMatch = text.match(
    /(?:soreness|muscle pain|body pain|தசை வலி|உடல் வலி)(?:\s+(?:is|was|level|at))*\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\b/i
  );
  if (sorenessMatch) {
    const sVal = parseSpokenNumber(sorenessMatch[1]);
    if (sVal !== null && sVal >= 1 && sVal <= 10) extracted.soreness = Math.round(sVal);
  }

  const hydMatch = text.match(/(\d+(?:\.\d+)?)\s*(liters|litres|l\b|bottles|glasses|லிட்டர்)/i);
  if (hydMatch) {
    let lit = Number.parseFloat(hydMatch[1]);
    const unit = hydMatch[2].toLowerCase();
    if (unit.includes("glass")) lit = Math.round(lit * 0.25 * 100) / 100;
    else if (unit.includes("bottle")) lit = Math.round(lit * 0.5 * 100) / 100;
    if (!Number.isNaN(lit) && lit >= 0 && lit <= 15) extracted.hydrationLiters = lit;
  }

  const normalized = normalizeExtractedFields(extracted);
  const recognizedFields = Object.keys(normalized);
  return {
    success: recognizedFields.length > 0,
    transcript: rawTranscript,
    extracted: normalized,
    recognizedFields,
    ambiguous,
    requiresReview: true,
    confidence: recognizedFields.length >= 3 ? 0.9 : recognizedFields.length > 0 ? 0.72 : 0.1,
    parserMode: "regex",
    spokenSummary: buildSpokenSummary(normalized, recognizedFields, language),
  };
}

function getApiKey() {
  return String(config.GEMINI_API_KEY || process.env.GEMINI_API_KEY || "").trim();
}

function getCandidateModels() {
  return [
    ...new Set(
      [
        String(process.env.GEMINI_PARSE_MODEL || "").trim(),
        String(config.GEMINI_MODEL || process.env.GEMINI_MODEL || "").trim(),
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
      ].filter(Boolean)
    ),
  ];
}

async function callGeminiJSON(parts, timeoutMs = 10000) {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  let lastErr = null;
  for (const model of getCandidateModels()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Connection: "close" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0,
            },
          }),
        }
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        lastErr = new Error(data?.error?.message || `HTTP ${resp.status} (${model})`);
        console.warn(`[VoiceParser] ${model} failed:`, lastErr.message);
        continue;
      }
      const rawText = (data?.candidates?.[0]?.content?.parts || [])
        .filter((p) => typeof p?.text === "string")
        .map((p) => p.text)
        .join("")
        .replace(/```json|```/g, "")
        .trim();
      return { parsed: JSON.parse(rawText || "{}"), model };
    } catch (err) {
      lastErr = err;
      const cause = err?.cause?.code || err?.cause?.message || "";
      console.warn(`[VoiceParser] ${model} error:`, err?.message || err, cause ? `(cause: ${cause})` : "");
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error("All Gemini models failed");
}

function getExtractionSchemaPrompt(language, isAudio = false) {
  const langName = LANGUAGE_LABELS[language] || "English";
  return `
${isAudio ? "Listen carefully to the athlete's voice recording (Tamil, Tanglish, Indian English, or another Indian language). Ignore background music. Transcribe cleanly in the spoken language and extract" : "Extract"} daily athlete check-in parameters.
Return ONLY valid JSON using these exact keys (null for any value NOT clearly mentioned; never guess):
{
  ${isAudio ? '"transcript": "clean accurate transcription of what the speaker said",' : ""}
  "sleepHours": number 0-24 | null,
  "activityType": string (e.g. "Football", "Cricket", "Running", "Gym", "Athletic Training") | null,
  "workoutDuration": integer minutes 0-600 | null,
  "perceivedIntensity": integer 1-10 | null,
  "fatigue": integer 1-10 | null,
  "soreness": integer 1-10 | null,
  "skippedMeals": array subset of ["Breakfast", "Lunch", "Dinner", "Snacks"] | null,
  "skippedMealsCount": integer 0-6 | null,
  "postWorkoutFueling": boolean | null,
  "hydrationLiters": number 0-15 | null,
  "hasIllnessOrInjury": boolean | null,
  "illnessDetails": string | null,
  "injuryDetails": string | null
}
Rules:
- Convert Tamil/Indian number words accurately: ஒன்று/ஒண்ணு=1, இரண்டு/ரெண்டு=2, மூன்று/மூணு=3, நான்கு/நாலு=4, ஐந்து/அஞ்சு=5, ஆறு=6, ஏழு=7, எட்டு=8, ஒன்பது/ஒம்பது=9, பத்து=10.
- "காலை உணவு தவிர்த்தேன்"=skipped Breakfast, "மதிய உணவு தவிர்த்தேன்/சாப்பிடவில்லை"=skipped Lunch, "இரவு உணவு தவிர்த்தேன்"=skipped Dinner, "உடல் சோர்வு"=fatigue, "தசை வலி"=soreness, "ஹைட்ரேஷன்/தண்ணீர்"=hydrationLiters.
- Interpret likely STT typos sensibly (e.g., "fatting is 9" -> fatigue 9).
- UI Language hint: ${langName}.
`.trim();
}

async function parseVoiceTranscriptAsync(rawTranscript = "", language = "en") {
  const transcript = String(rawTranscript || "").trim();
  if (!transcript) return parseVoiceTranscript("", language);

  try {
    const prompt = `${getExtractionSchemaPrompt(language, false)}\n\nTranscript: "${transcript.replace(/"/g, '\\"')}"`;
    const { parsed, model } = await callGeminiJSON([{ text: prompt }], 8000);
    const normalized = normalizeExtractedFields(parsed);
    const recognizedFields = Object.keys(normalized);
    if (recognizedFields.length === 0) return parseVoiceTranscript(transcript, language);

    return {
      success: true,
      transcript: rawTranscript,
      extracted: normalized,
      recognizedFields,
      ambiguous: [],
      requiresReview: true,
      confidence: recognizedFields.length >= 2 ? 0.95 : 0.82,
      parserMode: `gemini:${model}`,
      spokenSummary: buildSpokenSummary(normalized, recognizedFields, language),
    };
  } catch (err) {
    console.warn("[VoiceParser] Gemini text parse failed, using regex fallback:", err?.message || err);
    return parseVoiceTranscript(transcript, language);
  }
}

async function parseVoiceAudioAsync(audioBase64, mimeType = "audio/webm", language = "en") {
  const cleanMime = String(mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
  const prompt = getExtractionSchemaPrompt(language, true);
  const { parsed, model } = await callGeminiJSON(
    [
      { text: prompt },
      { inlineData: { mimeType: cleanMime, data: audioBase64 } },
    ],
    14000
  );

  const transcript = typeof parsed.transcript === "string" ? parsed.transcript.trim() : "";
  const normalized = normalizeExtractedFields(parsed);
  const recognizedFields = Object.keys(normalized);

  if (recognizedFields.length === 0 && transcript) {
    const regexResult = parseVoiceTranscript(transcript, language);
    return { ...regexResult, transcript, parserMode: `gemini-stt+regex:${model}` };
  }

  return {
    success: recognizedFields.length > 0,
    transcript,
    extracted: normalized,
    recognizedFields,
    ambiguous: [],
    requiresReview: true,
    confidence: recognizedFields.length >= 2 ? 0.97 : 0.85,
    parserMode: `gemini-audio:${model}`,
    spokenSummary: buildSpokenSummary(normalized, recognizedFields, language),
  };
}

module.exports = {
  parseVoiceTranscript,
  parseVoiceTranscriptAsync,
  parseVoiceAudioAsync,
}; 