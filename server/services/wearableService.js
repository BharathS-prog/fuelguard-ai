/**
 * FuelGuard AI - Wearable and Smartwatch Integration Layer
 * Normalized observation model, provider capability declarations,
 * physiological range validators, and clearly labelled simulation adapter.
 */
const { v4: uuidv4 } = require("uuid");
const Storage = require("../models/storage");

// Supported metrics and accepted unit definitions
const SUPPORTED_METRICS = Object.freeze({
  STEPS: { unit: "count", min: 0, max: 120000, description: "Daily cumulative step count" },
  HEART_RATE: { unit: "bpm", min: 30, max: 240, description: "Real-time or workout heart rate" },
  RESTING_HEART_RATE: { unit: "bpm", min: 32, max: 120, description: "Baseline resting heart rate upon waking" },
  HEART_RATE_VARIABILITY: { unit: "ms", min: 5, max: 250, description: "rMSSD heart rate variability" },
  SLEEP_DURATION: { unit: "hours", min: 0.5, max: 20, description: "Total sleep time in hours" },
  ACTIVE_CALORIES: { unit: "kcal", min: 0, max: 10000, description: "Active metabolic energy expenditure" },
  SPO2: { unit: "%", min: 70, max: 100, description: "Peripheral blood oxygen saturation" },
});

// Provider adapter definitions with explicit capability declarations and current integration status
const PROVIDER_REGISTRY = Object.freeze({
  SIMULATED: {
    id: "simulated_wearable_suite",
    name: "FuelGuard Simulated Wearable Suite",
    type: "SIMULATED",
    isRealDevice: false,
    status: "READY",
    capabilities: [
      "STEPS",
      "HEART_RATE",
      "RESTING_HEART_RATE",
      "HEART_RATE_VARIABILITY",
      "SLEEP_DURATION",
      "ACTIVE_CALORIES",
      "SPO2",
    ],
    notes:
      "Generates authentic physiological waveforms and telemetry for testing and evaluation without fabricating live hardware.",
  },
  HEALTH_CONNECT: {
    id: "android_health_connect",
    name: "Android Health Connect",
    type: "NATIVE_MOBILE_SDK",
    isRealDevice: true,
    status: "DOCUMENTED_ADAPTER_PENDING_APP",
    capabilities: ["STEPS", "HEART_RATE", "RESTING_HEART_RATE", "SLEEP_DURATION", "ACTIVE_CALORIES"],
    notes:
      "Requires native Android client with androidx.health.connect.client package and user runtime permission grant.",
  },
  APPLE_HEALTHKIT: {
    id: "apple_healthkit",
    name: "Apple HealthKit",
    type: "NATIVE_IOS_FRAMEWORK",
    isRealDevice: true,
    status: "DOCUMENTED_ADAPTER_PENDING_APP",
    capabilities: ["STEPS", "HEART_RATE", "RESTING_HEART_RATE", "HEART_RATE_VARIABILITY", "SLEEP_DURATION"],
    notes: "Requires native iOS/watchOS application signed with HealthKit entitlements.",
  },
  GARMIN_HEALTH: {
    id: "garmin_health_api",
    name: "Garmin Health API",
    type: "CLOUD_REST_OAUTH2",
    isRealDevice: true,
    status: "DOCUMENTED_ADAPTER_PENDING_CREDENTIALS",
    capabilities: ["STEPS", "HEART_RATE", "RESTING_HEART_RATE", "HEART_RATE_VARIABILITY", "SLEEP_DURATION", "SPO2"],
    notes: "Requires enterprise Garmin Health API partner agreement and OAuth2 access token.",
  },
  ESP32_WOKWI_SAFETY: {
    id: "esp32_wokwi_safety",
    name: "ESP32 Wokwi Sensor Demonstration",
    type: "IOT_HARDWARE_SIMULATION",
    isRealDevice: false,
    status: "OPERATIONAL",
    capabilities: ["TEMPERATURE", "ACCELERATION_XYZ", "MOTION_INDEX"],
    notes:
      "Strictly segregated IoT demonstration channel. Never combined with biological health observations.",
  },
});

/**
 * Normalizes and validates incoming raw wearable observations.
 */
function normalizeObservation(rawObs) {
  if (!rawObs || typeof rawObs !== "object") {
    throw new Error("Invalid observation payload: expected object");
  }

  const {
    userId,
    deviceOrProviderId,
    metricType,
    value,
    numericValue,
    unit,
    startTimestamp,
    endTimestamp,
    source,
    sampleType,
    dataQualityStatus,
  } = rawObs;

  if (!userId) throw new Error("Missing required field: userId");
  if (!metricType || !SUPPORTED_METRICS[metricType]) {
    throw new Error(`Unsupported or missing metricType: ${metricType}`);
  }

  const numVal = Number(numericValue !== undefined ? numericValue : value);
  if (!Number.isFinite(numVal)) {
    throw new Error(`Invalid numeric value for ${metricType}: ${numVal}`);
  }

  const metricSpec = SUPPORTED_METRICS[metricType];
  if (numVal < metricSpec.min || numVal > metricSpec.max) {
    throw new Error(
      `Value ${numVal} for ${metricType} is outside physiological plausibility range [${metricSpec.min}, ${metricSpec.max}] ${metricSpec.unit}`
    );
  }

  // Parse and validate timestamps
  const start = new Date(startTimestamp || Date.now());
  if (Number.isNaN(start.getTime())) {
    throw new Error(`Invalid startTimestamp: ${startTimestamp}`);
  }

  let end = null;
  if (endTimestamp) {
    end = new Date(endTimestamp);
    if (Number.isNaN(end.getTime())) {
      throw new Error(`Invalid endTimestamp: ${endTimestamp}`);
    }
  }

  return {
    id: rawObs.id || uuidv4(),
    userId,
    deviceOrProviderId: deviceOrProviderId || "simulated_wearable_suite",
    metricType,
    numericValue: Number(numVal.toFixed(2)),
    unit: unit || metricSpec.unit,
    startTimestamp: start.toISOString(),
    endTimestamp: end ? end.toISOString() : null,
    source: source || (deviceOrProviderId?.includes("simulated") ? "SIMULATED" : "EXTERNAL_PROVIDER"),
    sampleType: sampleType || "summary",
    dataQualityStatus: dataQualityStatus || (source === "SIMULATED" ? "simulated" : "verified"),
    syncTimestamp: new Date().toISOString(),
    providerReferenceId: rawObs.providerReferenceId || null,
  };
}

/**
 * Generates clearly labelled simulated wearable data for demonstration and testing.
 * @param {string} userId - Target athlete
 * @param {number} days - Number of days to simulate (default: 7)
 */
async function generateSimulatedWearableData(userId, days = 7) {
  const observations = [];
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const dayDate = new Date(now);
    dayDate.setDate(dayDate.getDate() - i);
    dayDate.setHours(8, 0, 0, 0);

    const baseSeed = (userId.charCodeAt(0) || 50) + i;
    const steps = 6000 + (baseSeed * 137) % 7500;
    const rhr = 52 + (baseSeed * 7) % 16;
    const hrv = 45 + (baseSeed * 11) % 40;
    const sleep = 6.0 + ((baseSeed * 17) % 30) / 10;
    const calories = 1800 + (baseSeed * 53) % 1200;
    const spo2 = 97 + (baseSeed % 3);

    const dateStr = dayDate.toISOString();

    observations.push(
      normalizeObservation({
        userId,
        deviceOrProviderId: "simulated_wearable_suite",
        metricType: "STEPS",
        numericValue: steps,
        unit: "count",
        startTimestamp: dateStr,
        source: "SIMULATED",
        dataQualityStatus: "simulated",
      })
    );

    observations.push(
      normalizeObservation({
        userId,
        deviceOrProviderId: "simulated_wearable_suite",
        metricType: "RESTING_HEART_RATE",
        numericValue: rhr,
        unit: "bpm",
        startTimestamp: dateStr,
        source: "SIMULATED",
        dataQualityStatus: "simulated",
      })
    );

    observations.push(
      normalizeObservation({
        userId,
        deviceOrProviderId: "simulated_wearable_suite",
        metricType: "HEART_RATE_VARIABILITY",
        numericValue: hrv,
        unit: "ms",
        startTimestamp: dateStr,
        source: "SIMULATED",
        dataQualityStatus: "simulated",
      })
    );

    observations.push(
      normalizeObservation({
        userId,
        deviceOrProviderId: "simulated_wearable_suite",
        metricType: "SLEEP_DURATION",
        numericValue: sleep,
        unit: "hours",
        startTimestamp: dateStr,
        source: "SIMULATED",
        dataQualityStatus: "simulated",
      })
    );

    observations.push(
      normalizeObservation({
        userId,
        deviceOrProviderId: "simulated_wearable_suite",
        metricType: "ACTIVE_CALORIES",
        numericValue: calories,
        unit: "kcal",
        startTimestamp: dateStr,
        source: "SIMULATED",
        dataQualityStatus: "simulated",
      })
    );

    observations.push(
      normalizeObservation({
        userId,
        deviceOrProviderId: "simulated_wearable_suite",
        metricType: "SPO2",
        numericValue: spo2,
        unit: "%",
        startTimestamp: dateStr,
        source: "SIMULATED",
        dataQualityStatus: "simulated",
      })
    );
  }

  // Register device in storage
  await Storage.upsertWearableDevice({
    id: "simulated_wearable_suite",
    userId,
    name: "FuelGuard Simulated Band (Demo)",
    provider: "simulated",
    status: "simulated",
    batteryPercent: 94,
    firmwareVersion: "v1.4.2-SIM",
    lastSyncAt: new Date().toISOString(),
    supportedMetrics: Object.keys(SUPPORTED_METRICS),
  });

  const saved = await Storage.recordWearableObservations(observations);
  return {
    device: "FuelGuard Simulated Band (Demo)",
    isSimulated: true,
    count: saved.length,
    totalProcessed: observations.length,
    duplicatesSkipped: observations.length - saved.length,
    observations: saved,
  };
}

module.exports = {
  SUPPORTED_METRICS,
  PROVIDER_REGISTRY,
  normalizeObservation,
  generateSimulatedWearableData,
};
