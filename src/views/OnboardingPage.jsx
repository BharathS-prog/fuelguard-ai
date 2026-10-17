import React, { useState } from "react";
import { Shield, CheckSquare, Square, ArrowRight, UserCheck, AlertTriangle } from "lucide-react";
import { api, setStoredUser } from "../api/client";

export function OnboardingPage({ currentUser, onCompleteOnboarding }) {
  const [sport, setSport] = useState(currentUser?.sport || "Mid-Distance Track & Field");
  const [primaryGoal, setPrimaryGoal] = useState("Under-Recovery Prevention & Energy Balance");
  const [baselineDays, setBaselineDays] = useState(7);
  const [consentScopes, setConsentScopes] = useState([
    "checkin_logging",
    "risk_assessment_heuristics",
    "wearable_telemetry",
  ]);
  const [acceptedDisclaimer, setAcceptedDisclaimer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const toggleScope = (scope) => {
    setConsentScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleFinish = async () => {
    if (!acceptedDisclaimer) {
      setError("Please acknowledge the non-diagnostic decision-support disclaimer to proceed.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await api.saveConsent(true, consentScopes);
      const updatedUser = {
        ...currentUser,
        sport,
        primaryGoal,
        baselineDays,
        consentGranted: true,
        consentScopes,
      };
      setStoredUser(updatedUser);
      onCompleteOnboarding(updatedUser);
    } catch (err) {
      setError(err.message || "Unable to save consent preferences.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="onboarding-page-root">
      <div className="onboarding-card-main">
        <div className="onboarding-header">
          <div className="onboarding-step-badge">STEP 1 OF 1 &bull; ONBOARDING & CONSENT</div>
          <h2>Welcome to FuelGuard AI, {currentUser?.name || "Athlete"}</h2>
          <p>
            Configure your sports profile and define strict privacy permissions for your recovery telemetry.
          </p>
        </div>

        {error && (
          <div className="auth-alert-box error">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="onboarding-section">
          <h3>1. Athletic Focus & Baseline Window</h3>
          <div className="form-grid-2col">
            <div className="form-field-group">
              <label>Primary Sport / Activity</label>
              <input
                type="text"
                value={sport}
                onChange={(e) => setSport(e.target.value)}
                placeholder="e.g. Football, Running, Swimming"
              />
            </div>

            <div className="form-field-group">
              <label>Primary Focus</label>
              <select value={primaryGoal} onChange={(e) => setPrimaryGoal(e.target.value)}>
                <option value="Under-Recovery Prevention & Energy Balance">
                  Under-Recovery Prevention & Energy Balance
                </option>
                <option value="Performance Maximization & Workload Tolerance">
                  Performance Maximization & Workload Tolerance
                </option>
                <option value="Post-Workout Nutrient Replenishment">
                  Post-Workout Nutrient Replenishment
                </option>
                <option value="Sleep Consistency & Fatigue Management">
                  Sleep Consistency & Fatigue Management
                </option>
              </select>
            </div>
          </div>

          <div className="form-field-group">
            <label>Rolling Personal Baseline Period</label>
            <div className="radio-pills-row">
              <button
                type="button"
                className={`pill-toggle ${baselineDays === 7 ? "selected" : ""}`}
                onClick={() => setBaselineDays(7)}
              >
                7-Day Moving Baseline (Recommended for weekly microcycles)
              </button>
              <button
                type="button"
                className={`pill-toggle ${baselineDays === 14 ? "selected" : ""}`}
                onClick={() => setBaselineDays(14)}
              >
                14-Day Moving Baseline (Suited for mesocycle endurance blocks)
              </button>
            </div>
          </div>
        </div>

        <div className="onboarding-section">
          <h3>2. Purpose-Specific Consent & Data Sharing</h3>
          <p className="section-note">
            In adherence to data minimization principles, you retain full ownership and may revoke consent at any time.
          </p>

          <div className="consent-options-list">
            <div className="consent-option-item" onClick={() => toggleScope("checkin_logging")}>
              {consentScopes.includes("checkin_logging") ? (
                <CheckSquare className="icon-green" size={20} />
              ) : (
                <Square className="icon-muted" size={20} />
              )}
              <div className="consent-info">
                <strong>Daily Check-In & Fueling Logging (Required for Core Scoring)</strong>
                <small>Records meals, hydration, training duration, sleep, and subjective fatigue.</small>
              </div>
            </div>

            <div className="consent-option-item" onClick={() => toggleScope("wearable_telemetry")}>
              {consentScopes.includes("wearable_telemetry") ? (
                <CheckSquare className="icon-green" size={20} />
              ) : (
                <Square className="icon-muted" size={20} />
              )}
              <div className="consent-info">
                <strong>Wearable Telemetry Normalization</strong>
                <small>Allows importing steps, heart rate, HRV, and sleep stages from approved providers or simulator.</small>
              </div>
            </div>

            <div className="consent-option-item" onClick={() => toggleScope("coach_visibility")}>
              {consentScopes.includes("coach_visibility") ? (
                <CheckSquare className="icon-green" size={20} />
              ) : (
                <Square className="icon-muted" size={20} />
              )}
              <div className="consent-info">
                <strong>Coach Workload & Recovery Summaries</strong>
                <small>Enables consented coach dashboard view for training load adjustments.</small>
              </div>
            </div>

            <div className="consent-option-item" onClick={() => toggleScope("clinician_oversight")}>
              {consentScopes.includes("clinician_oversight") ? (
                <CheckSquare className="icon-green" size={20} />
              ) : (
                <Square className="icon-muted" size={20} />
              )}
              <div className="consent-info">
                <strong>Sports Nutritionist / Clinician Longitudinal Review</strong>
                <small>Allows qualified nutrition professionals to inspect dietary consistency and author notes.</small>
              </div>
            </div>
          </div>
        </div>

        <div className="onboarding-disclaimer-box">
          <div className="disclaimer-checkbox-row" onClick={() => setAcceptedDisclaimer(!acceptedDisclaimer)}>
            {acceptedDisclaimer ? (
              <CheckSquare className="icon-gold" size={22} />
            ) : (
              <Square className="icon-muted" size={22} />
            )}
            <label>
              <strong>Non-Diagnostic Prototype Agreement:</strong> I understand that FuelGuard AI is an athletic
              decision-support and educational platform. It is <strong>NOT</strong> a medical device, clinical diagnostic tool,
              or substitute for professional healthcare. Acute symptoms (e.g. chest pain, syncope) require emergency medical assistance.
            </label>
          </div>
        </div>

        <div className="onboarding-footer-actions">
          <button
            className="primary-button finish-onboarding-btn"
            onClick={handleFinish}
            disabled={loading || !acceptedDisclaimer}
          >
            {loading ? "Activating Profile..." : "Activate FuelGuard Profile"}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default OnboardingPage;
