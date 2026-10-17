/**
 * Automated Unit Tests for FuelGuard Risk Engine & Emergency Safety Workflow
 */
const { test, describe } = require("node:test");
const assert = require("node:assert");

const { evaluateRisk, getBandForScore, RISK_BANDS } = require("../engine/riskEngine");
const { evaluateEmergencySafety, RED_FLAG_SYMPTOMS } = require("../engine/emergencyRules");

describe("FuelGuard Risk Engine - Unit Tests", () => {
  test("Optimal recovery state returns GREEN band (score 0-24)", () => {
    const optimalCheckIn = {
      workoutDuration: 45,
      perceivedIntensity: 5,
      sleepHours: 8.0,
      fatigue: 2,
      soreness: 2,
      skippedMeals: [],
      postWorkoutFueling: true,
      performanceChange: "stable",
      symptoms: [],
    };

    const assessment = evaluateRisk(optimalCheckIn);
    assert.strictEqual(assessment.score, 0);
    assert.strictEqual(assessment.band, "GREEN");
    assert.strictEqual(assessment.isEmergency, false);
    assert.strictEqual(assessment.contributingFactors.length, 0);
  });

  test("Rule 1: Two or more skipped meals adds +15 points", () => {
    const checkIn = {
      workoutDuration: 30,
      perceivedIntensity: 4,
      sleepHours: 7.5,
      fatigue: 3,
      soreness: 3,
      skippedMeals: ["Breakfast", "Lunch"],
      postWorkoutFueling: true,
      performanceChange: "stable",
      symptoms: [],
    };

    const assessment = evaluateRisk(checkIn);
    assert.strictEqual(assessment.score, 15);
    const skippedFactor = assessment.contributingFactors.find((f) => f.id === "SKIPPED_MEALS_2_PLUS");
    assert.ok(skippedFactor, "Should identify skipped meals factor");
    assert.strictEqual(skippedFactor.points, 15);
  });

  test("Rule 2: Missed post-workout food after hard training adds +15 points", () => {
    const hardCheckIn = {
      workoutDuration: 80, // Hard duration >= 75
      perceivedIntensity: 8, // Hard intensity >= 7
      sleepHours: 7.5,
      fatigue: 3,
      soreness: 3,
      skippedMeals: [],
      postWorkoutFueling: false, // Missed!
      performanceChange: "stable",
      symptoms: [],
    };

    const assessment = evaluateRisk(hardCheckIn);
    const fuelingFactor = assessment.contributingFactors.find((f) => f.id === "NO_POST_WORKOUT_FUELING");
    assert.ok(fuelingFactor, "Should trigger missed post-workout fueling factor");
    assert.strictEqual(fuelingFactor.points, 15);
  });

  test("Rule 3: Workout duration >30% above baseline adds +15 points", () => {
    const checkIn = {
      workoutDuration: 90, // Baseline avg is 60 -> (90-60)/60 = +50% surge
      perceivedIntensity: 5,
      sleepHours: 7.5,
      fatigue: 3,
      soreness: 3,
      skippedMeals: [],
      postWorkoutFueling: true,
      performanceChange: "stable",
      symptoms: [],
    };

    const baseline = {
      days: 7,
      avgWorkoutDuration: 60,
    };

    const assessment = evaluateRisk(checkIn, baseline);
    const durationFactor = assessment.contributingFactors.find((f) => f.id === "DURATION_SURGE_30_PCT");
    assert.ok(durationFactor, "Should trigger duration surge factor");
    assert.strictEqual(durationFactor.points, 15);
  });

  test("Rule 4: Sleep below 6 hours adds +10 points", () => {
    const checkIn = {
      workoutDuration: 40,
      sleepHours: 5.2, // < 6 hours
      fatigue: 3,
      soreness: 3,
      skippedMeals: [],
      postWorkoutFueling: true,
      symptoms: [],
    };

    const assessment = evaluateRisk(checkIn);
    const sleepFactor = assessment.contributingFactors.find((f) => f.id === "SLEEP_DEFICIT_SUB_6_HOURS");
    assert.ok(sleepFactor, "Should trigger sleep deficit factor");
    assert.strictEqual(sleepFactor.points, 10);
  });

  test("Rule 5 & 6: High fatigue (7-10) and high soreness (7-10) each add +10 points", () => {
    const checkIn = {
      workoutDuration: 40,
      sleepHours: 7.5,
      fatigue: 8, // +10
      soreness: 9, // +10
      skippedMeals: [],
      postWorkoutFueling: true,
      symptoms: [],
    };

    const assessment = evaluateRisk(checkIn);
    assert.strictEqual(assessment.score, 20);
    assert.ok(assessment.contributingFactors.some((f) => f.id === "ELEVATED_FATIGUE_7_TO_10"));
    assert.ok(assessment.contributingFactors.some((f) => f.id === "ELEVATED_SORENESS_7_TO_10"));
  });

  test("Rule 7: Performance decline (>10%) adds +10 points", () => {
    const checkIn = {
      workoutDuration: 40,
      sleepHours: 7.5,
      fatigue: 3,
      soreness: 3,
      skippedMeals: [],
      postWorkoutFueling: true,
      performanceChange: "declined", // +10
      symptoms: [],
    };

    const assessment = evaluateRisk(checkIn);
    const perfFactor = assessment.contributingFactors.find((f) => f.id === "PERFORMANCE_DECLINE_10_PCT");
    assert.ok(perfFactor, "Should trigger performance decline factor");
    assert.strictEqual(perfFactor.points, 10);
  });

  test("Rule 8: Illness / injury report adds +10 points", () => {
    const checkIn = {
      workoutDuration: 40,
      sleepHours: 7.5,
      fatigue: 3,
      soreness: 3,
      skippedMeals: [],
      postWorkoutFueling: true,
      symptoms: ["hamstring strain"],
    };

    const assessment = evaluateRisk(checkIn);
    const illnessFactor = assessment.contributingFactors.find((f) => f.id === "REPEATED_ILLNESS_OR_INJURY");
    assert.ok(illnessFactor, "Should trigger illness/injury factor");
    assert.strictEqual(illnessFactor.points, 10);
  });

  test("Score is strictly bounded between 0 and 100", () => {
    // Extreme accumulation case
    const extremeCheckIn = {
      workoutDuration: 180, // surge +15
      perceivedIntensity: 10,
      postWorkoutFueling: false, // +15
      skippedMeals: ["Breakfast", "Lunch", "Dinner"], // +15
      sleepHours: 3.5, // +10
      fatigue: 10, // +10
      soreness: 10, // +10
      performanceChange: "declined", // +10
      hasRepeatedIllness: true, // +10
      symptoms: ["knee sprain"], // +10
    };

    const baseline = { avgWorkoutDuration: 50 };
    const assessment = evaluateRisk(extremeCheckIn, baseline);
    assert.ok(assessment.score <= 100, "Score must not exceed 100");
    assert.ok(assessment.score >= 0, "Score must not be negative");
    assert.strictEqual(assessment.band, "RED");
  });

  test("Band categorization is non-overlapping and matches thresholds", () => {
    assert.strictEqual(getBandForScore(0).band, "GREEN");
    assert.strictEqual(getBandForScore(24).band, "GREEN");
    assert.strictEqual(getBandForScore(25).band, "YELLOW");
    assert.strictEqual(getBandForScore(44).band, "YELLOW");
    assert.strictEqual(getBandForScore(45).band, "ORANGE");
    assert.strictEqual(getBandForScore(64).band, "ORANGE");
    assert.strictEqual(getBandForScore(65).band, "RED");
    assert.strictEqual(getBandForScore(100).band, "RED");
  });

  test("Missing data is transparently flagged without hallucinated deductions", () => {
    const emptyCheckIn = {};
    const assessment = evaluateRisk(emptyCheckIn);
    assert.ok(assessment.missingDataFactors.length > 0, "Missing fields should be explicitly recorded");
    assert.ok(
      assessment.missingDataFactors.some((m) => m.includes("Sleep")),
      "Missing sleep should be noted"
    );
  });
});

describe("Emergency Safety Workflow - Unit Tests", () => {
  test("Red-flag symptom 'chest pain' immediately triggers emergency override", () => {
    const result = evaluateEmergencySafety(["chest pain"]);
    assert.strictEqual(result.isEmergency, true);
    assert.strictEqual(result.urgency, "CRITICAL_EMERGENCY");
    assert.ok(result.actionBanner.title.includes("URGENT MEDICAL ATTENTION"));
    assert.ok(result.actionBanner.instructions.length >= 3);
  });

  test("Red-flag symptom 'fainting' overrides standard scoring", () => {
    const checkInWithFainting = {
      workoutDuration: 30,
      sleepHours: 8,
      symptoms: ["fainted after sprint"],
    };

    const assessment = evaluateRisk(checkInWithFainting);
    assert.strictEqual(assessment.isEmergency, true);
    assert.strictEqual(assessment.score, 100);
    assert.strictEqual(assessment.band, "RED");
    assert.ok(assessment.emergencyAlert);
  });

  test("Non-emergency symptom 'dizziness' triggers elevated concern without 112 emergency override", () => {
    const result = evaluateEmergencySafety(["dizziness"]);
    assert.strictEqual(result.isEmergency, false);
    assert.strictEqual(result.urgency, "ELEVATED_NON_URGENT");
  });
});
