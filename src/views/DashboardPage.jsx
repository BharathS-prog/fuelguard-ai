import React, { useState, useEffect } from "react";
import {
  Activity,
  Zap,
  Mic,
  PlusCircle,
  TrendingUp,
  TrendingDown,
  Moon,
  Droplets,
  Utensils,
  Bot,
  AlertTriangle,
  Watch,
  CheckCircle2,
  ChevronRight,
  Info,
} from "lucide-react";
import { api } from "../api/client";

export function DashboardPage({
  currentUser,
  onNavigate,
  onOpenVoiceCheckIn,
  onOpenFuelMate,
  checkIns = [],
  latestRisk = null,
  baseline = null,
}) {
  const latestCheckIn = checkIns[0] || null;

  const hasCalibratedData = Boolean(
    latestRisk &&
      (checkIns.length > 0 ||
        latestRisk.score > 0 ||
        (latestRisk.contributingFactors?.length || 0) > 0)
  );

  const score = hasCalibratedData ? latestRisk.score : 0;
  const band = hasCalibratedData ? latestRisk.band : "CALIBRATING";
  const bandName = hasCalibratedData ? latestRisk.bandName : "Baseline Calibration Pending";
  const bandColor = !hasCalibratedData
    ? "#38bdf8"
    : latestRisk?.bandColor ||
      (band === "RED" ? "#ef4444" : band === "ORANGE" ? "#f97316" : band === "YELLOW" ? "#f59e0b" : "#10b981");

  // Circular gauge parameters
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className="dashboard-view-root">
      {/* Top Welcome & Quick Actions Bar */}
      <div className="dashboard-welcome-header">
        <div>
          <h2>Athlete Recovery Intelligence</h2>
          <p className="subtext">
            Welcome back, <strong>{currentUser?.name || "Alex"}</strong> &bull; Sport: {currentUser?.sport || "Track & Field"}
          </p>
        </div>

        <div className="header-cta-group">
          <button className="secondary-button voice-header-btn" onClick={onOpenVoiceCheckIn}>
            <Mic size={16} className="icon-gold" />
            Voice Check-In
          </button>
          <button className="primary-button" onClick={() => onNavigate("checkin")}>
            <PlusCircle size={16} />
            Log Daily Check-In
          </button>
        </div>
      </div>

      {/* Main Recovery Overview Grid */}
      <div className="dashboard-grid-top">
        {/* Recovery Risk Dial Card */}
        <div className="dash-card recovery-score-card">
          <div className="card-header-row">
            <span className="card-badge">FUELGUARD RISK SCORE</span>
            <button
              className="text-link-subtle"
              onClick={() => onNavigate("risk-assessment")}
              title="Inspect scoring breakdown"
            >
              Explain Rules <ChevronRight size={14} />
            </button>
          </div>

          <div className="score-dial-wrap-3d">
            <svg className="score-dial-svg-3d" width="190" height="190" viewBox="0 0 190 190">
              <defs>
                <linearGradient id="dialGradient3D" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={bandColor} stopOpacity="1" />
                  <stop offset="100%" stopColor="#00d2ff" stopOpacity="0.85" />
                </linearGradient>
                <filter id="neonDialGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="6" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Outer metallic tick markers circle */}
              <circle
                cx="95"
                cy="95"
                r="82"
                stroke="rgba(255, 255, 255, 0.08)"
                strokeWidth="1.5"
                strokeDasharray="2 6"
                fill="none"
              />

              {/* Background recessed groove */}
              <circle
                cx="95"
                cy="95"
                r="70"
                className="dial-bg-groove-3d"
                strokeWidth="14"
                fill="none"
              />

              {/* Active 3D glowing progress arc */}
              <circle
                cx="95"
                cy="95"
                r="70"
                className="dial-value-arc-3d"
                strokeWidth="14"
                fill="none"
                stroke="url(#dialGradient3D)"
                filter="url(#neonDialGlow)"
                strokeDasharray={2 * Math.PI * 70}
                strokeDashoffset={(2 * Math.PI * 70) - (score / 100) * (2 * Math.PI * 70)}
                strokeLinecap="round"
                transform="rotate(-90 95 95)"
              />
            </svg>

            {/* Elevated 3D Inner Pedestal */}
            <div className="score-dial-pedestal-3d">
              <span className="score-number-3d" style={{ color: bandColor }}>
                {hasCalibratedData ? score : "--"}
              </span>
              <span className="score-max-3d">{hasCalibratedData ? "/ 100" : "PENDING"}</span>
              <span className="score-band-tag-3d" style={{ borderColor: `${bandColor}55`, color: bandColor }}>
                {band}
              </span>
            </div>
          </div>

          <div className="score-status-footer text-center">
            <strong>{bandName}</strong>
            <p>
              {hasCalibratedData
                ? latestRisk?.description ||
                  "Maintain nutritional regularity, electrolyte balance, and scheduled restorative sleep."
                : "Log your first daily check-in or connect active telemetry to calibrate your baseline recovery score."}
            </p>
          </div>
        </div>

        {/* Today's Key Metrics Summary */}
        <div className="dash-card today-metrics-card">
          <div className="card-header-row">
            <span className="card-badge">TODAY'S LOGGED STATUS</span>
            <span className="log-date-tag">
              {latestCheckIn?.date || new Date().toISOString().split("T")[0]}
            </span>
          </div>

          {latestCheckIn ? (
            <div className="metrics-quad-grid">
              <div className="metric-cell">
                <div className="metric-cell-icon green">
                  <Moon size={18} />
                </div>
                <div className="metric-cell-info">
                  <span className="cell-label">Sleep Duration</span>
                  <strong>{latestCheckIn.sleepHours} hrs</strong>
                  <small>Quality: {latestCheckIn.sleepQuality}/10</small>
                </div>
              </div>

              <div className="metric-cell">
                <div className="metric-cell-icon blue">
                  <Activity size={18} />
                </div>
                <div className="metric-cell-info">
                  <span className="cell-label">Training Workload</span>
                  <strong>{latestCheckIn.workload || latestCheckIn.workoutDuration * 6} units</strong>
                  <small>{latestCheckIn.workoutDuration} min &bull; RPE {latestCheckIn.perceivedIntensity}</small>
                </div>
              </div>

              <div className="metric-cell">
                <div className="metric-cell-icon gold">
                  <Utensils size={18} />
                </div>
                <div className="metric-cell-info">
                  <span className="cell-label">Fueling Consistency</span>
                  <strong>
                    {latestCheckIn.skippedMeals?.length > 0
                      ? `${latestCheckIn.skippedMeals.length} Skipped`
                      : "Regular Cadence"}
                  </strong>
                  <small>
                    Post-workout: {latestCheckIn.postWorkoutFueling ? "Replenished ✓" : "Missed ⚠"}
                  </small>
                </div>
              </div>

              <div className="metric-cell">
                <div className="metric-cell-icon purple">
                  <Droplets size={18} />
                </div>
                <div className="metric-cell-info">
                  <span className="cell-label">Hydration Intake</span>
                  <strong>{latestCheckIn.hydrationLiters || 2.5} L</strong>
                  <small>Status: {latestCheckIn.hydrationAdequacy || "Adequate"}</small>
                </div>
              </div>
            </div>
          ) : (
            <div className="empty-checkin-callout">
              <p>No check-in recorded for today yet.</p>
              <button className="primary-button small-btn" onClick={() => onNavigate("checkin")}>
                Complete Today's Check-In
              </button>
            </div>
          )}

          <div className="dash-quick-links-row">
            <button className="quick-link-chip" onClick={() => onNavigate("nutrition")}>
              <Utensils size={14} /> Nutrition
            </button>
            <button className="quick-link-chip" onClick={() => onNavigate("workouts")}>
              <Activity size={14} /> Workouts
            </button>
            <button className="quick-link-chip" onClick={() => onNavigate("sleep")}>
              <Moon size={14} /> Sleep & Fatigue
            </button>
            <button className="quick-link-chip" onClick={() => onNavigate("analytics")}>
              <TrendingUp size={14} /> Trends
            </button>
          </div>
        </div>

        {/* Personal Baseline Comparison Widget */}
        <div className="dash-card baseline-summary-card">
          <div className="card-header-row">
            <span className="card-badge">7-DAY MOVING BASELINE</span>
            <span className={`status-pill ${baseline?.hasSufficientHistory ? "active" : "pending"}`}>
              {baseline?.hasSufficientHistory ? "ESTABLISHED" : "FORMING"}
            </span>
          </div>

          {baseline?.metrics ? (
            <div className="baseline-metrics-list">
              <div className="baseline-item">
                <div className="baseline-labels">
                  <span>Sleep Baseline:</span>
                  <strong>{baseline.metrics.avgSleepHours} hrs/night</strong>
                </div>
                {latestCheckIn && (
                  <div className="baseline-diff">
                    {latestCheckIn.sleepHours >= baseline.metrics.avgSleepHours ? (
                      <span className="diff-tag pos">
                        <TrendingUp size={12} /> +{(latestCheckIn.sleepHours - baseline.metrics.avgSleepHours).toFixed(1)}h vs avg
                      </span>
                    ) : (
                      <span className="diff-tag neg">
                        <TrendingDown size={12} /> -{(baseline.metrics.avgSleepHours - latestCheckIn.sleepHours).toFixed(1)}h vs avg
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="baseline-item">
                <div className="baseline-labels">
                  <span>Fatigue Baseline:</span>
                  <strong>{baseline.metrics.avgFatigueScore} / 10</strong>
                </div>
                {latestCheckIn && (
                  <div className="baseline-diff">
                    <span className={`diff-tag ${latestCheckIn.fatigue > baseline.metrics.avgFatigueScore ? "neg" : "pos"}`}>
                      {latestCheckIn.fatigue} / 10 logged
                    </span>
                  </div>
                )}
              </div>

              <div className="baseline-item">
                <div className="baseline-labels">
                  <span>Avg Workout Duration:</span>
                  <strong>{baseline.metrics.avgWorkoutDuration} min</strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="forming-baseline-text">
              <p>
                Baseline is forming ({checkIns.length}/5 minimum days logged). Trends become active after 5 authentic check-ins.
              </p>
            </div>
          )}

          <div className="ai-assistant-promo-bar" onClick={onOpenFuelMate}>
            <Bot size={16} className="icon-gold" />
            <span>Ask FuelMate AI about your recovery balance &rarr;</span>
          </div>
        </div>
      </div>

      {/* Contributing Factors & Wearables Row */}
      <div className="dashboard-grid-bottom">
        {/* Contributing Risk Factors */}
        <div className="dash-card factors-card">
          <div className="card-header-row">
            <h4>Contributing Risk Factors</h4>
            <span className="rule-version-tag">Rule Engine v1.0.0</span>
          </div>

          {latestRisk?.contributingFactors && latestRisk.contributingFactors.length > 0 ? (
            <div className="factors-table-wrap">
              {latestRisk.contributingFactors.map((f, idx) => (
                <div key={idx} className="factor-row-item">
                  <div className="factor-header">
                    <span className="factor-name">{f.factor}</span>
                    <span className="factor-points-tag">+{f.points} pts</span>
                  </div>
                  <p className="factor-desc">{f.description}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="no-factors-callout">
              <CheckCircle2 size={24} className="icon-green" />
              <p>No negative risk factors triggered! All core fueling, sleep, and workload parameters are within optimal ranges.</p>
            </div>
          )}

          {latestRisk?.recommendations && (
            <div className="recommendations-box">
              <span className="rec-title">Non-Diagnostic Action Guidance:</span>
              <ul>
                {latestRisk.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Wearable Connection Snippet */}
        <div className="dash-card wearable-snippet-card">
          <div className="card-header-row">
            <h4>Wearable Telemetry Center</h4>
            <button className="text-link-subtle" onClick={() => onNavigate("wearables")}>
              Manage Devices &rarr;
            </button>
          </div>

          <div className="wearable-status-box">
            <div className="wearable-icon-wrap">
              <Watch size={24} className="icon-gold" />
            </div>
            <div>
              <strong>FuelGuard Simulated Band (Demo)</strong>
              <div className="provenance-badge-row">
                <span className="prov-tag simulated">[SIMULATED SUITE]</span>
                <small>Battery: 94% &bull; Last Sync: Today</small>
              </div>
            </div>
          </div>

          <div className="wearable-quick-stats">
            <div className="stat-pill">
              <span>Steps</span>
              <strong>10,420</strong>
            </div>
            <div className="stat-pill">
              <span>Resting HR</span>
              <strong>54 bpm</strong>
            </div>
            <div className="stat-pill">
              <span>HRV (rMSSD)</span>
              <strong>62 ms</strong>
            </div>
            <div className="stat-pill">
              <span>SpO2</span>
              <strong>98%</strong>
            </div>
          </div>

          <div className="wearable-action-row">
            <button className="secondary-button full-width" onClick={() => onNavigate("wearables")}>
              View Normalized Telemetry Stream
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
