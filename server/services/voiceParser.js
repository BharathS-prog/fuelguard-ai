/**
 * FuelGuard AI - Voice Natural Language Check-In Parser
 * Extracts structured fields from spoken transcripts (e.g., "I slept 5 hours, skipped breakfast,
 * trained football for 90 minutes, and my fatigue is 8") with ambiguity detection.
 * Requires user confirmation review before saving.
 */

// Word to number mapping
const NUMBER_WORDS = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  "one hundred": 100,
};

function parseSpokenNumber(text) {
  if (!text) return null;
  const directNum = Number.parseFloat(text);
  if (!Number.isNaN(directNum)) return directNum;

  const lower = text.toLowerCase().trim();
  if (NUMBER_WORDS[lower] !== undefined) {
    return NUMBER_WORDS[lower];
  }

  // Handle compound words like "ninety minutes"
  for (const [word, val] of Object.entries(NUMBER_WORDS)) {
    if (lower.includes(word)) return val;
  }
  return null;
}

/**
 * Extracts structured check-in parameters from speech transcripts.
 */
function parseVoiceTranscript(rawTranscript = "") {
  const text = String(rawTranscript).toLowerCase().trim();
  if (!text) {
    return {
      success: false,
      transcript: "",
      extracted: {},
      ambiguous: [],
      missing: ["all fields"],
      confidence: 0,
      requiresReview: true,
    };
  }

  const extracted = {};
  const ambiguous = [];
  const recognizedFields = [];

  // 1. Sleep hours extraction
  // Pattern: "slept (for) X hours", "X hours of sleep", "sleep was X hours"
  const sleepRegex = /(?:slept|sleep|sleeping)(?:\s+for)?\s+(\d+(?:\.\d+)?|\w+)\s*(?:hours|hrs|hr)?/i;
  const sleepMatch = text.match(sleepRegex);
  if (sleepMatch) {
    const hours = parseSpokenNumber(sleepMatch[1]);
    if (hours !== null && hours >= 0 && hours <= 24) {
      extracted.sleepHours = hours;
      recognizedFields.push("sleepHours");
    } else {
      ambiguous.push({ field: "sleepHours", raw: sleepMatch[0], issue: "Unreasonable or unclear sleep duration" });
    }
  }

  // 2. Skipped meals extraction
  // Pattern: "skipped breakfast", "missed lunch", "no dinner", "skipped 2 meals"
  const skipped = [];
  if (text.includes("breakfast") && (text.includes("skipped") || text.includes("missed") || text.includes("no "))) {
    skipped.push("Breakfast");
  }
  if (text.includes("lunch") && (text.includes("skipped") || text.includes("missed") || text.includes("no "))) {
    skipped.push("Lunch");
  }
  if (text.includes("dinner") && (text.includes("skipped") || text.includes("missed") || text.includes("no "))) {
    skipped.push("Dinner");
  }
  if (text.includes("snacks") && text.includes("skipped")) {
    skipped.push("Snacks");
  }

  // Generic skipped check (e.g., "skipped two meals")
  const genericSkippedMatch = text.match(/skipped\s+(\d+|\w+)\s+meals?/i);
  if (genericSkippedMatch) {
    const count = parseSpokenNumber(genericSkippedMatch[1]);
    if (count !== null) {
      extracted.skippedMealsCount = count;
      recognizedFields.push("skippedMealsCount");
    }
  }

  if (skipped.length > 0) {
    extracted.skippedMeals = skipped;
    recognizedFields.push("skippedMeals");
  }

  // 3. Workout duration & activity extraction
  // Pattern: "trained [activity] for X minutes", "ran for 45 mins", "90 minutes football"
  const sports = [
    "football",
    "soccer",
    "basketball",
    "running",
    "gym",
    "weightlifting",
    "cycling",
    "swimming",
    "tennis",
    "badminton",
    "cricket",
    "athletics",
    "rowing",
  ];

  for (const s of sports) {
    if (text.includes(s)) {
      extracted.activityType = s.charAt(0).toUpperCase() + s.slice(1);
      recognizedFields.push("activityType");
      break;
    }
  }

  // Workout duration extraction
  // Specific training patterns: "trained for 90 mins", "football for 90 minutes", "ran for 45 mins", "workout was 60 minutes"
  const durationRegex =
    /(?:trained|worked out|workout|training|session|ran|running|played|cardio|gym|lifting|exercise|[a-z]+)\s+(?:for\s+)?(\d+|\w+)\s*(minutes|mins|min|hours|hr|hrs)/i;
  
  // Exclude sleep phrases from duration matching
  const nonSleepText = text.replace(/(?:slept|sleep|sleeping)(?:\s+for)?\s+\d+\s*(?:hours|hrs|hr)?/gi, "");
  
  const durMatch = nonSleepText.match(/(?:trained|worked out|workout|training|session|ran|running|played|cardio|gym|exercise)?(?:\s+for)?\s+(\d+|\w+)\s*(minutes|mins|min|hours|hr|hrs)/i);
  if (durMatch) {
    const rawVal = durMatch[1];
    const unit = durMatch[2].toLowerCase();
    let durationMins = parseSpokenNumber(rawVal);
    if (unit.startsWith("hour") || unit.startsWith("hr")) {
      if (durationMins) durationMins *= 60;
    }
    if (durationMins !== null && durationMins > 0 && durationMins <= 600) {
      extracted.workoutDuration = durationMins;
      recognizedFields.push("workoutDuration");
    }
  }

  // 4. Fatigue extraction
  // Pattern: "fatigue is 8", "fatigue at 7", "fatigue was eight"
  const fatigueRegex = /(?:fatigue|tiredness)(?:\s+is|\s+was|\s+level|\s+at)?\s+(\d+|\w+)/i;
  const fatigueMatch = text.match(fatigueRegex);
  if (fatigueMatch) {
    const fVal = parseSpokenNumber(fatigueMatch[1]);
    if (fVal !== null && fVal >= 1 && fVal <= 10) {
      extracted.fatigue = fVal;
      recognizedFields.push("fatigue");
    } else {
      ambiguous.push({ field: "fatigue", raw: fatigueMatch[0], issue: "Fatigue score must be between 1 and 10" });
    }
  }

  // 5. Soreness extraction
  // Pattern: "soreness is 7", "soreness 6"
  const sorenessRegex = /(?:soreness|muscle pain)(?:\s+is|\s+was|\s+level|\s+at)?\s+(\d+|\w+)/i;
  const sorenessMatch = text.match(sorenessRegex);
  if (sorenessMatch) {
    const sVal = parseSpokenNumber(sorenessMatch[1]);
    if (sVal !== null && sVal >= 1 && sVal <= 10) {
      extracted.soreness = sVal;
      recognizedFields.push("soreness");
    }
  }

  // 6. Hydration
  const hydrationRegex = /(\d+(?:\.\d+)?)\s*(?:liters|litres|l|bottles|glasses)\s*(?:of water|hydration)?/i;
  const hydMatch = text.match(hydrationRegex);
  if (hydMatch) {
    let lit = Number.parseFloat(hydMatch[1]);
    if (hydMatch[0].includes("glass")) {
      lit = Math.round(lit * 0.25 * 10) / 10; // ~250ml per glass
    } else if (hydMatch[0].includes("bottle")) {
      lit = Math.round(lit * 0.5 * 10) / 10; // ~500ml per bottle
    }
    if (lit > 0 && lit <= 15) {
      extracted.hydrationLiters = lit;
      recognizedFields.push("hydrationLiters");
    }
  }

  // 7. Post-workout fueling
  if (text.includes("ate after") || text.includes("post-workout meal") || text.includes("protein shake after") || text.includes("recovery shake") || text.includes("had lunch after") || text.includes("had dinner after")) {
    extracted.postWorkoutFueling = true;
    recognizedFields.push("postWorkoutFueling");
  } else if (text.includes("no food after") || text.includes("didn't eat after") || text.includes("did not eat after") || text.includes("skipped post workout") || text.includes("fasted recovery")) {
    extracted.postWorkoutFueling = false;
    recognizedFields.push("postWorkoutFueling");
  }

  // 8. Perceived Intensity / RPE (1-10)
  const rpeRegex = /(?:rpe|intensity|effort)(?:\s+is|\s+at|\s+level|\s+was)?\s+(\d+|\w+)/i;
  const rpeMatch = text.match(rpeRegex);
  if (rpeMatch) {
    const rVal = parseSpokenNumber(rpeMatch[1]);
    if (rVal !== null && rVal >= 1 && rVal <= 10) {
      extracted.perceivedIntensity = rVal;
      recognizedFields.push("perceivedIntensity");
    }
  } else if (text.includes("very hard") || text.includes("all out") || text.includes("maximum effort") || text.includes("exhausting")) {
    extracted.perceivedIntensity = 9;
    recognizedFields.push("perceivedIntensity");
  } else if (text.includes("moderate") || text.includes("steady state") || text.includes("tempo")) {
    extracted.perceivedIntensity = 6;
    recognizedFields.push("perceivedIntensity");
  } else if (text.includes("easy") || text.includes("light recovery") || text.includes("gentle")) {
    extracted.perceivedIntensity = 3;
    recognizedFields.push("perceivedIntensity");
  }

  // 9. Illness or Injury
  if (text.includes("sick") || text.includes("fever") || text.includes("cold") || text.includes("flu") || text.includes("illness") || text.includes("injured") || text.includes("injury") || text.includes("sprain") || text.includes("strain") || text.includes("hurt my") || text.includes("pain in my")) {
    extracted.hasIllnessOrInjury = true;
    recognizedFields.push("hasIllnessOrInjury");
    if (text.includes("sick") || text.includes("fever") || text.includes("cold") || text.includes("flu")) {
      extracted.illnessDetails = "Reported feeling sick/ill";
    } else {
      extracted.injuryDetails = "Reported pain/injury during training";
    }
  }

  // 10. Colloquial / Regional multi-lingual tokens (e.g., Tanglish / Indian English)
  if (text.includes("thookam") || text.includes("thunginen")) {
    // Tamil/Tanglish for sleep
    const tanglishSleepMatch = text.match(/(\d+)\s*(?:hours|mani|hr)/i);
    if (tanglishSleepMatch && !extracted.sleepHours) {
      extracted.sleepHours = Number.parseFloat(tanglishSleepMatch[1]);
      recognizedFields.push("sleepHours");
    }
  }
  if (text.includes("saapidala") || text.includes("sapudala")) {
    // Tanglish for "did not eat"
    if (text.includes("kalai") && !skipped.includes("Breakfast")) skipped.push("Breakfast");
    if (text.includes("mathiyam") && !skipped.includes("Lunch")) skipped.push("Lunch");
    if (text.includes("night") && !skipped.includes("Dinner")) skipped.push("Dinner");
    if (skipped.length > 0) {
      extracted.skippedMeals = skipped;
      if (!recognizedFields.includes("skippedMeals")) recognizedFields.push("skippedMeals");
    }
  }
  if (text.includes("romba tired") || text.includes("nalla tired") || text.includes("bayangara fatigue")) {
    extracted.fatigue = 8;
    if (!recognizedFields.includes("fatigue")) recognizedFields.push("fatigue");
  }

  const confidence = recognizedFields.length >= 3 ? 0.90 : recognizedFields.length > 0 ? 0.65 : 0.1;

  return {
    success: recognizedFields.length > 0,
    transcript: rawTranscript,
    extracted,
    recognizedFields,
    ambiguous,
    requiresReview: true, // Always true to enforce user review before saving!
    confidence,
    spokenSummary: `Extracted: ${recognizedFields.map((f) => `${f}: ${JSON.stringify(extracted[f])}`).join(", ") || "No structured fields detected"}. Please review before confirming.`,
  };
}

module.exports = {
  parseVoiceTranscript,
};
