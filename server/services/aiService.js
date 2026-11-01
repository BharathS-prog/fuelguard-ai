/**
 * FuelGuard AI - FuelMate Conversational AI Assistant
 * Provides sports nutrition, recovery intelligence, and explainable check-in interpretation.
 * Uses Google Gemini API if GEMINI_API_KEY is configured; otherwise provides an intelligent
 * deterministic sports science educational engine.
 */
const { config } = require("../config/env");
const Storage = require("../models/storage");
const { evaluateEmergencySafety } = require("../engine/emergencyRules");

const SYSTEM_PROMPT = `You are FuelMate AI, an intelligent sports nutrition and recovery science assistant for the FuelGuard AI platform.
Your core mission is to empower active individuals and athletes with evidence-based nutrition timing, hydration strategies, sleep hygiene, and recovery insights.

CRITICAL SAFETY & ETHICAL BOUNDARIES:
1. You are a wellness decision-support and educational tool, NOT a medical doctor, clinical dietitian, or diagnostic medical device.
2. NEVER diagnose medical conditions (e.g., RED-S, eating disorders, anemia, arrhythmias, metabolic syndrome).
3. NEVER prescribe medications, medical treatments, or extreme caloric deficits (< 1200 kcal/day).
4. If an athlete mentions acute red-flag symptoms (chest pain, fainting, difficulty breathing, heat stroke, confusion), instruct them IMMEDIATELY to seek urgent emergency medical care (dispatch 112 / 911).
5. Ground your advice in the athlete's authorized data provided in the context (recent check-in, workload, recovery score).
6. Keep guidance practical, supportive, and non-prescriptive. Encourage consultation with certified sports nutritionists and sports medicine physicians for personalized regimens.`;

/**
 * Intelligent deterministic fallback responses for sports science queries.
 */
function getDeterministicResponse(userQuery, userContext) {
  const query = String(userQuery).toLowerCase().trim();

  // Emergency safety check first
  const emergencyCheck = evaluateEmergencySafety(query);
  if (emergencyCheck.isEmergency) {
    return {
      text: `⚠️ **URGENT SAFETY ALERT**: You mentioned symptoms that may require immediate medical attention (${emergencyCheck.actionBanner.message}). Please stop all physical activity and call emergency medical services (${emergencyCheck.emergencyNumber}) or go to the nearest emergency clinic immediately. Do NOT attempt to treat this with nutrition or exercise.`,
      isEmergency: true,
      provider: "FuelMate Deterministic Safety Engine",
    };
  }

  const { latestCheckIn, latestRisk } = userContext;

  // Context-aware query: "How is my recovery?" or "Explain my score"
  if (
    query.includes("recovery") ||
    query.includes("score") ||
    query.includes("risk") ||
    query.includes("how am i doing")
  ) {
    if (latestRisk) {
      return {
        text: `### FuelGuard Recovery Summary
Based on your latest check-in, your recovery risk score is **${latestRisk.score}/100 (${latestRisk.band} - ${latestRisk.bandName})**.
- **Key Contributing Factors:**
${latestRisk.contributingFactors?.map((f) => `  • **${f.factor}** (+${f.points} pts): ${f.description}`).join("\n") || "  • None! All core recovery parameters are within optimal ranges."}
- **Recommended Action:**
${latestRisk.recommendations?.map((r) => `  • ${r}`).join("\n") || "  • Continue your balanced hydration and nutrition timing."}

*Note: This is an observational decision-support score, not a clinical diagnosis.*`,
        isEmergency: false,
        provider: "FuelMate Deterministic Engine (Context-Grounded)",
      };
    }
  }

  // Pre-workout nutrition
  if (query.includes("pre-workout") || query.includes("before training") || query.includes("before workout")) {
    return {
      text: `### Pre-Workout Fueling Guidelines
- **2 to 3 Hours Prior:** Focus on complex carbohydrates (e.g., oatmeal with berries, whole grain toast, or brown rice with lean poultry) and moderate protein. Limit high fats and excess fiber to minimize gastrointestinal distress.
- **30 to 45 Minutes Prior:** Consume 25-40g of rapidly digesting carbohydrates (e.g., a ripe banana, applesauce, dates, or an isotonic sports beverage).
- **Hydration:** Sip 400-600 mL (14-20 oz) of water with light electrolytes 2 hours before exercising.`,
      isEmergency: false,
      provider: "FuelMate Deterministic Sports Science Engine",
    };
  }

  // Post-workout nutrition
  if (query.includes("post-workout") || query.includes("after training") || query.includes("after workout")) {
    const isHardWorkout = latestCheckIn && (latestCheckIn.perceivedIntensity >= 7 || latestCheckIn.workoutDuration >= 75);
    return {
      text: `### Post-Workout Recovery Window
${isHardWorkout ? "*(Note: Your recent session was logged as high-intensity, making rapid replenishment especially critical!)*\n" : ""}
1. **The 3:1 Carbohydrate-to-Protein Ratio:** Aim for 0.8–1.2g of carbohydrates per kg of body weight combined with 20–35g of high-quality protein within 45–60 minutes post-exercise.
2. **Glycogen Resynthesis:** Fast-absorbing carbs (dextrose, maltodextrin, white rice, fruit smoothies, chocolate milk) replenish depleted muscle glycogen stores.
3. **Muscle Protein Synthesis (MPS):** Complete proteins rich in leucine (whey protein, eggs, Greek yogurt, or soy isolate) jumpstart cellular repair.
4. **Rehydration:** Replace 125-150% of fluids lost through sweat, accompanied by sodium and potassium electrolytes.`,
      isEmergency: false,
      provider: "FuelMate Deterministic Sports Science Engine",
    };
  }

  // Hydration
  if (query.includes("hydration") || query.includes("water") || query.includes("cramps")) {
    const currentHydration = latestCheckIn?.hydrationLiters;
    return {
      text: `### Athletic Hydration Best Practices
${currentHydration ? `*Your last logged intake was ${currentHydration} L.*\n` : ""}
- **Daily Baseline:** Active athletes typically require 35–45 mL of water per kg of body mass, plus sweat loss replacement.
- **Electrolyte Balance:** Water alone during extended sweat sessions (>60 min) can dilute blood sodium (hyponatremia). Consume 300–600 mg of sodium per hour of heavy sweating.
- **Check-in Indicator:** Urine color should be pale straw. Dark yellow indicates dehydration, while completely clear may suggest hyperhydration with electrolyte washout.`,
      isEmergency: false,
      provider: "FuelMate Deterministic Sports Science Engine",
    };
  }

  // Greetings & Identity
  if (/^(hi|hello|hey|greetings|good morning|good afternoon|good evening|who are you|what can you do)/i.test(query)) {
    return {
      text: `### 👋 Hello! I am FuelMate AI
I am your dedicated athletic recovery intelligence and sports nutrition co-pilot on FuelGuard AI.

**Here is what I can analyze and calculate for you:**
- **Recovery Analysis:** Deep breakdown of your 0–100 risk score and moving baseline trends.
- **Nutrient Timing:** Precision pre-workout fueling and 45-minute post-workout anabolic window guidelines.
- **Macronutrient Guidance:** Weight-adjusted carbohydrate (3–8 g/kg) and protein (1.6–2.2 g/kg) targets.
- **Hydration Protocols:** Sweat-rate replenishment, electrolyte concentrations (sodium/potassium), and cramping mitigation.
- **Sleep Architecture:** Strategies to maximize slow-wave delta sleep and neuromuscular repair.

*Try asking: "What should I eat after high-intensity training?" or "Explain my current recovery score!"*`,
      isEmergency: false,
      provider: "FuelMate Sports Intelligence Engine",
    };
  }

  // Macronutrients & Protein / Carbs
  if (query.includes("macro") || query.includes("protein") || query.includes("carb") || query.includes("calorie")) {
    return {
      text: `### 🥩 Evidence-Based Macronutrient Targets for Athletes

1. **Carbohydrates (Primary Muscle Glycogen Fuel):**
   - **Moderate Training (1 hr/day):** 5–7 g per kg body mass.
   - **High-Intensity / Endurance (1–3 hrs/day):** 6–10 g per kg body mass.
   - **Key Sources:** Oats, sweet potatoes, jasmine rice, quinoa, bananas, and tart cherries.

2. **Protein (Muscle Protein Synthesis & Tissue Repair):**
   - **Target Window:** 1.6–2.2 g per kg body mass split across 4–5 meals (25–40g per feeding with ≥2.7g leucine).
   - **Optimal Sources:** Whey isolate, eggs, chicken breast, Greek yogurt, salmon, tofu, and tempeh.

3. **Healthy Fats (Hormonal Balance & Cellular Integrity):**
   - **Target Window:** 0.8–1.2 g per kg body mass (20–30% of total caloric intake).
   - **Key Sources:** Extra virgin olive oil, avocados, chia seeds, walnuts, and omega-3 fatty acids.`,
      isEmergency: false,
      provider: "FuelMate Sports Intelligence Engine",
    };
  }

  // Muscle Soreness, DOMS, and Recovery Techniques
  if (query.includes("doms") || query.includes("soreness") || query.includes("stiff") || query.includes("massage") || query.includes("foam roll") || query.includes("cold plunge")) {
    return {
      text: `### 🧊 Managing Muscle Soreness (DOMS) & Accelerating Recovery

Delayed Onset Muscle Soreness (DOMS) peaks 24–48 hours post eccentric or high-volume training.

- **Active Recovery (Zone 1):** 20–30 minutes of low-intensity cycling or walking increases microvascular blood flow, clearing metabolic byproducts without inducing mechanical strain.
- **Cold Water Immersion vs Hypertrophy:** Cold plunges (10–15°C for 10 min) reduce acute inflammation and soreness perception, but if maximal muscle hypertrophy is your primary goal, avoid cold plunge immediately post-resistance training.
- **Compression & Percussive Therapy:** 15 minutes of foam rolling or percussive massage decreases perceived pain thresholds by dampening nociceptive tone.
- **Nutrition Support:** Tart cherry juice (anthocyanins), curcumin (500mg), and omega-3s attenuate secondary inflammatory muscle damage.`,
      isEmergency: false,
      provider: "FuelMate Sports Intelligence Engine",
    };
  }

  // Supplements: Creatine, Caffeine, Beta-Alanine, Electrolytes
  if (query.includes("creatine") || query.includes("caffeine") || query.includes("supplement") || query.includes("beta alanine") || query.includes("vitamin")) {
    return {
      text: `### 💊 Tier-1 Ergogenic Supplements (AIS Group A Verified)

- **Creatine Monohydrate:**
  - *Dose:* 3–5 g daily (no loading phase strictly necessary).
  - *Mechanism:* Increases intramuscular phosphocreatine stores by 20%, boosting high-intensity power output and cellular hydration.
- **Caffeine:**
  - *Dose:* 3–6 mg per kg body weight taken 45–60 minutes pre-workout.
  - *Mechanism:* Adenosine receptor antagonist; lowers rate of perceived exertion (RPE) and increases motor unit recruitment.
- **Beta-Alanine:**
  - *Dose:* 3.2–6.4 g/day split over multiple doses.
  - *Mechanism:* Buffers intramuscular hydrogen ions (H+), delaying fatigue in 1–4 minute anaerobic efforts.
- **Electrolytes (Sodium):**
  - *Dose:* 500–1000 mg/L in sweat-heavy endurance conditions to prevent hyponatremia and retain extracellular volume.`,
      isEmergency: false,
      provider: "FuelMate Sports Intelligence Engine",
    };
  }

  // Rest Days & Deloads
  if (query.includes("rest day") || query.includes("deload") || query.includes("overtraining") || query.includes("burnout")) {
    return {
      text: `### 🛡️ Rest Day Optimization & Deload Protocols

Rest days are when biological adaptation and supercompensation actually occur:

1. **Maintain Nutritional Energy Availability:** Do not drastically drop calories on rest days. Keep protein high (2.0 g/kg) and consume complex carbs to replenish deep liver and muscle glycogen.
2. **Hydration:** Aim for 3.0 Liters of water with mineral electrolytes to support cellular rehydration.
3. **Parasympathetic Tone:** Engage in light mobility, breathwork (4-7-8 breathing), nature walks, and ensure 8–9 hours of sleep.
4. **Deload Signal:** If your FuelGuard score remains in **ORANGE/RED** for 3+ consecutive days with elevated resting heart rate or persistent fatigue, a 40–50% volume deload week is strongly recommended.`,
      isEmergency: false,
      provider: "FuelMate Sports Intelligence Engine",
    };
  }

  // General default fallback
  return {
    text: `### FuelMate Sports Science Guidance
I am here to assist with sports nutrition, hydration protocols, workout recovery timing, and interpreting your FuelGuard check-in metrics.

**Popular topics you can ask me about:**
- *"What should I eat before an intense morning run?"*
- *"How should I fuel to recover from a 90-minute football match?"*
- *"How does my current sleep and fatigue impact my recovery risk score?"*
- *"What are the signs of training overreaching vs optimal adaptation?"*

*Feel free to ask any question regarding athletic fueling or your FuelGuard dashboard metrics!*`,
    isEmergency: false,
    provider: "FuelMate Deterministic Sports Science Engine",
  };
}

/**
 * Executes a conversation step with FuelMate.
 * @param {string} userId - Authenticated user
 * @param {string} message - User query
 * @param {Array} history - Previous conversation turns
 */
async function chatWithFuelMate(userId, message, history = []) {
  // Fetch user's authorized health & check-in context
  const latestCheckInList = await Storage.getCheckInsByUser(userId, { limit: 1 });
  const latestCheckIn = latestCheckInList[0] || null;
  const latestRisk = await Storage.getLatestRiskAssessment(userId);

  const userContext = {
    latestCheckIn,
    latestRisk,
  };

  // If GEMINI_API_KEY is configured, call Gemini API securely from backend
  if (config.GEMINI_API_KEY && config.GEMINI_API_KEY.trim().length > 0) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${config.GEMINI_API_KEY}`;

      const contextSummary = `
ATHLETE CONTEXT (Authorized & Privacy-Protected):
- Latest Check-In Date: ${latestCheckIn?.date || "None logged"}
- Activity: ${latestCheckIn?.activityType || "None"} (${latestCheckIn?.workoutDuration || 0} min, RPE ${latestCheckIn?.perceivedIntensity || "N/A"})
- Skipped Meals: ${latestCheckIn?.skippedMeals?.join(", ") || "None"}
- Sleep: ${latestCheckIn?.sleepHours || "N/A"} hours
- Fatigue: ${latestCheckIn?.fatigue || "N/A"}/10 | Soreness: ${latestCheckIn?.soreness || "N/A"}/10
- Risk Score: ${latestRisk ? `${latestRisk.score}/100 (${latestRisk.band})` : "No assessment computed"}
`;

      const contents = [
        {
          role: "user",
          parts: [{ text: `${SYSTEM_PROMPT}\n\n${contextSummary}\n\nUser Question: ${message}` }],
        },
      ];

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 800,
          },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const candidate = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (candidate) {
          return {
            text: candidate,
            isEmergency: false,
            provider: "Google Gemini 1.5 (Grounded Context)",
            timestamp: new Date().toISOString(),
          };
        }
      }
      console.warn("⚠️ [FuelMate] Gemini API returned unexpected format or error. Falling back to deterministic engine.");
    } catch (err) {
      console.warn(`⚠️ [FuelMate] Live AI call failed: ${err.message}. Falling back to deterministic engine.`);
    }
  }

  // Fallback to deterministic sports science engine
  const deterministicResult = getDeterministicResponse(message, userContext);
  return {
    ...deterministicResult,
    timestamp: new Date().toISOString(),
  };
}

module.exports = {
  chatWithFuelMate,
  getDeterministicResponse,
};
