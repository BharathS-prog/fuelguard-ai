/**
 * FuelGuard AI - Database Connection Manager & Storage Abstraction
 * Supports MongoDB Atlas/local instances with a zero-crash In-Memory Data Store fallback
 * ensuring sensor monitoring and local testing are never disrupted.
 */
const mongoose = require("mongoose");
const { config } = require("./env");

let dbState = {
  mode: "in-memory", // "mongodb" | "in-memory"
  connected: false,
  uriConfigured: Boolean(config.MONGODB_URI),
  error: null,
};

// Thread-safe in-memory collections for local development and offline environments
const inMemoryStore = {
  users: new Map(),
  checkIns: new Map(),
  riskAssessments: new Map(),
  wearableDevices: new Map(),
  wearableObservations: new Map(),
  relationships: new Map(),
  professionalNotes: new Map(),
  auditLogs: [],
  notifications: new Map(),
};

async function connectDB() {
  if (!config.MONGODB_URI) {
    console.log("ℹ [Database] No MONGODB_URI configured. Operating in high-performance In-Memory dev mode.");
    dbState.mode = "in-memory";
    dbState.connected = true;
    return dbState;
  }

  try {
    console.log("⏳ [Database] Attempting connection to MongoDB...");
    await mongoose.connect(config.MONGODB_URI, {
      serverSelectionTimeoutMS: 4000,
      connectTimeoutMS: 5000,
    });
    dbState.mode = "mongodb";
    dbState.connected = true;
    dbState.error = null;
    console.log("✅ [Database] Successfully connected to MongoDB Atlas / Instance.");
  } catch (err) {
    dbState.mode = "in-memory";
    dbState.connected = false;
    dbState.error = err.message;
    console.warn(`⚠️ [Database] MongoDB connection failed: ${err.message}`);
    console.warn("⚠️ [Database] Falling back to In-Memory mode. Live sensor monitoring will continue uninterrupted.");
  }

  mongoose.connection.on("disconnected", () => {
    console.warn("⚠️ [Database] MongoDB disconnected. Falling back to In-Memory operations.");
    dbState.connected = false;
  });

  return dbState;
}

function getDatabaseStatus() {
  return {
    mode: dbState.mode,
    connected: dbState.connected,
    uriConfigured: dbState.uriConfigured,
    mongooseState: mongoose.connection.readyState, // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
    inMemoryRecords: {
      users: inMemoryStore.users.size,
      checkIns: inMemoryStore.checkIns.size,
      riskAssessments: inMemoryStore.riskAssessments.size,
      wearableObservations: inMemoryStore.wearableObservations.size,
      auditLogs: inMemoryStore.auditLogs.length,
      notifications: inMemoryStore.notifications.size,
    },
  };
}

module.exports = {
  connectDB,
  getDatabaseStatus,
  inMemoryStore,
};
