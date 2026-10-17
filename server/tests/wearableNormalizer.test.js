/**
 * Automated Unit Tests for Wearable Normalizer & Simulation Adapter
 */
const { test, describe } = require("node:test");
const assert = require("node:assert");

const {
  normalizeObservation,
  generateSimulatedWearableData,
  SUPPORTED_METRICS,
} = require("../services/wearableService");

describe("Wearable Data Normalization - Unit Tests", () => {
  test("Normalizes valid heart rate observation correctly", () => {
    const raw = {
      userId: "test-user-1",
      deviceOrProviderId: "apple_watch_series_8",
      metricType: "HEART_RATE",
      numericValue: 145,
      startTimestamp: "2026-10-16T10:00:00.000Z",
    };

    const normalized = normalizeObservation(raw);
    assert.strictEqual(normalized.userId, "test-user-1");
    assert.strictEqual(normalized.metricType, "HEART_RATE");
    assert.strictEqual(normalized.numericValue, 145);
    assert.strictEqual(normalized.unit, "bpm");
    assert.strictEqual(normalized.startTimestamp, "2026-10-16T10:00:00.000Z");
  });

  test("Rejects physiologically impossible heart rate (>240 bpm)", () => {
    const impossibleHR = {
      userId: "test-user-1",
      metricType: "HEART_RATE",
      numericValue: 350, // Impossible for human physiology
    };

    assert.throws(
      () => normalizeObservation(impossibleHR),
      /outside physiological plausibility range/
    );
  });

  test("Rejects unsupported metric type", () => {
    const unsupported = {
      userId: "test-user-1",
      metricType: "UNKNOWN_BRAIN_WAVE",
      numericValue: 50,
    };

    assert.throws(
      () => normalizeObservation(unsupported),
      /Unsupported or missing metricType/
    );
  });

  test("Simulated wearable suite clearly flags data as simulated", async () => {
    const result = await generateSimulatedWearableData("test-athlete-sim", 3);
    assert.strictEqual(result.isSimulated, true);
    assert.ok(result.count > 0);
    assert.ok(result.observations.every((o) => o.dataQualityStatus === "simulated" || o.source === "SIMULATED"));
  });
});
