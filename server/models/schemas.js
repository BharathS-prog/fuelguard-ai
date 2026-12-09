/**
 * FuelGuard AI - Mongoose Schemas & Models
 * Defines schemas with validation, indexes, and timestamps for MongoDB Atlas integration.
 */
const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ["athlete", "coach", "healthcare", "admin"],
      default: "athlete",
      index: true,
    },
    sport: { type: String, default: "General Athletic" },
    primaryGoal: { type: String, default: "Performance & Recovery" },
    baselineDays: { type: Number, default: 7 },
    consentGranted: { type: Boolean, default: false },
    consentTimestamp: { type: Date },
    consentScopes: [{ type: String }],
    preferences: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

const DailyCheckInSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    checkInTime: { type: String },
    activityType: { type: String, default: "Training" },
    workoutDuration: { type: Number, default: 0 }, // minutes
    perceivedIntensity: { type: Number, min: 1, max: 10, default: 5 }, // RPE 1-10
    workload: { type: Number, default: 0 }, // duration * intensity
    skippedMeals: [{ type: String }], // e.g. ["Breakfast"]
    mealRegularity: {
      type: String,
      enum: ["regular", "irregular", "erratic"],
      default: "regular",
    },
    postWorkoutFueling: { type: Boolean, default: true },
    postWorkoutFoodDescription: { type: String, default: "" },
    hydrationLiters: { type: Number, default: 2.0 },
    hydrationAdequacy: {
      type: String,
      enum: ["optimal", "adequate", "insufficient"],
      default: "adequate",
    },
    sleepHours: { type: Number, default: 7.5 },
    sleepQuality: { type: Number, min: 1, max: 10, default: 7 },
    fatigue: { type: Number, min: 1, max: 10, default: 3 },
    soreness: { type: Number, min: 1, max: 10, default: 3 },
    energyLevel: { type: Number, min: 1, max: 10, default: 7 },
    performanceChange: {
      type: String,
      enum: ["improved", "stable", "declined"],
      default: "stable",
    },
    performanceNotes: { type: String, default: "" },
    symptoms: [{ type: String }],
    notes: { type: String, default: "" },
    isPartial: { type: Boolean, default: false },
    missingFields: [{ type: String }],
    voiceAssisted: { type: Boolean, default: false },
  },
  { timestamps: true }
);
DailyCheckInSchema.index({ userId: 1, date: -1 });

const RiskAssessmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    checkInId: { type: String, index: true },
    timestamp: { type: Date, default: Date.now, index: true },
    ruleEngineVersion: { type: String, default: "1.0.0" },
    score: { type: Number, min: 0, max: 100, required: true },
    band: {
      type: String,
      enum: ["GREEN", "YELLOW", "ORANGE", "RED"],
      required: true,
    },
    bandName: { type: String, required: true },
    contributingFactors: [
      {
        id: String,
        factor: String,
        points: Number,
        description: String,
        category: String,
      },
    ],
    missingDataFactors: [String],
    limitations: [String],
    recommendations: [String],
    emergencyAlert: {
      isEmergency: { type: Boolean, default: false },
      symptoms: [String],
      guidance: String,
      emergencyNumber: String,
    },
  },
  { timestamps: true }
);

const WearableObservationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    deviceOrProviderId: { type: String, required: true },
    metricType: {
      type: String,
      enum: [
        "STEPS",
        "HEART_RATE",
        "RESTING_HEART_RATE",
        "HEART_RATE_VARIABILITY",
        "SLEEP_DURATION",
        "ACTIVE_CALORIES",
        "SPO2",
      ],
      required: true,
      index: true,
    },
    numericValue: { type: Number, required: true },
    unit: { type: String, required: true },
    startTimestamp: { type: Date, required: true, index: true },
    endTimestamp: { type: Date },
    source: { type: String, default: "simulated" },
    sampleType: { type: String, default: "summary" },
    dataQualityStatus: {
      type: String,
      enum: ["verified", "simulated", "stale"],
      default: "simulated",
    },
    syncTimestamp: { type: Date, default: Date.now },
    providerReferenceId: { type: String },
  },
  { timestamps: true }
);
WearableObservationSchema.index({ userId: 1, metricType: 1, startTimestamp: -1 });

module.exports = {
  UserModel: mongoose.models.User || mongoose.model("User", UserSchema),
  DailyCheckInModel: mongoose.models.DailyCheckIn || mongoose.model("DailyCheckIn", DailyCheckInSchema),
  RiskAssessmentModel: mongoose.models.RiskAssessment || mongoose.model("RiskAssessment", RiskAssessmentSchema),
  WearableObservationModel:
    mongoose.models.WearableObservation || mongoose.model("WearableObservation", WearableObservationSchema),
};
