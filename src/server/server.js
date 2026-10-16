
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = 3001;
const MAX_HISTORY = 100;
const MAX_EVENTS = 100;

app.use(express.json());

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
let lastRiskLevel = null;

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

  // Record an event only when the risk level changes.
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

    console.log(
      `RISK EVENT: ${data.riskName} (Level ${data.riskLevel})`
    );

    lastRiskLevel = data.riskLevel;
  }

  return reading;
}

app.get("/", (req, res) => {
  res.json({
    status: "FuelGuard AI server running",
    mode: "REAL WOKWI DATA",
    latestData,
    historyCount: sensorHistory.length,
    eventCount: riskEvents.length,
  });
});

app.get("/api/data", (req, res) => {
  res.json(latestData);
});

app.get("/api/wokwi/status", (req, res) => {
  res.json(latestData);
});

// Get recent sensor readings.
app.get("/api/history", (req, res) => {
  const requestedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.min(requestedLimit, MAX_HISTORY))
    : MAX_HISTORY;

  res.json({
    count: sensorHistory.length,
    history: sensorHistory.slice(-limit),
  });
});

// Get recent risk-level changes.
app.get("/api/events", (req, res) => {
  const requestedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.min(requestedLimit, MAX_EVENTS))
    : MAX_EVENTS;

  res.json({
    count: riskEvents.length,
    events: riskEvents.slice(-limit),
  });
});

// Receive data from Python bridge.
app.post("/api/wokwi/data", (req, res) => {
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

  console.log(
    `Received: ${reading.riskName} | ` +
    `Temp: ${reading.temperature}°C | ` +
    `Motion: ${reading.motion}`
  );

  const message = JSON.stringify(reading);
  let dashboardCount = 0;

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
      dashboardCount++;
    }
  });

  res.json({
    success: true,
    data: reading,
    dashboardsUpdated: dashboardCount,
  });
});

wss.on("connection", (ws) => {
  console.log("React dashboard connected.");

  ws.send(JSON.stringify({
    ...latestData,
    timestamp: new Date().toISOString(),
  }));

  ws.on("close", () => {
    console.log("React dashboard disconnected.");
  });
});

server.listen(PORT, () => {
  console.log("================================");
  console.log("       FUELGUARD AI SERVER");
  console.log("================================");
  console.log(`HTTP:      http://localhost:${PORT}`);
  console.log(`WebSocket: ws://localhost:${PORT}`);
  console.log(`History:   http://localhost:${PORT}/api/history`);
  console.log(`Events:    http://localhost:${PORT}/api/events`);
  console.log("Mode: REAL WOKWI DATA");
  console.log("Waiting for Wokwi → Python → Node → React");
});
