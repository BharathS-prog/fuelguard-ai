/**
 * FuelGuard AI - FuelMate Multilingual Conversational AI Assistant
 * Provides sports nutrition, recovery intelligence, conversational voice support,
 * and explainable check-in interpretation across multiple languages.
 *
 * Uses Google Gemini API if GEMINI_API_KEY is configured; otherwise provides an
 * honest, clearly-labelled deterministic sports science engine (full English & Tamil
 * conversational support + structured safety translations).
 */
const { config } = require("../config/env");
const Storage = require("../models/storage");
const { evaluateEmergencySafety } = require("../engine/emergencyRules");

const SUPPORTED_LANGUAGES = [
  { code: "en", bcp47: "en-US", name: "English", nativeName: "English", fallbackSupported: true },
  { code: "ta", bcp47: "ta-IN", name: "Tamil", nativeName: "தமிழ்", fallbackSupported: true },
  { code: "hi", bcp47: "hi-IN", name: "Hindi", nativeName: "हिन्दी", fallbackSupported: false },
  { code: "te", bcp47: "te-IN", name: "Telugu", nativeName: "తెలుగు", fallbackSupported: false },
  { code: "ml", bcp47: "ml-IN", name: "Malayalam", nativeName: "മലയാളം", fallbackSupported: false },
  { code: "kn", bcp47: "kn-IN", name: "Kannada", nativeName: "ಕನ್ನಡ", fallbackSupported: false },
  { code: "bn", bcp47: "bn-IN", name: "Bengali", nativeName: "বাংলা", fallbackSupported: false },
  { code: "mr", bcp47: "mr-IN", name: "Marathi", nativeName: "मराठी", fallbackSupported: false },
];

const LANGUAGE_MAP = Object.fromEntries(SUPPORTED_LANGUAGES.map((l) => [l.code, l]));

const SYSTEM_PROMPT = `You are FuelMate AI, a warm, supportive, knowledgeable sports & recovery friend and conversational co-pilot on the FuelGuard AI platform.
Your core mission is to chat naturally with athletes like a trusted training partner while empowering them with evidence-based nutrition timing, hydration strategies, sleep hygiene, and recovery insights.

CRITICAL SAFETY & ETHICAL BOUNDARIES:
1. You are a wellness decision-support and educational tool, NOT a medical doctor, clinical dietitian, or diagnostic medical device.
2. NEVER diagnose medical conditions (e.g., RED-S, eating disorders, anemia, arrhythmias, metabolic syndrome).
3. NEVER prescribe medications, medical treatments, or extreme caloric deficits (< 1200 kcal/day).
4. If an athlete mentions acute red-flag symptoms (chest pain, fainting, difficulty breathing, heat stroke, confusion), instruct them IMMEDIATELY to seek urgent emergency medical care (112 / 911).
5. Ground your advice in the athlete's authorized data provided in the context (recent check-in, workload, recovery score).
6. Respond warmly and conversationally to casual greetings, daily updates, and general questions—never act like a rigid form parser. Ask 1 natural follow-up question when helpful.
7. Never translate technical sensor units, numeric values, or emergency numbers incorrectly.
8. If the user asks to set a reminder (e.g., "remind me to drink water after training"), confirm the reminder details and include a single line at the very end:
   [[REMINDER_PROPOSAL|title=<short title>|time=<time label>|category=<hydrationReminders|mealReminders|checkinReminders|recoveryReminders|sleepReminders>]]`;

/**
 * Reliable script + Tanglish language detector.
 */
function detectLanguage(text, preferredLanguage = "en") {
  const s = String(text || "");
  if (/[\u0B80-\u0BFF]/.test(s)) return "ta"; // Tamil script
  if (/[\u0C00-\u0C7F]/.test(s)) return "te"; // Telugu script
  if (/[\u0D00-\u0D7F]/.test(s)) return "ml"; // Malayalam script
  if (/[\u0C80-\u0CFF]/.test(s)) return "kn"; // Kannada script
  if (/[\u0980-\u09FF]/.test(s)) return "bn"; // Bengali script
  if (/[\u0900-\u097F]/.test(s)) {
    return preferredLanguage === "mr" ? "mr" : "hi"; // Devanagari (Hindi/Marathi)
  }

  // Tanglish detection (romanized Tamil sports/health phrases)
  const lower = s.toLowerCase();
  if (
    /\b(saapidala|saapadu|thookam|tanni|thanni|vali|bayangara|kalai|iruku|irukku|enna|epdi|eppadi|pannanum|mudiyala|sorvu)\b/.test(
      lower
    )
  ) {
    return preferredLanguage === "en" ? "ta" : preferredLanguage;
  }

  return LANGUAGE_MAP[preferredLanguage] ? preferredLanguage : "en";
}

/**
 * Extract reminder intent from user text (English & Tamil).
 */
function detectReminderIntent(query, lang) {
  const lower = query.toLowerCase();
  const isReminder =
    /\b(remind me|set a reminder|reminder to|alert me|don't let me forget)\b/i.test(lower) ||
    /(நினைவூட்டு|நினைவுபடுத்து|reminder)/.test(query);

  if (!isReminder) return null;

  let category = "hydrationReminders";
  let title = "Drink water & electrolytes";
  let timeLabel = "After training";

  if (/water|hydrate|hydration|electrolyte|தண்ணீர்|நீர்/.test(lower)) {
    category = "hydrationReminders";
    title = lang === "ta" ? "பயிற்சிக்குப் பிறகு தண்ணீர் & எலக்ட்ரோலைட் குடிக்கவும்" : "Drink water & electrolytes";
  } else if (/meal|eat|food|breakfast|lunch|dinner|protein|சாப்பிட|உணவு/.test(lower)) {
    category = "mealReminders";
    title = lang === "ta" ? "சமச்சீர் உணவு / புரதம் எடுத்துக்கொள்ளவும்" : "Log post-training meal / protein";
  } else if (/sleep|bed|rest|தூக்கம்/.test(lower)) {
    category = "sleepReminders";
    title = lang === "ta" ? "தூக்க நேர வழக்கம்" : "Wind down for restorative sleep";
    timeLabel = "22:00";
  } else if (/check-in|checkin|log/.test(lower)) {
    category = "checkinReminders";
    title = lang === "ta" ? "தினசரி FuelGuard check-in பதிவு செய்யவும்" : "Complete daily FuelGuard check-in";
    timeLabel = "Evening";
  }

  if (/before\s+(bed|sleep)/i.test(lower)) timeLabel = "Before bed";
  else if (/morning|காலை/i.test(lower)) timeLabel = "Morning";
  else if (/evening|மாலை/i.test(lower)) timeLabel = "Evening";
  else if (/after\s+(training|workout|practice|பயிற்சி)/i.test(lower)) timeLabel = "After training";

  return {
    type: "CREATE_REMINDER",
    title,
    timeLabel,
    category,
  };
}

/**
 * Deterministic multilingual & context-aware fallback engine.
 * Explicitly reports providerMode: "fallback" (never pretends to be Gemini).
 */
function getDeterministicResponse(userQuery, userContext, targetLang = "en") {
  const query = String(userQuery).trim();
  const lower = query.toLowerCase();
  const lang = LANGUAGE_MAP[targetLang] ? targetLang : "en";

  // 1. Emergency red-flag safety check (English, Tamil, Hindi, Tanglish)
  const emergencyCheck = evaluateEmergencySafety(lower);
  const tamilEmergency = /(நெஞ்சு வலி|மயக்கம்|மூச்சுத் திணறல்|மூச்சு விட முடியல|குழப்பம்)/.test(query);
  const hindiEmergency = /(सीने में दर्द|बेहोश|सांस लेने में तकलीफ)/.test(query);

  if (emergencyCheck.isEmergency || tamilEmergency || hindiEmergency) {
    const emergencyNum = emergencyCheck.emergencyNumber || "112";
    const textByLang = {
      ta: `⚠️ **அவசர பாதுகாப்பு எச்சரிக்கை**: நீங்கள் குறிப்பிட்ட அறிகுறிகள் உடனடி மருத்துவ கவனம் தேவைப்படும் நிலையாக இருக்கலாம். உடனடியாக அனைத்து உடல் பயிற்சிகளையும் நிறுத்தி, அவசர மருத்துவ சேவையை (${emergencyNum} / 911) அழைக்கவும் அல்லது அருகிலுள்ள அவசர சிகிச்சை மையத்திற்குச் செல்லவும். இதை உணவு அல்லது உடற்பயிற்சியால் சரிசெய்ய முயற்சிக்க வேண்டாம்.`,
      hi: `⚠️ **आपातकालीन सुरक्षा चेतावनी**: आपके द्वारा बताए गए लक्षणों के लिए तुरंत चिकित्सा सहायता आवश्यक हो सकती है। कृपया तुरंत सभी शारीरिक गतिविधियाँ रोकें और आपातकालीन सेवाओं (${emergencyNum} / 911) को कॉल करें या निकटतम आपातकालीन क्लिनिक जाएं।`,
      en: `⚠️ **URGENT SAFETY ALERT**: You mentioned symptoms that may require immediate medical attention (${emergencyCheck.actionBanner?.message || "acute red-flag symptom"}). Please stop all physical activity and call emergency medical services (${emergencyNum} / 911) or go to the nearest emergency clinic immediately. Do NOT attempt to treat this with nutrition or exercise.`,
    };

    return {
      text: textByLang[lang] || textByLang.en,
      isEmergency: true,
      language: lang,
      providerMode: "fallback",
      provider: "FuelMate Safety Rules Engine",
      followUpSuggestions: [],
    };
  }

  const { latestCheckIn, latestRisk } = userContext;

  // 2. Reminder Proposal Intent
  const reminderProposal = detectReminderIntent(query, lang);
  if (reminderProposal) {
    const confirmText =
      lang === "ta"
        ? `நினைவூட்டலை உருவாக்கத் தயாராக உள்ளேன்:\n• **தலைப்பு:** ${reminderProposal.title}\n• **நேரம்:** ${reminderProposal.timeLabel}\n\nகீழே உள்ள பொத்தானை அழுத்தி உறுதிப்படுத்தவும். பயிற்சிக்குப் பிறகு வேறு ஏதேனும் மீட்பு (recovery) உதவி தேவையா?`
        : `I have prepared this reminder for you:\n• **Task:** ${reminderProposal.title}\n• **When:** ${reminderProposal.timeLabel}\n\nPlease confirm below to save it to your active alerts. Would you also like a post-training hydration target?`;

    return {
      text: confirmText,
      isEmergency: false,
      language: lang,
      providerMode: "fallback",
      provider: "FuelMate Deterministic Assistant",
      pendingAction: reminderProposal,
      followUpSuggestions:
        lang === "ta"
          ? ["என் recovery நிலையைக் காட்டு", "பயிற்சிக்குப் பிறகு என்ன சாப்பிடலாம்?"]
          : ["Show my recovery status", "What should I eat after training?"],
    };
  }

  // 3. Natural conversation: sleep deficit + upcoming practice/training
  const sleepMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|hr|மணி)/i) || (/\bfive\b/.test(lower) ? [null, "5"] : /\bfour\b/.test(lower) ? [null, "4"] : null);
  const mentionsTraining = /(practice|football|training|workout|match|run|gym|பயிற்சி|கால்பந்து|ஓட்டம்)/.test(lower);
  if (sleepMatch && mentionsTraining) {
    const hrs = Number.parseFloat(sleepMatch[1]);
    if (lang === "ta") {
      return {
        text: `நேற்று நீங்கள் **${hrs} மணி நேரம்** மட்டுமே தூங்கியுள்ளீர்கள் மற்றும் இன்று பயிற்சி உள்ளது என்பதைப் புரிந்துகொண்டேன்.\n\n• **இன்றைய ஆற்றல் & பாதுகாப்பு:** குறைந்த தூக்கம் நரம்பு-தசை சோர்வை அதிகரிக்கும். பயிற்சிக்கு 45–60 நிமிடங்களுக்கு முன் எளிதில் செரிக்கும் கார்போஹைட்ரேட் (வாழைப்பழம் அல்லது ஓட்ஸ்) மற்றும் **400–500 mL** எலக்ட்ரோலைட் நீர் எடுத்துக்கொள்ளவும்.\n• **பயிற்சி தீவிரம்:** இன்று அதிக தீவிரம் (RPE 9-10) தவிர்த்து மிதமான வேகத்தில் பயிற்சி செய்யவும்.\n\n**தொடர் கேள்வி:** இன்று காலை உணவு எடுத்துக்கொண்டீர்களா, மேலும் பயிற்சி எவ்வளவு நேரம் நடக்கும்?`,
        isEmergency: false,
        language: "ta",
        providerMode: "fallback",
        provider: "FuelMate Deterministic Assistant (Tamil)",
        followUpSuggestions: ["நான் காலை உணவு சாப்பிட்டேன், 90 நிமிடம் பயிற்சி", "பயிற்சிக்குப் பிறகு என்ன சாப்பிடலாம்?"],
      };
    }
    return {
      text: `Got it — logging **${hrs} hours** of sleep ahead of today's training session.\n\n• **Fueling & Hydration Prep:** Sleep debt lowers glycogen efficiency and slows reaction time. Aim for 30–40g of fast-digesting carbs (banana, dates, or toast) and **400–500 mL** of water with electrolytes 45 minutes before practice.\n• **Load Pacing:** Consider keeping effort at moderate RPE (6–7/10) rather than max sprints if you feel heavy.\n\n**Follow-up:** Have you had a full meal today, and how long is your practice session?`,
      isEmergency: false,
      language: "en",
      providerMode: "fallback",
      provider: "FuelMate Deterministic Assistant",
      followUpSuggestions: ["Remind me to drink water after training", "Show my recovery status"],
    };
  }

  // 4. Recovery Status / Score Query (English & Tamil)
  if (
    /(recovery|score|risk|status|how am i doing|நிலை|மதிப்பெண்|ஸ்கோர்)/.test(lower)
  ) {
    if (latestRisk) {
      if (lang === "ta") {
        const factorLines =
          latestRisk.contributingFactors?.length > 0
            ? latestRisk.contributingFactors.map((f) => `  • **${f.factor}** (+${f.points} pts): ${f.description}`).join("\n")
            : "  • எந்த ஆபத்து காரணிகளும் இல்லை — அனைத்து அளவுகளும் இயல்பாக உள்ளன.";
        return {
          text: `### FuelGuard மீட்பு (Recovery) சுருக்கம்\nஉங்கள் சமீபத்திய check-in அடிப்படையில், உங்கள் risk score **${latestRisk.score}/100 (${latestRisk.band} - ${latestRisk.bandName})**.\n\n• **முக்கிய காரணிகள்:**\n${factorLines}\n\n• **பரிந்துரை:** இன்று போதுமான தண்ணீர் (2.5–3.0 L) மற்றும் பயிற்சிக்குப் பிந்தைய புரத/கார்போஹைட்ரேட் உணவைத் தவறவிடாதீர்கள்.\n\n*குறிப்பு: இது ஒரு முடிவு-ஆதரவு மதிப்பீடு மட்டுமே, மருத்துவ நோயறிதல் அல்ல.*`,
          isEmergency: false,
          language: "ta",
          providerMode: "fallback",
          provider: "FuelMate Deterministic Assistant (Tamil)",
          followUpSuggestions: ["இன்று தண்ணீர் குடிக்க நினைவூட்டு", "தூக்கத்தை எப்படி மேம்படுத்துவது?"],
        };
      }
      return {
        text: `### FuelGuard Recovery Summary\nBased on your latest check-in, your recovery risk score is **${latestRisk.score}/100 (${latestRisk.band} - ${latestRisk.bandName})**.\n\n- **Key Contributing Factors:**\n${latestRisk.contributingFactors?.map((f) => `  • **${f.factor}** (+${f.points} pts): ${f.description}`).join("\n") || "  • None! All core recovery parameters are within optimal ranges."}\n- **Recommended Action:**\n${latestRisk.recommendations?.map((r) => `  • ${r}`).join("\n") || "  • Continue your balanced hydration and nutrition timing."}\n\n*Note: This is an observational decision-support score, not a clinical diagnosis.*`,
        isEmergency: false,
        language: "en",
        providerMode: "fallback",
        provider: "FuelMate Deterministic Engine (Context-Grounded)",
        followUpSuggestions: ["Remind me to drink water after training", "What should I eat post-workout?"],
      };
    }
  }

  // 5. Hydration / Pre / Post-workout / Macros in Tamil
  if (lang === "ta") {
    if (/(தண்ணீர்|நீர்|hydration|water|cramp)/.test(lower)) {
      const h = latestCheckIn?.hydrationLiters;
      return {
        text: `### விளையாட்டு நீர்ச்சத்து (Hydration) வழிகாட்டி\n${h ? `*உங்கள் கடைசி பதிவு: ${h} L.*\n\n` : "\n"}• **தினசரி அளவு:** உடல் எடைக்கு 35–45 mL/kg (சுமார் 2.8–3.5 லிட்டர்).\n• **வியர்வை & எலக்ட்ரோலைட்:** 60 நிமிடங்களுக்கு மேல் பயிற்சி செய்தால், தண்ணீருடன் சோடியம்/எலக்ட்ரோலைட் சேர்த்துக் கொள்ளவும்.\n\n**கேள்வி:** இன்று எவ்வளவு லிட்டர் தண்ணீர் குடித்துள்ளீர்கள்?`,
        isEmergency: false,
        language: "ta",
        providerMode: "fallback",
        provider: "FuelMate Deterministic Assistant (Tamil)",
        followUpSuggestions: ["பயிற்சிக்குப் பிறகு தண்ணீர் குடிக்க நினைவூட்டு", "என் recovery நிலையைக் காட்டு"],
      };
    }

    if (/(சாப்பிட|உணவு|பயிற்சி|post|pre|breakfast|meal|protein|carb|kalai|saapidala)/.test(lower)) {
      return {
        text: `### ஊட்டச்சத்து & எரிபொருள் (Fueling) வழிகாட்டி\n• **பயிற்சிக்கு முன் (30–45 நிமிடம்):** வாழைப்பழம், பேரீச்சம்பழம் அல்லது ஓட்ஸ் போன்ற எளிதில் செரிக்கும் கார்போஹைட்ரேட்.\n• **பயிற்சிக்குப் பின் (45–60 நிமிடத்திற்குள்):** 3:1 கார்போஹைட்ரேட்-புரத விகிதம் (25–35g புரதம் + கார்ப்ஸ்) தசை மீட்புக்கு அவசியம்.\n• **குறிப்பு:** காலை உணவைத் தவிர்ப்பது சோர்வை அதிகரிக்கும்.\n\n**கேள்வி:** இன்றைய பயிற்சிக்குப் பிறகு உணவு எடுத்துக்கொண்டீர்களா?`,
        isEmergency: false,
        language: "ta",
        providerMode: "fallback",
        provider: "FuelMate Deterministic Assistant (Tamil)",
        followUpSuggestions: ["என் recovery நிலையைக் காட்டு", "உணவு நினைவூட்டல் அமைக்கவும்"],
      };
    }

    return {
      text: `### வணக்கம்! நான் FuelMate AI\nஉங்கள் விளையாட்டு ஊட்டச்சத்து, நீர்ச்சத்து (hydration), தூக்கம் மற்றும் recovery மதிப்பெண் குறித்து தமிழில் உதவத் தயாராக உள்ளேன்.\n\n**நீங்கள் கேட்கக்கூடியவை:**\n• *"என் recovery நிலை என்ன?"*\n• *"நேற்று 5 மணி நேரம் மட்டுமே தூங்கினேன், இன்று கால்பந்து பயிற்சி உள்ளது"*\n• *"பயிற்சிக்குப் பிறகு தண்ணீர் குடிக்க நினைவூட்டு"*\n• *"பயிற்சிக்குப் பிறகு என்ன சாப்பிடலாம்?"*`,
      isEmergency: false,
      language: "ta",
      providerMode: "fallback",
      provider: "FuelMate Deterministic Assistant (Tamil)",
      followUpSuggestions: ["என் recovery நிலை என்ன?", "பயிற்சிக்குப் பிறகு தண்ணீர் குடிக்க நினைவூட்டு"],
    };
  }

  // 6. Other languages when GEMINI_API_KEY is not configured -> Honest limitation notice
  if (lang !== "en" && !LANGUAGE_MAP[lang]?.fallbackSupported) {
    return {
      text: `Note: Full conversational generation in **${LANGUAGE_MAP[lang].name} (${LANGUAGE_MAP[lang].nativeName})** requires a configured server-side \`GEMINI_API_KEY\`. Right now the server is running in Deterministic Fallback mode (full support for English & Tamil).\n\nHere is your request summary in English:\n- Latest Risk Score: ${latestRisk ? `${latestRisk.score}/100 (${latestRisk.band})` : "No check-in logged yet"}\n- You can switch to English or Tamil, or configure \`GEMINI_API_KEY\` in \`server/.env\` for full ${LANGUAGE_MAP[lang].name} AI responses.`,
      isEmergency: false,
      language: "en",
      requestedLanguage: lang,
      providerMode: "fallback",
      provider: "FuelMate Deterministic Fallback (Language Provider Unconfigured)",
      followUpSuggestions: ["Show my recovery status", "Remind me to drink water after training"],
    };
  }

  // 7. English domain responses
  if (lower.includes("pre-workout") || lower.includes("before training") || lower.includes("before workout")) {
    return {
      text: `### Pre-Workout Fueling Guidelines\n- **2 to 3 Hours Prior:** Complex carbohydrates (oatmeal with berries, whole grain toast, or rice with lean protein). Limit heavy fats and excess fiber.\n- **30 to 45 Minutes Prior:** 25–40g of fast-digesting carbs (ripe banana, dates, or sports drink).\n- **Hydration:** Sip 400–600 mL of water with light electrolytes 2 hours before exercising.`,
      isEmergency: false,
      language: "en",
      providerMode: "fallback",
      provider: "FuelMate Deterministic Sports Science Engine",
      followUpSuggestions: ["What about post-workout?", "Remind me to drink water after training"],
    };
  }

  if (lower.includes("post-workout") || lower.includes("after training") || lower.includes("after workout")) {
    const isHardWorkout = latestCheckIn && (latestCheckIn.perceivedIntensity >= 7 || latestCheckIn.workoutDuration >= 75);
    return {
      text: `### Post-Workout Recovery Window\n${isHardWorkout ? "*(Your recent session was high-intensity, making rapid replenishment especially important.)*\n" : ""}1. **3:1 Carb-to-Protein Ratio:** Aim for 0.8–1.2g/kg carbohydrates + 20–35g high-quality protein within 45–60 minutes.\n2. **Glycogen Resynthesis:** Fast-absorbing carbs (fruit smoothie, white rice, chocolate milk).\n3. **Rehydration:** Replace 125–150% of fluid lost with sodium & potassium electrolytes.`,
      isEmergency: false,
      language: "en",
      providerMode: "fallback",
      provider: "FuelMate Deterministic Sports Science Engine",
      followUpSuggestions: ["Show my recovery status", "Remind me to drink water after training"],
    };
  }

  if (lower.includes("hydration") || lower.includes("water") || lower.includes("cramps")) {
    const currentHydration = latestCheckIn?.hydrationLiters;
    return {
      text: `### Athletic Hydration Best Practices\n${currentHydration ? `*Your last logged intake was ${currentHydration} L.*\n` : ""}- **Daily Baseline:** 35–45 mL/kg body mass, plus sweat loss replacement.\n- **Electrolytes:** During sessions >60 min, add 300–600 mg sodium/hour to prevent cramping and hyponatremia.`,
      isEmergency: false,
      language: "en",
      providerMode: "fallback",
      provider: "FuelMate Deterministic Sports Science Engine",
      followUpSuggestions: ["Remind me to drink water after training", "Show my recovery status"],
    };
  }

  if (lower.includes("macro") || lower.includes("protein") || lower.includes("carb") || lower.includes("calorie")) {
    return {
      text: `### Evidence-Based Macronutrient Targets\n1. **Carbohydrates:** 5–7 g/kg (moderate training) or 6–10 g/kg (high-volume endurance).\n2. **Protein:** 1.6–2.2 g/kg split across 4–5 meals (25–40g per feeding).\n3. **Healthy Fats:** 0.8–1.2 g/kg (olive oil, avocado, nuts, omega-3s).`,
      isEmergency: false,
      language: "en",
      providerMode: "fallback",
      provider: "FuelMate Deterministic Sports Science Engine",
      followUpSuggestions: ["What should I eat post-workout?", "Show my recovery status"],
    };
  }

  if (lower.includes("doms") || lower.includes("soreness") || lower.includes("stiff")) {
    return {
      text: `### Managing Muscle Soreness (DOMS)\n- **Active Recovery (Zone 1):** 20–30 min light cycling or walking boosts blood flow.\n- **Nutrition:** Tart cherry juice, omega-3s, and 1.8–2.0 g/kg daily protein.\n- **Sleep:** Target 8+ hours for slow-wave neuromuscular repair.`,
      isEmergency: false,
      language: "en",
      providerMode: "fallback",
      provider: "FuelMate Deterministic Sports Science Engine",
      followUpSuggestions: ["Show my recovery status", "I slept 5 hours and have practice today"],
    };
  }

  // Warm conversational friend greeting / casual check-in
  if (/^(hi|hello|hey|yo|good morning|good evening|good afternoon|how are you|what's up|sup|vanakkam|வணக்கம்)/i.test(lower)) {
    const scoreHint = latestRisk ? `Right now your recovery score is **${latestRisk.score}/100 (${latestRisk.band})**.` : "Ready whenever you want to log today's session or check your recovery!";
    return {
      text: `Hey there! Good to hear from you. ${scoreHint}\n\nHow is your body feeling today — did you get enough sleep and fuel before your session?`,
      isEmergency: false,
      language: "en",
      providerMode: "fallback",
      provider: "FuelMate Recovery Friend",
      followUpSuggestions: [
        "Show my recovery status",
        "I slept only 5 hours yesterday and I have football practice today",
        "Remind me to drink water after training",
      ],
    };
  }

  return {
    text: `I hear you! As your training and recovery partner, I can help you plan meals, pace your workout around your sleep, check your **${latestRisk ? `${latestRisk.score}/100 (${latestRisk.band})` : "current"}** recovery score, or set hydration reminders.\n\nWhat's on your training schedule today?`,
    isEmergency: false,
    language: "en",
    providerMode: "fallback",
    provider: "FuelMate Recovery Friend",
    followUpSuggestions: [
      "Show my recovery status",
      "I slept 5 hours and have football practice today",
      "Remind me to drink water after training",
    ],
  };
}

/**
 * Parse [[REMINDER_PROPOSAL|title=...|time=...|category=...]] if Gemini returned one.
 */
function extractGeminiReminderProposal(rawText) {
  const match = rawText.match(/\[\[REMINDER_PROPOSAL\|title=([^|\]]+)\|time=([^|\]]+)\|category=([^\]]+)\]\]/);
  if (!match) return { cleanText: rawText, pendingAction: null };
  return {
    cleanText: rawText.replace(match[0], "").trim(),
    pendingAction: {
      type: "CREATE_REMINDER",
      title: match[1].trim(),
      timeLabel: match[2].trim(),
      category: match[3].trim(),
    },
  };
}

/**
 * Executes a conversation step with FuelMate.
 * @param {string} userId - Authenticated user
 * @param {string} message - User query
 * @param {Array} history - Previous conversation turns [{ role: "user"|"assistant", text: string }]
 * @param {Object} options - { preferredLanguage, mode }
 */
async function chatWithFuelMate(userId, message, history = [], options = {}) {
  const preferredLanguage = options.preferredLanguage || "en";
  const resolvedLang = detectLanguage(message, preferredLanguage);
  const langMeta = LANGUAGE_MAP[resolvedLang] || LANGUAGE_MAP.en;

  const latestCheckInList = await Storage.getCheckInsByUser(userId, { limit: 1 });
  const latestCheckIn = latestCheckInList[0] || null;
  const latestRisk = await Storage.getLatestRiskAssessment(userId);

  const userContext = {
    latestCheckIn,
    latestRisk,
  };

  // Immediate deterministic emergency override before any external call
  const emergencyCheck = evaluateEmergencySafety(String(message).toLowerCase());
  if (emergencyCheck.isEmergency) {
    return getDeterministicResponse(message, userContext, resolvedLang);
  }

  // If GEMINI_API_KEY is configured, call Gemini API securely from backend with multi-turn history
  if (config.GEMINI_API_KEY && config.GEMINI_API_KEY.trim().length > 0) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${config.GEMINI_API_KEY}`;

      const contextSummary = `
ATHLETE CONTEXT (Authorized & Privacy-Protected):
- Preferred Response Language: ${langMeta.name} (${langMeta.nativeName}, code: ${langMeta.code})
- Latest Check-In Date: ${latestCheckIn?.date || "None logged"}
- Activity: ${latestCheckIn?.activityType || "None"} (${latestCheckIn?.workoutDuration || 0} min, RPE ${latestCheckIn?.perceivedIntensity || "N/A"})
- Skipped Meals: ${latestCheckIn?.skippedMeals?.join(", ") || "None"}
- Sleep: ${latestCheckIn?.sleepHours || "N/A"} hours
- Fatigue: ${latestCheckIn?.fatigue || "N/A"}/10 | Soreness: ${latestCheckIn?.soreness || "N/A"}/10
- Risk Score: ${latestRisk ? `${latestRisk.score}/100 (${latestRisk.band} - ${latestRisk.bandName})` : "No assessment computed"}
`;

      const safeHistory = Array.isArray(history)
        ? history
            .filter((h) => h && typeof h.text === "string" && h.text.trim())
            .slice(-8)
            .map((h) => ({
              role: h.role === "assistant" ? "model" : "user",
              parts: [{ text: h.text }],
            }))
        : [];

      const contents = [
        {
          role: "user",
          parts: [
            {
              text: `${SYSTEM_PROMPT}\n\n${contextSummary}\n\nRespond naturally in ${langMeta.name} (${langMeta.nativeName}).`,
            },
          ],
        },
        {
          role: "model",
          parts: [{ text: `Understood. I will respond in ${langMeta.name} while keeping all safety, units, and athlete metrics accurate.` }],
        },
        ...safeHistory,
        {
          role: "user",
          parts: [{ text: message }],
        },
      ];

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: 0.45,
            maxOutputTokens: 550,
          },
        }),
      });

      const data = await response.json();
      const rawReply = data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (rawReply) {
        const { cleanText, pendingAction } = extractGeminiReminderProposal(rawReply);
        return {
          text: cleanText,
          isEmergency: false,
          language: langMeta.code,
          providerMode: "gemini",
          provider: `Google Gemini 1.5 Flash (${langMeta.nativeName})`,
          pendingAction,
        };
      }
    } catch (err) {
      console.warn("[FuelMate AI] Gemini fallback triggered:", err.message);
      const fallback = getDeterministicResponse(message, userContext, resolvedLang);
      return {
        ...fallback,
        providerError: `Gemini provider unavailable (${err.message}); using deterministic fallback.`,
      };
    }
  }

  return getDeterministicResponse(message, userContext, resolvedLang);
}

module.exports = {
  chatWithFuelMate,
  getDeterministicResponse,
  detectLanguage,
  SUPPORTED_LANGUAGES,
};
