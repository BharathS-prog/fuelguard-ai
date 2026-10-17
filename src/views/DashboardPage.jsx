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

  const score = latestRisk ? latestRisk.score : 0;
  const band = latestRisk ? latestRisk.band : "GREEN";
  const bandName = latestRisk ? latestRisk.bandName : "Optimal Recovery";
  const bandColor = latestRisk?.bandColor || (band === "RED" ? "#ef4444" : band === "ORANGE" ? "#f97316" : band === "YELLOW" ? "#f59e0b" : "#10b981");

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

          <div className="score-dial-wrap">
            <svg className="score-dial-svg" width="160" height="160" viewBox="0 0 160 160">
              <circle
                cx="80"
                cy="80"
                r={radius}
                className="dial-bg-circle"
                strokeWidth="12"
                fill="none"
              />
              <circle
                cx="80"
                cy="80"
                r={radius}
                className="dial-value-circle"
                strokeWidth="12"
                fill="none"
                stroke={bandColor}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform="rotate(-90 80 80)"
              />
            </svg>
            <div className="score-dial-inner-text">
              <span className="score-number" style={{ color: bandColor }}>
                {score}
              </span>
              <span className="score-max">/ 100</span>
              <span className="score-band-label" style={{ color: bandColor }}>
                {band}
              </span>
            </div>
          </div>

          <div className="score-status-footer text-center">
            <strong>{bandName}</strong>
            <p>
              {latestRisk?.description ||
                "Maintain nutritional regularity, electrolyte balance, and scheduled restorative sleep."}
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
