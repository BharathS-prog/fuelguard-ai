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

  const durationRegex =
    /(?:trained|worked out|ran|cycling|session|for)?\s+(\d+|\w+)\s+(?:minutes|mins|min|hours|hr|hrs)(?:\s+(?:of|at))?/i;
  const durMatch = text.match(durationRegex);
  if (durMatch) {
    const rawVal = durMatch[1];
    let durationMins = parseSpokenNumber(rawVal);
    if (durMatch[0].includes("hour") || durMatch[0].includes("hr")) {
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
  const hydrationRegex = /(\d+(?:\.\d+)?)\s*(?:liters|litres|l)\s*(?:of water|hydration)?/i;
  const hydMatch = text.match(hydrationRegex);
  if (hydMatch) {
    const lit = Number.parseFloat(hydMatch[1]);
    if (lit > 0 && lit <= 15) {
      extracted.hydrationLiters = lit;
      recognizedFields.push("hydrationLiters");
    }
  }

  // 7. Post-workout fueling
  if (text.includes("ate after") || text.includes("post-workout meal") || text.includes("protein shake after")) {
    extracted.postWorkoutFueling = true;
    recognizedFields.push("postWorkoutFueling");
  } else if (text.includes("no food after") || text.includes("didn't eat after") || text.includes("skipped post workout")) {
    extracted.postWorkoutFueling = false;
    recognizedFields.push("postWorkoutFueling");
  }

  const confidence = recognizedFields.length >= 3 ? 0.85 : recognizedFields.length > 0 ? 0.55 : 0.1;

  return {
    success: recognizedFields.length > 0,
    transcript: rawTranscript,
    extracted,
    recognizedFields,
    ambiguous,
    requiresReview: true, // Always true to enforce user review before saving!
    confidence,
    spokenSummary: `Extracted: ${recognizedFields.map((f) => `${f}: ${extracted[f]}`).join(", ") || "No structured fields detected"}. Please review before confirming.`,
  };
}

module.exports = {
  parseVoiceTranscript,
};
