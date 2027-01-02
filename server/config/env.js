/**
 * FuelGuard AI - Validated Environment Configuration
 * Safe parsing, sensible defaults, and strict validation without printing secret tokens.
 */
const path = require("path");
const fs = require("fs");
const dotenv = require("dotenv");

// Load .env.local first (project root & server), then .env files
const envCandidates = [
  { label: ".env.local", file: path.resolve(__dirname, "../../.env.local") },
  { label: "server/.env.local", file: path.resolve(__dirname, "../.env.local") },
  { label: "server/.env", file: path.resolve(__dirname, "../.env") },
  { label: ".env", file: path.resolve(__dirname, "../../.env") },
];

let geminiKeySource = null;
for (const candidate of envCandidates) {
  if (fs.existsSync(candidate.file)) {
    const prevKey = process.env.GEMINI_API_KEY;
    dotenv.config({ path: candidate.file });
    if (!prevKey && process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
      geminiKeySource = candidate.label;
    }
  }
}

function getEnv(key, defaultValue = "") {
  return process.env[key] !== undefined ? process.env[key] : defaultValue;
}

const config = Object.freeze({
  PORT: Number.parseInt(getEnv("PORT", "3002"), 10) || 3002,
  NODE_ENV: getEnv("NODE_ENV", "development"),
  CORS_ORIGIN: getEnv("CORS_ORIGIN", "http://localhost:5173"),
  MONGODB_URI: getEnv("MONGODB_URI", ""),
  SUPABASE_URL: getEnv("SUPABASE_URL", ""),
  SUPABASE_SERVICE_ROLE_KEY: getEnv("SUPABASE_SERVICE_ROLE_KEY", ""),
  JWT_SECRET: getEnv("JWT_SECRET", "fuelguard-ai-dev-secret-key-32-characters-min"),
  JWT_EXPIRES_IN: getEnv("JWT_EXPIRES_IN", "7d"),
  BCRYPT_SALT_ROUNDS: Number.parseInt(getEnv("BCRYPT_SALT_ROUNDS", "10"), 10) || 10,
  GEMINI_API_KEY: getEnv("GEMINI_API_KEY", ""),
  GEMINI_MODEL: getEnv("GEMINI_MODEL", "gemini-3.5-flash"),
  GEMINI_LITE_MODEL: getEnv("GEMINI_LITE_MODEL", "gemini-3.5-flash-lite"),
  GROQ_API_KEY: getEnv("GROQ_API_KEY", ""),
  GROQ_MODEL: getEnv("GROQ_MODEL", "openai/gpt-oss-120b"),
  ALERT_WEBHOOK_URL: getEnv("ALERT_WEBHOOK_URL", ""),
  ALERT_EMAIL_TO: getEnv("ALERT_EMAIL_TO", ""),
  ALERT_EMAIL_FROM: getEnv("ALERT_EMAIL_FROM", "FuelGuard AI <alerts@fuelguard.ai>"),
  RESEND_API_KEY: getEnv("RESEND_API_KEY", ""),
  EMERGENCY_PHONE_DEFAULT: getEnv("EMERGENCY_PHONE_DEFAULT", "112"),
  WOKWI_SERIAL_PORT: getEnv("WOKWI_SERIAL_PORT", "rfc2217://localhost:4000"),
  WOKWI_NODE_ENDPOINT: getEnv("WOKWI_NODE_ENDPOINT", "http://localhost:3002/api/wokwi/data"),
  DEMO_MODE: getEnv("DEMO_MODE", "true").toLowerCase() === "true",
  isProduction: getEnv("NODE_ENV", "development") === "production",
});

// Sanity check without leaking secrets
function validateConfig() {
  const warnings = [];
  if (!config.MONGODB_URI && !config.SUPABASE_URL) {
    warnings.push("Neither MONGODB_URI nor SUPABASE_URL configured. Running with resilient In-Memory Database Adapter.");
  }
  if (config.SUPABASE_URL && !config.SUPABASE_SERVICE_ROLE_KEY) {
    warnings.push("SUPABASE_URL is set but SUPABASE_SERVICE_ROLE_KEY is missing in server/.env.");
  }
  if (!config.GEMINI_API_KEY && !config.GROQ_API_KEY) {
    warnings.push("Neither GEMINI_API_KEY nor GROQ_API_KEY configured in .env.local or server/.env. FuelMate AI requires at least one key.");
  } else if (config.GEMINI_API_KEY) {
    console.log(`🔑 [Config] GEMINI_API_KEY loaded from ${geminiKeySource || "process.env"} (length: ${config.GEMINI_API_KEY.trim().length}).`);
  }
  if (config.GROQ_API_KEY) {
    console.log(`🔑 [Config] GROQ_API_KEY configured (failover active, length: ${config.GROQ_API_KEY.trim().length}).`);
  }
  if (config.isProduction && config.JWT_SECRET.includes("dev-secret")) {
    warnings.push("SECURITY WARNING: Change JWT_SECRET in production environment!");
  }
  return { valid: true, warnings };
}

module.exports = {
  config,
  validateConfig,
};
