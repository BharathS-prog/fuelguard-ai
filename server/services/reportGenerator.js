/**
 * FuelGuard AI - Weekly Report Generator
 * Compiles comprehensive 7-day sports health, recovery, and wearable summaries
 * based exclusively on authenticated athlete records with non-diagnostic disclaimers.
 */
const Storage = require("../models/storage");
const { calculatePersonalBaseline } = require("./baselineService");

/**
 * Compiles weekly sports health summary for a specific user.
 */
async function generateWeeklySummary(userId, endDateStr = null) {
  const endDate = endDateStr ? new Date(endDateStr) : new Date();
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - 6);

  const startIso = startDate.toISOString().split("T")[0];
  const endIso = endDate.toISOString().split("T")[0];

  const user = await Storage.findUserById(userId);
  const checkIns = await Storage.getCheckInsByUser(userId, {
    startDate: startIso,
    endDate: endIso,
    limit: 14,
  });

  const riskAssessments = await Storage.getRiskAssessmentsByUser(userId, 7);
  const wearableObs = await Storage.getObservationsByUser(userId, {
    startDate: startIso,
    endDate: endIso,
    limit: 100,
  });
  const baseline = await calculatePersonalBaseline(userId, 7);

  // Check-in completion metrics
  const daysInWeek = 7;
  const completedDays = checkIns.length;
  const completionRate = Math.round((completedDays / daysInWeek) * 100);

  // Aggregations
  let totalDuration = 0;
  let totalWorkload = 0;
  let totalSleep = 0;
  let totalFatigue = 0;
  let totalSoreness = 0;
  let totalHydration = 0;
  let skippedMealsCount = 0;
  let postWorkoutMissedCount = 0;

  for (const c of checkIns) {
    totalDuration += Number(c.workoutDuration) || 0;
    totalWorkload += Number(c.workload) || 0;
    totalSleep += Number(c.sleepHours) || 0;
    totalFatigue += Number(c.fatigue) || 0;
    totalSoreness += Number(c.soreness) || 0;
    totalHydration += Number(c.hydrationLiters) || 0;
    if (Array.isArray(c.skippedMeals)) skippedMealsCount += c.skippedMeals.length;
    if (c.postWorkoutFueling === false && (c.perceivedIntensity >= 7 || c.workoutDuration >= 60)) {
      postWorkoutMissedCount++;
    }
  }

  const avgSleep = completedDays > 0 ? Number((totalSleep / completedDays).toFixed(1)) : 0;
  const avgFatigue = completedDays > 0 ? Number((totalFatigue / completedDays).toFixed(1)) : 0;
  const avgSoreness = completedDays > 0 ? Number((totalSoreness / completedDays).toFixed(1)) : 0;
  const avgHydration = completedDays > 0 ? Number((totalHydration / completedDays).toFixed(1)) : 0;

  // Practical educational suggestions
  const educationalSuggestions = [];
  if (completionRate < 60) {
    educationalSuggestions.push(
      "Improve check-in regularity to establish stronger predictive baselines and more accurate recovery feedback."
    );
  }
  if (avgSleep < 7.0 && completedDays > 0) {
    educationalSuggestions.push(
      "Average sleep was below the recommended 7-9 hour athletic recovery window. Target a consistent bedtime routine to support neuromuscular repair."
    );
  }
  if (postWorkoutMissedCount > 0) {
    educationalSuggestions.push(
      `Missed post-workout nutrition after ${postWorkoutMissedCount} hard session(s). Aim for carbohydrate-protein replenishment within 45 minutes.`
    );
  }
  if (avgHydration < 2.0 && completedDays > 0) {
    educationalSuggestions.push(
      "Hydration averaged below 2.0 L/day. Active athletes in warm climates or hard training should target at least 2.5-3.5 L daily."
    );
  }
  if (educationalSuggestions.length === 0) {
    educationalSuggestions.push(
      "Outstanding weekly consistency! Training load and recovery parameters were well aligned. Maintain this cadence for the upcoming microcycle."
    );
  }

  return {
    reportId: `REP-${userId.slice(0, 6)}-${endIso}`,
    generatedAt: new Date().toISOString(),
    athlete: {
      id: user?.id || userId,
      name: user?.name || "Athlete",
      sport: user?.sport || "Athletics",
      primaryGoal: user?.primaryGoal || "Performance & Recovery",
    },
    dateRange: {
      startDate: startIso,
      endDate: endIso,
      daysCount: daysInWeek,
    },
    adherence: {
      completedCheckIns: completedDays,
      completionRatePercent: completionRate,
      status: completionRate >= 70 ? "HIGH_COMPLIANCE" : completionRate >= 40 ? "MODERATE" : "INSUFFICIENT",
    },
    trainingSummary: {
      totalDurationMinutes: totalDuration,
      totalWorkloadUnits: totalWorkload,
      activeWorkoutDays: checkIns.filter((c) => (c.workoutDuration || 0) > 0).length,
    },
    recoverySummary: {
      avgSleepHours: avgSleep,
      avgFatigueRating: avgFatigue,
      avgSorenessRating: avgSoreness,
      avgHydrationLiters: avgHydration,
      skippedMealsRecorded: skippedMealsCount,
      postWorkoutReplenishmentMissed: postWorkoutMissedCount,
    },
    baselineComparison: baseline.metrics
      ? {
          sleepVsBaseline: Number((avgSleep - baseline.metrics.avgSleepHours).toFixed(1)),
          fatigueVsBaseline: Number((avgFatigue - baseline.metrics.avgFatigueScore).toFixed(1)),
          durationVsBaselinePercent: baseline.metrics.avgWorkoutDuration
            ? Math.round(
                ((totalDuration / Math.max(1, checkIns.length) - baseline.metrics.avgWorkoutDuration) /
                  baseline.metrics.avgWorkoutDuration) *
                  100
              )
            : 0,
        }
      : null,
    riskProgression: riskAssessments.map((r) => ({
      date: r.timestamp.split("T")[0],
      score: r.score,
      band: r.band,
      bandName: r.bandName,
    })),
    wearableCoverage: {
      totalObservations: wearableObs.length,
      provenance: wearableObs.length > 0 ? wearableObs[0].source : "NONE",
      metricsAvailable: [...new Set(wearableObs.map((o) => o.metricType))],
    },
    educationalSuggestions,
    disclaimer:
      "LEGAL & CLINICAL DISCLAIMER: This FuelGuard AI report is an automated wellness and athletic decision-support summary compiled from user-submitted logs. It does NOT constitute a clinical diagnosis, medical evaluation, or treatment plan. Always seek the advice of a qualified sports physician or clinical dietitian regarding medical conditions or symptom investigations.",
  };
}

module.exports = {
  generateWeeklySummary,
};
