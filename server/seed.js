/**
 * FuelGuard AI - Explicit Demo Data Seeder
 * Populates realistic, clearly labelled demonstration accounts and historical records
 * for Athletes, Coaches, Healthcare Clinicians, and Administrators.
 */
const bcrypt = require("bcryptjs");
const Storage = require("./models/storage");
const { generateSimulatedWearableData } = require("./services/wearableService");
const { evaluateRisk } = require("./engine/riskEngine");
const { calculatePersonalBaseline } = require("./services/baselineService");

async function seedDemoData() {
  console.log("🌱 [Seed] Initializing explicitly labelled demonstration accounts...");

  const passwordHash = await bcrypt.hash("Password123!", 10);

  // 1. Athlete: Alex Carter
  const athlete = await Storage.createUser({
    id: "demo-athlete-alex",
    name: "Alex Carter [DEMO ATHLETE]",
    email: "alex@fuelguard.ai",
    passwordHash,
    role: "athlete",
    sport: "Mid-Distance Track & Football",
    primaryGoal: "High-Intensity Recovery & Fueling Consistency",
    baselineDays: 7,
    consentGranted: true,
    consentTimestamp: new Date().toISOString(),
    consentScopes: ["training_load", "recovery_trends", "sleep", "wearable_telemetry"],
  });

  // 2. Coach: Sarah Jenkins
  const coach = await Storage.createUser({
    id: "demo-coach-sarah",
    name: "Coach Sarah Jenkins [DEMO COACH]",
    email: "coach.sarah@fuelguard.ai",
    passwordHash,
    role: "coach",
    sport: "Endurance & Field Sports",
    primaryGoal: "Team Workload Balancing & Under-Recovery Prevention",
    baselineDays: 7,
    consentGranted: true,
  });

  // 3. Healthcare / Nutritionist: Dr. Marcus Vance
  const healthcare = await Storage.createUser({
    id: "demo-health-marcus",
    name: "Dr. Marcus Vance, RD, CSSD [DEMO CLINICIAN]",
    email: "dr.vance@fuelguard.ai",
    passwordHash,
    role: "healthcare",
    sport: "Sports Nutrition & Physiology",
    primaryGoal: "Biomarker Trends & Energy Availability Oversight",
    baselineDays: 7,
    consentGranted: true,
  });

  // 4. Admin
  const admin = await Storage.createUser({
    id: "demo-admin-system",
    name: "System Administrator [DEMO ADMIN]",
    email: "admin@fuelguard.ai",
    passwordHash,
    role: "admin",
    sport: "System Oversight",
    primaryGoal: "Platform Telemetry & Audit Compliance",
    baselineDays: 7,
    consentGranted: true,
  });

  // 5. Establish Consented Relationships
  const relCoach = await Storage.createRelationship({
    id: "rel-alex-coach-sarah",
    athleteId: athlete.id,
    professionalId: coach.id,
    professionalRole: "coach",
    status: "active",
    scopes: ["training_load", "recovery_trends", "checkin_summaries"],
  });

  const relHealth = await Storage.createRelationship({
    id: "rel-alex-health-marcus",
    athleteId: athlete.id,
    professionalId: healthcare.id,
    professionalRole: "healthcare",
    status: "active",
    scopes: ["training_load", "recovery_trends", "biomarkers", "clinical_observations"],
  });

  // 6. Generate 7 Days of Historical Check-Ins for Alex
  const checkInTemplates = [
    {
      daysAgo: 6,
      activity: "Track Intervals",
      duration: 65,
      intensity: 8,
      sleep: 8.0,
      fatigue: 3,
      soreness: 3,
      skipped: [],
      fueling: true,
      hydration: 3.2,
      perf: "improved",
    },
    {
      daysAgo: 5,
      activity: "Strength & Conditioning",
      duration: 50,
      intensity: 6,
      sleep: 7.5,
      fatigue: 4,
      soreness: 4,
      skipped: [],
      fueling: true,
      hydration: 2.8,
      perf: "stable",
    },
    {
      daysAgo: 4,
      activity: "Football Drills",
      duration: 75,
      intensity: 7,
      sleep: 7.0,
      fatigue: 5,
      soreness: 4,
      skipped: ["Breakfast"],
      fueling: true,
      hydration: 2.5,
      perf: "stable",
    },
    {
      daysAgo: 3,
      activity: "Active Recovery & Mobility",
      duration: 30,
      intensity: 3,
      sleep: 8.2,
      fatigue: 3,
      soreness: 2,
      skipped: [],
      fueling: true,
      hydration: 3.0,
      perf: "stable",
    },
    {
      daysAgo: 2,
      activity: "High-Intensity Scrimmage",
      duration: 85,
      intensity: 9,
      sleep: 6.8,
      fatigue: 6,
      soreness: 5,
      skipped: ["Snacks"],
      fueling: true,
      hydration: 3.1,
      perf: "improved",
    },
    {
      daysAgo: 1,
      activity: "Tempo Run",
      duration: 55,
      intensity: 7,
      sleep: 5.8,
      fatigue: 7,
      soreness: 6,
      skipped: ["Breakfast", "Lunch"], // 2 skipped meals!
      fueling: false, // missed post-workout fueling!
      hydration: 1.8,
      perf: "declined",
    },
    {
      daysAgo: 0, // Today
      activity: "Field Practice",
      duration: 70,
      intensity: 8,
      sleep: 5.5, // <6 hours
      fatigue: 8, // high fatigue 8
      soreness: 7, // high soreness 7
      skipped: ["Breakfast"],
      fueling: true,
      hydration: 2.2,
      perf: "declined",
      notes: "Feeling heavy legs and sluggish during sprints.",
    },
  ];

  for (const t of checkInTemplates) {
    const d = new Date();
    d.setDate(d.getDate() - t.daysAgo);
    const dateStr = d.toISOString().split("T")[0];

    const checkIn = await Storage.createCheckIn({
      userId: athlete.id,
      date: dateStr,
      checkInTime: d.toISOString(),
      activityType: t.activity,
      workoutDuration: t.duration,
      perceivedIntensity: t.intensity,
      workload: t.duration * t.intensity,
      skippedMeals: t.skipped,
      mealRegularity: t.skipped.length > 0 ? "irregular" : "regular",
      postWorkoutFueling: t.fueling,
      postWorkoutFoodDescription: t.fueling ? "Whey isolate shake + 2 bananas" : "None (rushed to classes)",
      hydrationLiters: t.hydration,
      hydrationAdequacy: t.hydration >= 2.5 ? "optimal" : "adequate",
      sleepHours: t.sleep,
      sleepQuality: t.sleep >= 7.5 ? 8 : 5,
      fatigue: t.fatigue,
      soreness: t.soreness,
      energyLevel: 10 - t.fatigue,
      performanceChange: t.perf,
      performanceNotes: t.perf === "declined" ? "Difficulty sustaining sprint power" : "Felt sharp",
      symptoms: [],
      notes: t.notes || "",
      isPartial: false,
    });

    const baseline = await calculatePersonalBaseline(athlete.id, 7);
    const risk = evaluateRisk(checkIn, baseline.hasSufficientHistory ? baseline.metrics : null);

    await Storage.createRiskAssessment({
      userId: athlete.id,
      checkInId: checkIn.id,
      timestamp: d.toISOString(),
      ...risk,
    });
  }

  // 7. Generate Simulated Wearable Telemetry for Alex
  await generateSimulatedWearableData(athlete.id, 7);

  // 8. Add Professional Notes from Coach and Healthcare
  await Storage.createProfessionalNote({
    athleteId: athlete.id,
    authorId: coach.id,
    authorName: coach.name,
    authorRole: "coach",
    noteType: "training_adjustment",
    text: "Observed elevated fatigue in yesterday's tempo run. Reduced interval volume for tomorrow's session by 25% to facilitate glycogen replenishment.",
    acknowledgedByAthlete: true,
  });

  await Storage.createProfessionalNote({
    athleteId: athlete.id,
    authorId: healthcare.id,
    authorName: healthcare.name,
    authorRole: "healthcare",
    noteType: "nutrition_guidance",
    text: "Noted two skipped meals during high-intensity training days. Discussed portable carbohydrate-rich recovery snacks (maltodextrin shake, dried dates, rice cakes) to prevent energy deficits.",
    acknowledgedByAthlete: true,
  });

  // 9. Initial In-App Notifications
  await Storage.createNotification({
    userId: athlete.id,
    type: "insight",
    severity: "warning",
    title: "Recovery Balance Notice",
    message: "Elevated fatigue (8/10) and sub-6 hour sleep logged today. Prioritize carbohydrate refueling and an early bedtime.",
    link: "/dashboard",
  });

  console.log("✅ [Seed] Successfully seeded demo accounts:");
  console.log("   - Athlete:    alex@fuelguard.ai (Password123!)");
  console.log("   - Coach:      coach.sarah@fuelguard.ai (Password123!)");
  console.log("   - Clinician:  dr.vance@fuelguard.ai (Password123!)");
  console.log("   - Admin:      admin@fuelguard.ai (Password123!)");
}

module.exports = {
  seedDemoData,
};
