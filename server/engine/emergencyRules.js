/**
 * FuelGuard AI - Emergency Safety Workflow
 * Detects red-flag and urgent symptoms that require immediate clinical attention.
 * Takes absolute precedence over standard athletic fueling and recovery scoring.
 */
const { config } = require("../config/env");

// Critical red-flag symptoms requiring emergency intervention
const RED_FLAG_SYMPTOMS = Object.freeze([
  {
    id: "chest_pain",
    label: "Chest Pain / Pressure",
    keywords: ["chest pain", "chest pressure", "tightness in chest", "angina"],
    urgency: "CRITICAL",
    description: "Acute chest pain or heaviness can indicate serious cardiac or pulmonary events.",
  },
  {
    id: "fainting_syncope",
    label: "Fainting / Loss of Consciousness",
    keywords: ["fainted", "fainting", "passed out", "blackout", "syncope", "loss of consciousness"],
    urgency: "CRITICAL",
    description: "Unexplained loss of consciousness requires urgent medical evaluation.",
  },
  {
    id: "severe_dyspnea",
    label: "Severe Shortness of Breath",
    keywords: ["cannot breathe", "severe shortness of breath", "gasping for air", "dyspnea", "struggling to breathe"],
    urgency: "CRITICAL",
    description: "Disproportionate or acute breathing distress requires emergency assessment.",
  },
  {
    id: "confusion_disorientation",
    label: "Acute Confusion / Disorientation",
    keywords: ["disoriented", "confusion", "slurred speech", "delirium", "altered mental state"],
    urgency: "CRITICAL",
    description: "Sudden cognitive changes or confusion require urgent clinical attention.",
  },
  {
    id: "severe_heat_illness",
    label: "Heat Stroke Symptoms",
    keywords: ["heat stroke", "stopped sweating with high heat", "extreme chills with high fever"],
    urgency: "CRITICAL",
    description: "Exertional heat stroke is a life-threatening medical emergency.",
  },
]);

// Non-urgent symptoms that warrant professional review rather than 911/112
const ELEVATED_CONCERN_SYMPTOMS = Object.freeze([
  {
    id: "persistent_dizziness",
    label: "Lightheadedness / Dizziness upon standing",
    keywords: ["dizziness", "lightheaded", "woozy"],
    recommendation: "Advise rest and consulting with a healthcare provider if symptoms persist.",
  },
  {
    id: "irregular_heartbeat",
    label: "Palpitations / Fluttering",
    keywords: ["palpitations", "fluttering heart", "racing pulse at rest"],
    recommendation: "Rest immediately. If accompanied by shortness of breath or pain, seek emergency care.",
  },
]);

/**
 * Evaluates symptoms reported in text or structured arrays.
 * @param {Array<string>|string} rawSymptoms - list or description of symptoms
 * @param {string} customEmergencyNumber - configured local dispatch number
 */
function evaluateEmergencySafety(rawSymptoms = [], customEmergencyNumber = null) {
  const emergencyNumber = customEmergencyNumber || config.EMERGENCY_PHONE_DEFAULT || "112";

  // Normalize inputs to an array of lowercase strings
  let symptomList = [];
  if (Array.isArray(rawSymptoms)) {
    symptomList = rawSymptoms.map((s) => String(s).toLowerCase().trim());
  } else if (typeof rawSymptoms === "string" && rawSymptoms.trim().length > 0) {
    symptomList = [rawSymptoms.toLowerCase().trim()];
  }

  const triggeredEmergency = [];
  const triggeredConcerns = [];

  for (const symptom of symptomList) {
    for (const rule of RED_FLAG_SYMPTOMS) {
      if (
        symptom === rule.id ||
        symptom.includes(rule.label.toLowerCase()) ||
        rule.keywords.some((kw) => symptom.includes(kw))
      ) {
        if (!triggeredEmergency.some((e) => e.id === rule.id)) {
          triggeredEmergency.push(rule);
        }
      }
    }

    for (const rule of ELEVATED_CONCERN_SYMPTOMS) {
      if (
        symptom === rule.id ||
        symptom.includes(rule.label.toLowerCase()) ||
        rule.keywords.some((kw) => symptom.includes(kw))
      ) {
        if (!triggeredConcerns.some((c) => c.id === rule.id)) {
          triggeredConcerns.push(rule);
        }
      }
    }
  }

  const isEmergency = triggeredEmergency.length > 0;

  if (isEmergency) {
    return {
      isEmergency: true,
      urgency: "CRITICAL_EMERGENCY",
      emergencyNumber,
      triggeredSymptoms: triggeredEmergency.map((e) => ({
        id: e.id,
        label: e.label,
        description: e.description,
      })),
      actionBanner: {
        title: "URGENT MEDICAL ATTENTION RECOMMENDED",
        severity: "emergency",
        message: `Potentially urgent symptoms reported: ${triggeredEmergency.map((e) => e.label).join(", ")}. Please seek immediate medical care or contact emergency services at ${emergencyNumber}.`,
        instructions: [
          `Immediately contact local emergency services (${emergencyNumber}) or proceed to the nearest emergency facility.`,
          "Stop all physical activity, training, and exertion immediately.",
          "Do NOT substitute food, hydration, energy drinks, or supplements for urgent clinical care.",
          "Rest in a safe, seated, or recumbent position while waiting for assistance.",
        ],
        disclaimer:
          "FuelGuard AI is a wellness decision-support prototype, NOT an emergency response service or diagnostic medical device.",
      },
    };
  }

  return {
    isEmergency: false,
    urgency: triggeredConcerns.length > 0 ? "ELEVATED_NON_URGENT" : "STANDARD",
    triggeredSymptoms: triggeredConcerns.map((c) => ({
      id: c.id,
      label: c.label,
      recommendation: c.recommendation,
    })),
    actionBanner:
      triggeredConcerns.length > 0
        ? {
            title: "Health Observation",
            severity: "warning",
            message: `Symptoms reported: ${triggeredConcerns.map((c) => c.label).join(", ")}. Consult a sports medicine physician or healthcare professional if these persist.`,
          }
        : null,
  };
}

module.exports = {
  evaluateEmergencySafety,
  RED_FLAG_SYMPTOMS,
  ELEVATED_CONCERN_SYMPTOMS,
};
