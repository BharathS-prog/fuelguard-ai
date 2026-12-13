/**
 * FuelGuard AI - Enterprise Sports Health, Recovery Intelligence & Wearable Integration Platform
 * Primary Backend Server Entry Point
 * 
 * Features:
 *  - High-performance Express API with Security Headers (Helmet, CORS)
 *  - Rate Limiting on Authentication & Sensitive Endpoints
 *  - Resilient Database Connection (MongoDB Atlas + In-Memory Fallback)
 *  - Real-Time WebSocket Sensor Telemetry Server on Port 3001
 *  - Full Backward Compatibility for ESP32 / Wokwi IoT Safety Demonstrations
 */

const express = require("express");
const http = require("http");
const path = require("path");
const fs = require("fs");
const WebSocket = require("ws");
const cors = require("cors");
const helmet = require("helmet");

const { config, validateConfig } = require("./config/env");
const { connectDB, getDatabaseStatus } = require("./config/db");
const { seedDemoData } = require("./seed");

// Route modules
const authRoutes = require("./routes/authRoutes");
const checkInRoutes = require("./routes/checkInRoutes");
const riskRoutes = require("./routes/riskRoutes");
const wearableRoutes = require("./routes/wearableRoutes");
const aiRoutes = require("./routes/aiRoutes");
const voiceRoutes = require("./routes/voiceRoutes");
const professionalRoutes = require("./routes/professionalRoutes");
const reportRoutes = require("./routes/reportRoutes");
const privacyRoutes = require("./routes/privacyRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const adminRoutes = require("./routes/adminRoutes");
const mlRoutes = require("./routes/mlRoutes");
const preferencesRoutes = require("./routes/preferencesRoutes");
const {
  router: wokwiRouter,
  setWebSocketServer,
  getLatestSensorData,
  sensorHistory,
  riskEvents,
} = require("./routes/wokwiRoutes");

const { errorHandler, notFoundHandler } = require("./middleware/errorHandler");
const { apiLimiter } = require("./middleware/rateLimiters");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Connect WebSocket to Wokwi sensor broadcast router
setWebSocketServer(wss);

// Security & Parsing Middleware
app.use(
  helmet({
    contentSecurityPolicy: false, // Allows flexible integration in dev/testing environments
  })
);

const allowedOrigins = new Set(
  [config.CORS_ORIGIN, "http://localhost:3002", "http://localhost:5173", "http://127.0.0.1:3002", "http://127.0.0.1:5173"]
    .filter(Boolean)
    .map((o) => o.trim())
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server / curl / Python bridge requests with no Origin header
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin denied: ${origin}`), false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Demo-Role",
      "X-Demo-Email",
      "x-demo-role",
      "x-demo-email",
      "Accept",
      "Origin",
      "X-Requested-With",
    ],
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// Apply API rate limiter to general API routes
app.use("/api", apiLimiter);

// ============================================================
// API STATUS ENDPOINT
// ============================================================
app.get("/api/status", (req, res) => {
  res.json({
    status: "FuelGuard AI server running",
    platform: "FuelGuard AI Enterprise Platform",
    mode: "REAL WOKWI DATA + ATHLETE RECOVERY SUITE",
    latestData: getLatestSensorData(),
    historyCount: sensorHistory.length,
    eventCount: riskEvents.length,
    version: "1.0.0-ENTERPRISE",
  });
});

// Health check endpoint for container / load balancer probes
app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: getDatabaseStatus(),
  });
});

// ============================================================
// ROUTE REGISTRATIONS
// ============================================================

// 1. ESP32 & Wokwi IoT Safety Demonstration Routes (Preserved verbatim)
app.use(wokwiRouter);

// 2. Core Sports Health & Wearable Platform Routes
app.use("/api/auth", authRoutes);
app.use("/api/checkins", checkInRoutes);
app.use("/api/risk", riskRoutes);
app.use("/api/wearables", wearableRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api", aiRoutes); // Exposes /api/chat alongside /api/ai/chat
app.use("/api/voice", voiceRoutes);
app.use("/api/professional", professionalRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/privacy", privacyRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/ml", mlRoutes);
app.use("/api/preferences", preferencesRoutes);

// Serve built React frontend on the same port
const distDir = path.resolve(__dirname, "../dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method === "GET" && !req.path.startsWith("/api")) {
      return res.sendFile(path.join(distDir, "index.html"));
    }
    return next();
  });
}

// Error handling middleware
app.use(notFoundHandler);
app.use(errorHandler);

// ============================================================
// WEBSOCKET SENSOR BROADCASTING
// ============================================================
wss.on("connection", (ws, req) => {
  console.log("📡 [WebSocket] Client connected to live sensor feed.");

  // Send current sensor telemetry immediately on connection
  ws.send(
    JSON.stringify({
      ...getLatestSensorData(),
      timestamp: new Date().toISOString(),
    })
  );

  ws.on("message", (msg) => {
    try {
      const parsed = JSON.parse(msg);
      if (parsed.type === "PING") {
        ws.send(JSON.stringify({ type: "PONG", timestamp: Date.now() }));
      }
    } catch {
      // Ignore unformatted incoming messages
    }
  });

  ws.on("close", () => {
    console.log("📡 [WebSocket] Client disconnected.");
  });

  ws.on("error", (err) => {
    console.warn("⚠️ [WebSocket Error]:", err.message);
  });
});

// ============================================================
// SERVER INITIALIZATION
// ============================================================
async function startServer() {
  const { warnings } = validateConfig();
  warnings.forEach((w) => console.log(`ℹ️ [Config] ${w}`));

  // Connect Database with auto-fallback
  await connectDB();

  // Populate explicit demo seeds if configured
  if (config.DEMO_MODE) {
    await seedDemoData();
  }

  server.listen(config.PORT, () => {
    console.log("");
    console.log("==========================================================");
    console.log("             FUELGUARD AI ENTERPRISE PLATFORM             ");
    console.log("         Detect. Understand. Prevent. (Decision Support)  ");
    console.log("==========================================================");
    console.log(` HTTP Server:    http://localhost:${config.PORT}`);
    console.log(` WebSocket:      ws://localhost:${config.PORT}`);
    console.log(` Sensor History: http://localhost:${config.PORT}/api/history`);
    console.log(` Health Status:  http://localhost:${config.PORT}/api/health`);
    console.log(` Environment:    ${config.NODE_ENV}`);
    console.log(` Demo Mode:      ${config.DEMO_MODE ? "ENABLED" : "DISABLED"}`);
    console.log("==========================================================");
    console.log(" Waiting for Wokwi ESP32 -> Python Bridge -> Node -> React");
    console.log("");
  });
}

// Start server if executed directly
if (require.main === module) {
  startServer().catch((err) => {
    console.error("❌ Fatal server startup error:", err);
    process.exit(1);
  });
}

module.exports = {
  app,
  server,
  startServer,
};