const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = 3001;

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

app.get("/", (req, res) => {
  res.json({
    status: "FuelGuard AI server running",
    mode: "REAL WOKWI DATA",
    latestData,
  });
});

app.get("/api/data", (req, res) => {
  res.json(latestData);
});

app.get("/api/wokwi/status", (req, res) => {
  res.json(latestData);
});

app.post("/api/wokwi/data", (req, res) => {
  const data = req.body;

  console.log("");
  console.log("================================");
  console.log("REAL WOKWI DATA RECEIVED");
  console.log("================================");
  console.log(data);

  latestData = {
    temperature: Number(data.temperature ?? 0),
    accelerationX: Number(data.accelerationX ?? 0),
    accelerationY: Number(data.accelerationY ?? 0),
    accelerationZ: Number(data.accelerationZ ?? 0),
    motion: Number(data.motion ?? 0),
    riskLevel: Number(data.riskLevel ?? 0),
    riskName: data.riskName ?? "UNKNOWN",
    message: data.message ?? "",
    buzzerSilenced: Boolean(data.buzzerSilenced),
  };

  const message = JSON.stringify(latestData);

  let dashboardCount = 0;

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
      dashboardCount++;
    }
  });

  console.log(`Sent to ${dashboardCount} React dashboard client(s).`);

  res.json({
    success: true,
    data: latestData,
  });
});

wss.on("connection", (ws) => {
  console.log("React dashboard connected.");

  ws.send(JSON.stringify(latestData));

  ws.on("close", () => {
    console.log("React dashboard disconnected.");
  });
});

server.listen(PORT, () => {
  console.log("");
  console.log("================================");
  console.log("       FUELGUARD AI SERVER");
  console.log("================================");
  console.log(`HTTP:      http://localhost:${PORT}`);
  console.log(`WebSocket: ws://localhost:${PORT}`);
  console.log("");
  console.log("MODE: REAL WOKWI DATA");
  console.log("");
  console.log("Waiting for:");
  console.log("  Wokwi → Python Bridge → Node → React");
  console.log("");
});