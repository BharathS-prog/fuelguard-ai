/**
 * Automated Unit Tests for ESP32 / Wokwi IoT Sensor Bridge Backward Compatibility
 */
const { test, describe } = require("node:test");
const assert = require("node:assert");

const {
  getLatestSensorData,
  router,
} = require("../routes/wokwiRoutes");

describe("ESP32 / Wokwi IoT Sensor Bridge - Compatibility Tests", () => {
  test("Default sensor telemetry schema contains all required fields", () => {
    const data = getLatestSensorData();

    assert.ok(typeof data.temperature === "number");
    assert.ok(typeof data.accelerationX === "number");
    assert.ok(typeof data.accelerationY === "number");
    assert.ok(typeof data.accelerationZ === "number");
    assert.ok(typeof data.motion === "number");
    assert.ok(typeof data.riskLevel === "number");
    assert.ok(typeof data.riskName === "string");
    assert.ok(typeof data.message === "string");
    assert.ok(typeof data.buzzerSilenced === "boolean");
  });

  test("Sensor riskLevel is strictly an integer between 0 and 4", () => {
    const data = getLatestSensorData();
    assert.ok(Number.isInteger(data.riskLevel));
    assert.ok(data.riskLevel >= 0 && data.riskLevel <= 4);
  });
});
