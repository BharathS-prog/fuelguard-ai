/**
 * FuelGuard AI - Explainable Risk Assessment Engine
 * Prototype Rule Engine v1.0.0
 * 
 * Computes an explainable athletic fueling and recovery risk indicator (0-100)
 * strictly bounded and categorized into four transparent bands:
 *  - Green: 0 - 24    (Optimal Fueling & Recovery Balance)
 *  - Yellow: 25 - 44  (Mild Recovery Strain / Fueling Irregularity)
 *  - Orange: 45 - 64  (Moderate Under-recovery / Relative Energy Strain)
 *  - Red: 65 - 100    (High Under-fueling & Fatigue Risk)
 * 
 * DISCLAIMER:
 * This rule-based score represents an engineering decision-support prototype.
 * It is NOT a clinical diagnosis, probability of injury/disease, or screening
 * for medical conditions (such as RED-S, eating disorders, or cardiac pathology).
 */
const { evaluateEmergencySafety } = require("./emergencyRules");

const RULE_ENGINE_VERSION = "1.0.0-PROTOTYPE";

const RISK_BANDS = Object.freeze([
  {
    band: "GREEN",
    min: 0,
    max: 24,
    name: "Optimal Recovery & Fueling",
    description:
      "Logged data suggests balanced training load, consistent fueling habits, and supportive sleep and recovery.",
    actionGuidance:
      "Maintain current nutritional regularity, hydration protocol, and sleep schedule. Continue tracking post-workout fueling.",
    color: "#10b981",
  },
  {
    band: "YELLOW",
    min: 25,
    max: 44,
    name: "Mild Recovery Strain",
    description:
      "Minor recovery or fueling deviations observed. Early adjustments can prevent cumulative fatigue.",
    actionGuidance:
      "Prioritize regular meal timing, ensure carbohydrate and protein intake within 60 minutes after hard workouts, and aim for 7.5+ hours of sleep.",
    color: "#f59e0b",
  },
  {
    band: "ORANGE",
    min: 45,
    max: 64,
    name: "Moderate Under-recovery Risk",
    description:
      "Multiple recovery strain markers detected (e.g., combined high fatigue, poor sleep, or missed fueling opportunities).",
    actionGuidance:
      "Consider adjusting training volume, schedule active recovery or rest, review overall daily caloric and carbohydrate intake, and consult a coach or qualified sports nutritionist.",
    color: "#f97316",
  },
  {
    band: "RED",
    min: 65,
    max: 100,
    name: "High Fatigue & Fueling Deficit Risk",
    description:
      "Substantial cumulative strain observed across training load, unreplenished energy, and high subjective fatigue/soreness.",
    actionGuidance:
      "Strongly recommend taking an immediate rest or deload day, replenishing nutrient and fluid deficits, and having training loads reviewed by a certified sports science professional.",
    color: "#ef4444",
  },
]);

function getBandForScore(score) {
  const boundedScore = Math.max(0, Math.min(100, Math.round(score)));
  for (const b of RISK_BANDS) {
    if (boundedScore >= b.min && boundedScore <= b.max) {
      return { ...b, score: boundedScore };
    }
  }
  return { ...RISK_BANDS[0], score: boundedScore };
}

/**
 * Evaluates athlete check-in data against the explainable rule engine.
 * @param {Object} checkIn - The daily check-in object
 * @param {Object} baseline - 7-14 day historical baseline (optional)
 * @returns {Object} Complete explainable risk assessment
 */
function evaluateRisk(checkIn = {}, baseline = null) {
  const timestamp = new Date().toISOString();
  const contributingFactors = [];
  const missingDataFactors = [];
  const limitations = [];

  // 1. Emergency safety evaluation takes immediate precedence
  const emergencyCheck = evaluateEmergencySafety(checkIn.symptoms || []);
  if (emergencyCheck.isEmergency) {
    return {
      ruleEngineVersion: RULE_ENGINE_VERSION,
      timestamp,
      score: 100,
      band: "RED",
      bandName: "URGENT SAFETY ATTENTION",
      isEmergency: true,
      emergencyAlert: emergencyCheck,
      contributingFactors: [
        {
          id: "EMERGENCY_SYMPTOM",
          factor: "Emergency Red-Flag Symptoms Reported",
          points: 100,
          description: emergencyCheck.actionBanner.message,
          category: "Medical Safety",
        },
      ],
      missingDataFactors: [],
      limitations: ["Standard recovery scoring paused due to acute red-flag symptoms."],
      recommendations: emergencyCheck.actionBanner.instructions,
      disclaimer:
        "Emergency symptoms detected. Seek prompt professional medical assistance. Do NOT rely on app scoring.",
    };
  }

  let totalScore = 0;

  // 2. Rule: Two or more skipped meals (+15)
  const skippedMealsList = Array.isArray(checkIn.skippedMeals)
    ? checkIn.skippedMeals
    : [];
  const skippedCount =
    typeof checkIn.skippedMealsCount === "number"
      ? checkIn.skippedMealsCount
      : skippedMealsList.length;

  if (checkIn.skippedMeals === undefined && checkIn.skippedMealsCount === undefined) {
    missingDataFactors.push("Meal skipping status not reported.");
  } else if (skippedCount >= 2) {
    totalScore += 15;
    contributingFactors.push({
      id: "SKIPPED_MEALS_2_PLUS",
      factor: "Two or more skipped meals",
      points: 15,
      description: `Reported skipping ${skippedCount} meals (${skippedMealsList.join(", ") || "multiple"}). Inadequate fueling impairs glycogen restoration and recovery.`,
      category: "Fueling",
    });
  }

  // 3. Rule: No post-workout food after a hard training session (+15)
  // Hard training: perceived intensity >= 7 out of 10 or workout duration >= 75 mins
  const intensity = Number(checkIn.perceivedIntensity);
  const duration = Number(checkIn.workoutDuration);
  const isHardWorkout = intensity >= 7 || duration >= 75;

  if (checkIn.postWorkoutFueling === undefined) {
    missingDataFactors.push("Post-workout nutrition status omitted.");
  } else if (isHardWorkout && checkIn.postWorkoutFueling === false) {
    totalScore += 15;
    contributingFactors.push({
      id: "NO_POST_WORKOUT_FUELING",
      factor: "No post-workout food after high-intensity training",
      points: 15,
      description: `Completed demanding workout (RPE: ${intensity || "high"}, duration: ${duration || "long"} min) without post-exercise replenishment.`,
      category: "Fueling",
    });
  }

  // 4. Rule: Training duration > 30% above suitable personal baseline (+15)
  if (baseline && baseline.avgWorkoutDuration && baseline.avgWorkoutDuration > 0 && duration > 0) {
    const durationIncrease = (duration - baseline.avgWorkoutDuration) / baseline.avgWorkoutDuration;
    if (durationIncrease > 0.3) {
      totalScore += 15;
      contributingFactors.push({
        id: "DURATION_SURGE_30_PCT",
        factor: "Workout duration >30% above personal baseline",
        points: 15,
        description: `Training session (${duration} min) exceeds your ${baseline.days}-day average (${Math.round(baseline.avgWorkoutDuration)} min) by ${Math.round(durationIncrease * 100)}%.`,
        category: "Training Load",
      });
    }
  } else if (!baseline || !baseline.avgWorkoutDuration) {
    limitations.push("Insufficient personal baseline history (<7 days) for acute training surge calculation.");
  }

  // 5. Rule: Sleep below six hours (+10)
  const sleepHours = Number(checkIn.sleepHours);
  if (checkIn.sleepHours === undefined || Number.isNaN(sleepHours)) {
    missingDataFactors.push("Sleep duration not logged.");
  } else if (sleepHours < 6) {
    totalScore += 10;
    contributingFactors.push({
      id: "SLEEP_DEFICIT_SUB_6_HOURS",
      factor: "Sleep duration below 6 hours",
      points: 10,
      description: `Logged only ${sleepHours} hours of sleep. Sub-6 hour sleep significantly restricts restorative slow-wave recovery.`,
      category: "Sleep & Recovery",
    });
  }

  // 6. Rule: Fatigue rated 7–10 (+10)
  const fatigue = Number(checkIn.fatigue);
  if (checkIn.fatigue === undefined || Number.isNaN(fatigue)) {
    missingDataFactors.push("Fatigue rating not provided.");
  } else if (fatigue >= 7) {
    totalScore += 10;
    contributingFactors.push({
      id: "ELEVATED_FATIGUE_7_TO_10",
      factor: "High subjective fatigue rating (7-10)",
      points: 10,
      description: `Reported fatigue level of ${fatigue}/10 indicates elevated systemic exhaustion.`,
      category: "Subjective Wellness",
    });
  }

  // 7. Rule: Soreness rated 7–10 (+10)
  const soreness = Number(checkIn.soreness);
  if (checkIn.soreness === undefined || Number.isNaN(soreness)) {
    missingDataFactors.push("Muscle soreness rating not provided.");
  } else if (soreness >= 7) {
    totalScore += 10;
    contributingFactors.push({
      id: "ELEVATED_SORENESS_7_TO_10",
      factor: "Significant muscle soreness rating (7-10)",
      points: 10,
      description: `Reported muscle soreness of ${soreness}/10 indicates extensive localized tissue damage or incomplete muscle repair.`,
      category: "Subjective Wellness",
    });
  }

  // 8. Rule: Performance decline greater than 10% against comparable baseline (+10)
  if (checkIn.performanceChange === "declined" || (baseline && baseline.performanceIndex && checkIn.performanceIndex < baseline.performanceIndex * 0.9)) {
    totalScore += 10;
    contributingFactors.push({
      id: "PERFORMANCE_DECLINE_10_PCT",
      factor: "Subjective or measured performance decline (>10%)",
      points: 10,
      description: "Observed workout performance drop relative to expected athletic baseline.",
      category: "Performance",
    });
  }

  // 9. Rule: Repeated illness or injury reported by the user (+10)
  const hasIllnessOrInjury =
    (checkIn.symptoms &&
      checkIn.symptoms.some((s) => {
        const lower = String(s).toLowerCase();
        return (
          lower.includes("injury") ||
          lower.includes("sprain") ||
          lower.includes("strain") ||
          lower.includes("cold") ||
          lower.includes("fever") ||
          lower.includes("illness")
        );
      })) ||
    checkIn.hasRepeatedIllness === true;

  if (hasIllnessOrInjury) {
    totalScore += 10;
    contributingFactors.push({
      id: "REPEATED_ILLNESS_OR_INJURY",
      factor: "Recent illness or injury symptom reported",
      points: 10,
      description: "Active physical symptoms or injury recovery compounds energetic demands.",
      category: "Health Status",
    });
  }

  // Strict bounding to 0-100 range
  const boundedScore = Math.max(0, Math.min(100, Math.round(totalScore)));
  const bandInfo = getBandForScore(boundedScore);

  // Recommendations tailored to contributing factors
  const recommendations = [];
  if (contributingFactors.some((f) => f.category === "Fueling")) {
    recommendations.push("Establish regular meal cadence with carbohydrates and protein every 3-4 hours.");
    recommendations.push("Keep easy-to-digest post-training snacks (e.g., banana + protein shake or chocolate milk) ready immediately after sessions.");
  }
  if (contributingFactors.some((f) => f.category === "Sleep & Recovery")) {
    recommendations.push("Aim for an 8-hour sleep window with consistent bedtime and screen reduction 30 mins before sleep.");
  }
  if (contributingFactors.some((f) => f.category === "Training Load")) {
    recommendations.push("Manage acute training spikes; avoid increasing weekly volume by more than 10-15% above baseline.");
  }
  if (recommendations.length === 0) {
    recommendations.push(bandInfo.actionGuidance);
  }

  return {
    ruleEngineVersion: RULE_ENGINE_VERSION,
    timestamp,
    score: boundedScore,
    band: bandInfo.band,
    bandName: bandInfo.name,
    bandColor: bandInfo.color,
    description: bandInfo.description,
    isEmergency: false,
    emergencyAlert: null,
    contributingFactors,
    missingDataFactors,
    limitations,
    recommendations,
    disclaimer:
      "FuelGuard AI is a wellness decision-support prototype. Scores are rule-based heuristics and do NOT represent medical diagnosis, clinical likelihood, or professional medical advice.",
  };
}

module.exports = {
  evaluateRisk,
  getBandForScore,
  RULE_ENGINE_VERSION,
  RISK_BANDS,
};
