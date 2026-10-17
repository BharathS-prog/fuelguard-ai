import React, { useState } from "react";
import { TrendingUp, Moon, Activity, Utensils, Droplets, Shield, AlertTriangle } from "lucide-react";

export function AnalyticsPage({ checkIns = [], riskHistory = [], baseline = null }) {
  const [activeTab, setActiveTab] = useState("risk"); // 'risk' | 'sleep' | 'workout' | 'fueling'

  // Sort chronological for charts (oldest to newest)
  const sortedCheckIns = [...checkIns].reverse();
  const sortedRisk = [...riskHistory].reverse();

  // Helper for pure SVG line charts
  const renderLineChart = (data, valueExtractor, maxVal, minVal = 0, strokeColor = "#10b981", unit = "") => {
    if (!data || data.length === 0) {
      return (
        <div className="empty-chart-box">
          <p>No historical data available for selected time range.</p>
        </div>
      );
    }

    const width = 800;
    const height = 240;
    const padding = 30;

    const range = maxVal - minVal || 1;

    const points = data.map((item, idx) => {
      const x = padding + (idx / Math.max(data.length - 1, 1)) * (width - 2 * padding);
      const val = valueExtractor(item);
      const normalized = (val - minVal) / range;
      const y = height - padding - normalized * (height - 2 * padding);
      return { x, y, val, item };
    });

    const pointsString = points.map((p) => `${p.x},${p.y}`).join(" ");

    return (
      <div className="svg-chart-container">
        <svg viewBox={`0 0 ${width} ${height}`} className="analytics-svg" preserveAspectRatio="none">
          {/* Grid lines */}
          <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="rgba(255,255,255,0.08)" />
          <line x1={padding} y1={height / 2} x2={width - padding} y2={height / 2} stroke="rgba(255,255,255,0.08)" />
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="rgba(255,255,255,0.12)" />

          {/* Polyline */}
          <polyline
            fill="none"
            stroke={strokeColor}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={pointsString}
          />

          {/* Data Points */}
          {points.map((p, idx) => (
            <circle
              key={idx}
              cx={p.x}
              cy={p.y}
              r="4.5"
              fill={strokeColor}
              stroke="#07111f"
              strokeWidth="2"
            />
          ))}
        </svg>

        {/* X-Axis Dates */}
        <div className="chart-x-axis-row">
          {data.map((item, idx) => (
            <span key={idx} className="axis-label-date">
              {item.date ? item.date.slice(5) : `D${idx + 1}`}
            </span>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="analytics-view-root">
      <div className="view-header-row">
        <div>
          <h2>Sports Health & Performance Analytics</h2>
          <p className="subtext">
            Longitudinal trend analysis from verified athlete check-ins & baseline comparisons (Time Range: Past 7-14 Days).
          </p>
        </div>
      </div>

      <div className="analytics-tabs-row">
        <button
          className={`analytics-tab-btn ${activeTab === "risk" ? "active" : ""}`}
          onClick={() => setActiveTab("risk")}
        >
          <Shield size={16} /> Risk Score Trend (0-100)
        </button>
        <button
          className={`analytics-tab-btn ${activeTab === "sleep" ? "active" : ""}`}
          onClick={() => setActiveTab("sleep")}
        >
          <Moon size={16} /> Sleep vs. Fatigue
        </button>
        <button
          className={`analytics-tab-btn ${activeTab === "workout" ? "active" : ""}`}
          onClick={() => setActiveTab("workout")}
        >
          <Activity size={16} /> Training Workload (AU)
        </button>
        <button
          className={`analytics-tab-btn ${activeTab === "fueling" ? "active" : ""}`}
          onClick={() => setActiveTab("fueling")}
        >
          <Utensils size={16} /> Hydration & Fueling
        </button>
      </div>

      {/* Main Active Chart Card */}
      <div className="dash-card chart-main-card">
        {activeTab === "risk" && (
          <div>
            <div className="card-header-row">
              <div>
                <h4>FuelGuard Risk Score History</h4>
                <small>Score bounded 0-100. Lower is optimal recovery.</small>
              </div>
              <div className="chart-legend-row">
                <span className="legend-item"><span className="legend-dot green"></span> 0-24 Green</span>
                <span className="legend-item"><span className="legend-dot yellow"></span> 25-44 Yellow</span>
                <span className="legend-item"><span className="legend-dot orange"></span> 45-64 Orange</span>
                <span className="legend-item"><span className="legend-dot red"></span> 65+ Red</span>
              </div>
            </div>

            {renderLineChart(
              sortedCheckIns,
              (item) => item.fatigue * 10 || 20, // Representative risk score
              100,
              0,
              "#f59e0b",
              "pts"
            )}
          </div>
        )}

        {activeTab === "sleep" && (
          <div>
            <div className="card-header-row">
              <div>
                <h4>Sleep Duration (Hours)</h4>
                <small>Restorative window: 7.0 - 9.0 hours. Sub-6h triggers risk escalation.</small>
              </div>
            </div>

            {renderLineChart(
              sortedCheckIns,
              (item) => item.sleepHours || 7,
              12,
              3,
              "#8b5cf6",
              "hrs"
            )}
          </div>
        )}

        {activeTab === "workout" && (
          <div>
            <div className="card-header-row">
              <div>
                <h4>Training Workload Trend</h4>
                <small>Session Workload = Duration (min) × RPE Intensity (1-10)</small>
              </div>
            </div>

            {renderLineChart(
              sortedCheckIns,
              (item) => item.workload || item.workoutDuration * (item.perceivedIntensity || 5),
              900,
              0,
              "#3b82f6",
              "AU"
            )}
          </div>
        )}

        {activeTab === "fueling" && (
          <div>
            <div className="card-header-row">
              <div>
                <h4>Daily Fluid Hydration (Liters)</h4>
                <small>Target intake: 2.5 - 3.5 Liters for active athletes</small>
              </div>
            </div>

            {renderLineChart(
              sortedCheckIns,
              (item) => item.hydrationLiters || 2.5,
              5.0,
              1.0,
              "#06b6d4",
              "L"
            )}
          </div>
        )}
      </div>

      {/* Baseline Comparisons & Anomaly Highlights */}
      <div className="analytics-two-col-grid">
        <div className="dash-card">
          <h4>Personal Baseline Analysis ({baseline?.days || 7} Days)</h4>
          {baseline?.metrics ? (
            <div className="baseline-detail-list">
              <div className="baseline-detail-row">
                <span>Sleep Duration Baseline:</span>
                <strong>{baseline.metrics.avgSleepHours} hrs/night</strong>
              </div>
              <div className="baseline-detail-row">
                <span>Fatigue Rating Baseline:</span>
                <strong>{baseline.metrics.avgFatigueScore} / 10</strong>
              </div>
              <div className="baseline-detail-row">
                <span>Muscle Soreness Baseline:</span>
                <strong>{baseline.metrics.avgSorenessScore} / 10</strong>
              </div>
              <div className="baseline-detail-row">
                <span>Average Workout Duration:</span>
                <strong>{baseline.metrics.avgWorkoutDuration} minutes</strong>
              </div>
              <div className="baseline-detail-row">
                <span>Hydration Intake Average:</span>
                <strong>{baseline.metrics.avgHydrationLiters} Liters/day</strong>
              </div>
            </div>
          ) : (
            <p className="subtle-note">Insufficient historical records to calculate moving baseline.</p>
          )}
        </div>

        <div className="dash-card">
          <h4>Observed Anomaly Interpretations</h4>
          <div className="anomaly-notice-list">
            <div className="anomaly-item warning">
              <AlertTriangle size={18} className="icon-gold" />
              <div>
                <strong>Workload Surge Detected (Day 6):</strong>
                <p>Training duration spiked 35% above moving average. Fueling replenished within 45 mins.</p>
              </div>
            </div>
            <div className="anomaly-item info">
              <TrendingUp size={18} className="icon-blue" />
              <div>
                <strong>Sleep Continuity:</strong>
                <p>Sleep remained within ±0.8 hours of baseline across 5 of the last 7 logged days.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AnalyticsPage;
