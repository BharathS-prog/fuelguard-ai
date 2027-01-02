/**
 * FuelGuard AI - Safety Alert & Webhook Notification Service
 * Dispatches structured email/webhook notifications on Level 3+ IoT Hazards or Red Recovery Risk.
 * Gracefully records alerts in-app when external webhook/email credentials are not configured.
 */
const { config } = require("../config/env");

const alertCooldowns = new Map();
const COOLDOWN_MS = 2 * 60 * 1000; // Prevent duplicate storms for the same alert key

function shouldDispatch(key) {
  const now = Date.now();
  const prev = alertCooldowns.get(key);
  if (prev && now - prev < COOLDOWN_MS) return false;
  alertCooldowns.set(key, now);
  if (alertCooldowns.size > 200) {
    alertCooldowns.delete(alertCooldowns.keys().next().value);
  }
  return true;
}

/**
 * Send a safety alert via configured webhook and/or email provider (Resend API).
 * Non-blocking and fault-tolerant: never crashes API routes or WebSocket ingestion.
 */
async function sendSafetyAlert({
  eventKey,
  severity = "critical",
  source = "system",
  title,
  message,
  metadata = {},
}) {
  const safeKey = eventKey || `${source}:${title}`;
  if (!shouldDispatch(safeKey)) {
    return { dispatched: false, reason: "cooldown" };
  }

  const payload = {
    app: "FuelGuard AI",
    severity,
    source,
    title,
    message,
    metadata,
    timestamp: new Date().toISOString(),
  };

  const results = { webhook: "skipped", email: "skipped" };

  // 1. Webhook dispatch (Slack / Discord / PagerDuty / Custom HTTPS endpoint)
  if (config.ALERT_WEBHOOK_URL) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(config.ALERT_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(payload),
      }).finally(() => clearTimeout(timeoutId));
      results.webhook = res.ok ? "sent" : `http_${res.status}`;
      if (!res.ok) {
        console.warn(`[AlertService] Webhook returned HTTP ${res.status} for ${safeKey}`);
      }
    } catch (err) {
      results.webhook = "error";
      console.warn("[AlertService] Webhook error:", err?.message || err);
    }
  }

  // 2. Email dispatch via Resend REST API (optional, zero extra SDK needed)
  if (config.RESEND_API_KEY && config.ALERT_EMAIL_TO) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.RESEND_API_KEY}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          from: config.ALERT_EMAIL_FROM || "FuelGuard AI <alerts@fuelguard.ai>",
          to: String(config.ALERT_EMAIL_TO)
            .split(",")
            .map((e) => e.trim())
            .filter(Boolean),
          subject: `[FuelGuard ${severity.toUpperCase()}] ${title}`,
          text: `${title}\n\n${message}\n\nSource: ${source}\nTime: ${payload.timestamp}\nDetails: ${JSON.stringify(metadata, null, 2)}`,
        }),
      }).finally(() => clearTimeout(timeoutId));
      results.email = res.ok ? "sent" : `http_${res.status}`;
      if (!res.ok) {
        console.warn(`[AlertService] Email returned HTTP ${res.status} for ${safeKey}`);
      }
    } catch (err) {
      results.email = "error";
      console.warn("[AlertService] Email error:", err?.message || err);
    }
  }

  if (results.webhook === "skipped" && results.email === "skipped") {
    console.log(`[AlertService] Recorded ${severity.toUpperCase()} alert (${source}): ${title}`);
  }

  return {
    dispatched: results.webhook === "sent" || results.email === "sent",
    results,
    payload,
  };
}

module.exports = {
  sendSafetyAlert,
};
