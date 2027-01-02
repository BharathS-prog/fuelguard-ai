/**
 * FuelGuard AI - ESP32 & Wokwi IoT Sensor Safety Bridge Routes
 * FULL BACKWARD COMPATIBILITY PRESERVED:
 *  - GET /
 *  - GET /api/data
 *  - GET /api/wokwi/status
 *  - GET /api/history
 *  - GET /api/events
 *  - POST /api/wokwi/data
 * 
 * Strict Domain Separation:
 * These physical/simulated sensor readings are isolated to the hardware safety monitor
 * and are never confused with an athlete's biological nutritional status or recovery score.
 */
const express = require("express");
const WebSocket = require("ws");
const { sendSafetyAlert } = require("../services/alertService");

const MAX_HISTORY = 100;
const MAX_EVENTS = 100;

let latestData = {
  temperature: 22,
  accelerationX: 0,
  accelerationY: 0,
  accelerationZ: 9.81,
  motion: 0,
  riskLevel: 0,
  riskName: "STABLE",
  message: "Normal operation",
  buzzerSilenced: false,
};

let sensorHistory = [];
let riskEvents = [];
let lastRiskLevel = 0;

// Pre-seed realistic baseline telemetry buffer so waveform charts are active on startup
for (let i = 24; i >= 0; i--) {
  const t = new Date(Date.now() - i * 3000).toISOString();
  const baseTemp = 22.8 + Math.sin(i / 3) * 1.2;
  const baseMotion = 0.45 + Math.abs(Math.sin(i / 2)) * 0.75;
  sensorHistory.push({
    temperature: Math.round(baseTemp * 10) / 10,
    accelerationX: Math.round(Math.sin(i / 2) * 50) / 100,
    accelerationY: Math.round(Math.cos(i / 2) * 45) / 100,
    accelerationZ: Math.round((9.81 + Math.sin(i / 4) * 0.3) * 100) / 100,
    motion: Math.round(baseMotion * 100) / 100,
    riskLevel: 0,
    riskName: "STABLE",
    message: "Baseline telemetry active",
    buzzerSilenced: false,
    timestamp: t,
  });
}

let activeWss = null;

function setWebSocketServer(wss) {
  activeWss = wss;
}

function getLatestSensorData() {
  return { ...latestData };
}

function addSensorReading(data) {
  const timestamp = new Date().toISOString();

  const reading = {
    ...data,
    timestamp,
  };

  sensorHistory.push(reading);
  if (sensorHistory.length > MAX_HISTORY) {
    sensorHistory.shift();
  }

  // Record an event only when the hardware risk level changes
  if (lastRiskLevel !== data.riskLevel) {
    const event = {
      timestamp,
      previousRiskLevel: lastRiskLevel,
      riskLevel: data.riskLevel,
      riskName: data.riskName,
      message: data.message,
    };

    riskEvents.push(event);
    if (riskEvents.length > MAX_EVENTS) {
      riskEvents.shift();
    }

    console.log(`[Wokwi Sensor Event]: ${data.riskName} (Level ${data.riskLevel})`);
    lastRiskLevel = data.riskLevel;

    if (data.riskLevel >= 3) {
      sendSafetyAlert({
        eventKey: `iot-level-${data.riskLevel}-${data.riskName}`,
        severity: data.riskLevel >= 4 ? "critical" : "high",
        source: "esp32-iot",
        title: `IoT Hazard Level ${data.riskLevel} (${data.riskName})`,
        message: `${data.message || "Hardware safety threshold breached."} Temp: ${data.temperature}°C, Motion: ${data.motion}.`,
        metadata: {
          temperature: data.temperature,
          motion: data.motion,
          riskLevel: data.riskLevel,
          riskName: data.riskName,
        },
      }).catch(() => {});
    }
  }

  return reading;
}

const router = express.Router();

// GET /api/data - backward compatible
router.get("/api/data", (req, res) => {
  res.json(latestData);
});

// GET /api/wokwi/status - backward compatible
router.get("/api/wokwi/status", (req, res) => {
  res.json(latestData);
});

// GET /api/history - recent sensor readings
router.get("/api/history", (req, res) => {
  const requestedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.min(requestedLimit, MAX_HISTORY))
    : MAX_HISTORY;

  res.json({
    count: sensorHistory.length,
    history: sensorHistory.slice(-limit),
  });
});

// GET /api/events - recent hardware risk-level changes
router.get("/api/events", (req, res) => {
  const requestedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.min(requestedLimit, MAX_EVENTS))
    : MAX_EVENTS;

  res.json({
    count: riskEvents.length,
    events: riskEvents.slice(-limit),
  });
});

// POST /api/wokwi/data - receive data from Python bridge or Wokwi simulation
router.post("/api/wokwi/data", (req, res) => {
  const data = req.body;

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return res.status(400).json({
      success: false,
      message: "Invalid sensor data",
    });
  }

  const numericFields = [
    "temperature",
    "accelerationX",
    "accelerationY",
    "accelerationZ",
    "motion",
    "riskLevel",
  ];

  for (const field of numericFields) {
    if (
      data[field] === undefined ||
      data[field] === null ||
      !Number.isFinite(Number(data[field]))
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid or missing field: ${field}`,
      });
    }
  }

  const level = Number(data.riskLevel);
  if (!Number.isInteger(level) || level < 0 || level > 4) {
    return res.status(400).json({
      success: false,
      message: "riskLevel must be an integer from 0 to 4",
    });
  }

  latestData = {
    temperature: Number(data.temperature),
    accelerationX: Number(data.accelerationX),
    accelerationY: Number(data.accelerationY),
    accelerationZ: Number(data.accelerationZ),
    motion: Number(data.motion),
    riskLevel: level,
    riskName: String(data.riskName ?? "UNKNOWN"),
    message: String(data.message ?? ""),
    buzzerSilenced: Boolean(data.buzzerSilenced),
  };

  const reading = addSensorReading(latestData);

  // Broadcast to all active WebSocket clients on port 3001
  let dashboardCount = 0;
  if (activeWss) {
    const message = JSON.stringify(reading);
    activeWss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
        dashboardCount++;
      }
    });
  }

  res.json({
    success: true,
    data: reading,
    dashboardsUpdated: dashboardCount,
  });
});

// POST /api/wokwi/simulate - Injects simulated hardware telemetry for interactive testing
router.post("/api/wokwi/simulate", (req, res) => {
  const { riskLevel = 0 } = req.body || {};
  const riskStates = [
    { riskLevel: 0, riskName: "STABLE", message: "Normal safe operation", temp: 23.2, mot: 0.6 },
    { riskLevel: 1, riskName: "LOW", message: "Elevated activity detected", temp: 28.5, mot: 2.1 },
    { riskLevel: 2, riskName: "MODERATE", message: "Thermal/motion warning threshold", temp: 38.0, mot: 4.8 },
    { riskLevel: 3, riskName: "HIGH", message: "High hazard state - active alarm", temp: 49.2, mot: 7.2 },
    { riskLevel: 4, riskName: "CRITICAL", message: "Critical physical limit exceeded", temp: 64.8, mot: 11.5 },
  ];
  const state = riskStates[riskLevel] ?? riskStates[0];
  latestData = {
    temperature: Math.round((state.temp + (Math.random() * 2 - 1)) * 10) / 10,
    accelerationX: Math.round((Math.random() * 2 - 1) * 100) / 100,
    accelerationY: Math.round((Math.random() * 2 - 1) * 100) / 100,
    accelerationZ: Math.round((9.81 + (Math.random() * 0.8 - 0.4)) * 100) / 100,
    motion: Math.round((state.mot + (Math.random() * 0.6 - 0.3)) * 100) / 100,
    riskLevel: state.riskLevel,
    riskName: state.riskName,
    message: state.message,
    buzzerSilenced: false,
  };
  const reading = addSensorReading(latestData);
  let dashboardCount = 0;
  if (activeWss) {
    const message = JSON.stringify(reading);
    activeWss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
        dashboardCount++;
      }
    });
  }
  res.json({ success: true, data: reading, dashboardsUpdated: dashboardCount });
});

module.exports = {
  router,
  setWebSocketServer,
  getLatestSensorData,
  sensorHistory,
  riskEvents,
};
