/**
 * FuelGuard AI - Personal Baseline & Trend Analysis Service
 * Calculates moving baselines (7-14 days) based on authentic athlete logs.
 * Transparently indicates insufficient history and flags anomalies without making causal or diagnostic claims.
 */
const Storage = require("../models/storage");

const MINIMUM_BASELINE_DAYS = 5;

/**
 * Computes the personal baseline for an athlete across a window (default: 7 days).
 * @param {string} userId - User identifier
 * @param {number} days - Baseline window in days (7 to 14)
 */
async function calculatePersonalBaseline(userId, days = 7) {
  const checkIns = await Storage.getCheckInsByUser(userId, { limit: days });

  const count = checkIns.length;
  const hasSufficientHistory = count >= MINIMUM_BASELINE_DAYS;

  if (count === 0) {
    return {
      days,
      loggedDaysCount: 0,
      hasSufficientHistory: false,
      status: "NO_DATA",
      message: "No historical check-in records available yet. Log daily entries to establish your personal baseline.",
      metrics: null,
    };
  }

  // Calculate averages over available records
  let totalSleep = 0;
  let totalFatigue = 0;
  let totalSoreness = 0;
  let totalWorkoutDuration = 0;
  let totalWorkload = 0;
  let totalHydration = 0;
  let workoutDaysCount = 0;
  let skippedMealsTotal = 0;

  for (const entry of checkIns) {
    if (typeof entry.sleepHours === "number") totalSleep += entry.sleepHours;
    if (typeof entry.fatigue === "number") totalFatigue += entry.fatigue;
    if (typeof entry.soreness === "number") totalSoreness += entry.soreness;
    if (typeof entry.hydrationLiters === "number") totalHydration += entry.hydrationLiters;

    const dur = Number(entry.workoutDuration) || 0;
    if (dur > 0) {
      totalWorkoutDuration += dur;
      totalWorkload += Number(entry.workload) || dur * (Number(entry.perceivedIntensity) || 5);
      workoutDaysCount++;
    }

    if (Array.isArray(entry.skippedMeals)) {
      skippedMealsTotal += entry.skippedMeals.length;
    }
  }

  const avgSleep = Number((totalSleep / count).toFixed(1));
  const avgFatigue = Number((totalFatigue / count).toFixed(1));
  const avgSoreness = Number((totalSoreness / count).toFixed(1));
  const avgHydration = Number((totalHydration / count).toFixed(1));
  const avgWorkoutDuration = workoutDaysCount > 0 ? Number((totalWorkoutDuration / workoutDaysCount).toFixed(0)) : 0;
  const avgWorkload = workoutDaysCount > 0 ? Number((totalWorkload / workoutDaysCount).toFixed(0)) : 0;

  return {
    days,
    loggedDaysCount: count,
    hasSufficientHistory,
    status: hasSufficientHistory ? "ESTABLISHED" : "FORMING",
    message: hasSufficientHistory
      ? `Baseline established from past ${count} days of verified athlete check-ins.`
      : `Baseline is currently forming (${count}/${MINIMUM_BASELINE_DAYS} minimum days logged). Trends will increase in accuracy as you continue check-ins.`,
    metrics: {
      avgSleepHours: avgSleep,
      avgFatigueScore: avgFatigue,
      avgSorenessScore: avgSoreness,
      avgHydrationLiters: avgHydration,
      avgWorkoutDuration: avgWorkoutDuration,
      avgWorkload: avgWorkload,
      workoutDaysLogged: workoutDaysCount,
      avgSkippedMealsPerDay: Number((skippedMealsTotal / count).toFixed(1)),
    },
    disclaimer:
      "Baselines represent personal observational rolling averages and are not medical clinical benchmarks.",
  };
}

/**
 * Compares today's check-in against the computed baseline to identify anomalies.
 */
function detectAnomalies(todayEntry, baseline) {
  if (!todayEntry || !baseline || !baseline.hasSufficientHistory || !baseline.metrics) {
    return [];
  }

  const anomalies = [];
  const m = baseline.metrics;

  // Sleep anomaly
  if (typeof todayEntry.sleepHours === "number" && todayEntry.sleepHours < m.avgSleepHours - 1.5) {
    anomalies.push({
      metric: "Sleep",
      direction: "below_baseline",
      value: todayEntry.sleepHours,
      baselineValue: m.avgSleepHours,
      diff: Number((todayEntry.sleepHours - m.avgSleepHours).toFixed(1)),
      unit: "hours",
      explanation: `Sleep is ${Math.abs(todayEntry.sleepHours - m.avgSleepHours).toFixed(1)}h lower than your ${baseline.days}-day average.`,
    });
  }

  // Fatigue anomaly
  if (typeof todayEntry.fatigue === "number" && todayEntry.fatigue >= m.avgFatigueScore + 2.5) {
    anomalies.push({
      metric: "Fatigue",
      direction: "above_baseline",
      value: todayEntry.fatigue,
      baselineValue: m.avgFatigueScore,
      diff: Number((todayEntry.fatigue - m.avgFatigueScore).toFixed(1)),
      unit: "points (1-10)",
      explanation: `Fatigue is noticeably elevated above your typical ${m.avgFatigueScore}/10 baseline.`,
    });
  }

  // Workout duration surge
  if (
    typeof todayEntry.workoutDuration === "number" &&
    m.avgWorkoutDuration > 0 &&
    todayEntry.workoutDuration > m.avgWorkoutDuration * 1.3
  ) {
    const pct = Math.round(((todayEntry.workoutDuration - m.avgWorkoutDuration) / m.avgWorkoutDuration) * 100);
    anomalies.push({
      metric: "Training Duration",
      direction: "above_baseline",
      value: todayEntry.workoutDuration,
      baselineValue: m.avgWorkoutDuration,
      diff: todayEntry.workoutDuration - m.avgWorkoutDuration,
      unit: "mins",
      explanation: `Workout duration exceeded baseline by ${pct}%. Ensure adequate carbohydrate & electrolyte replenishment.`,
    });
  }

  return anomalies;
}

module.exports = {
  calculatePersonalBaseline,
  detectAnomalies,
  MINIMUM_BASELINE_DAYS,
};
