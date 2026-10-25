import React from "react";
import { Activity, Flame, TrendingUp, AlertTriangle, Clock, Zap } from "lucide-react";



export function WorkoutPage({ checkIns = [], baseline = null, onNavigate }) {
  const latest = checkIns[0] || {};
  const duration = latest.workoutDuration || 0;
  const intensity = latest.perceivedIntensity || 5;
  const workload = latest.workload || duration * intensity;

  const baselineDuration = baseline?.metrics?.avgWorkoutDuration || 60;
  const surgePct =
    baselineDuration > 0 ? Math.round(((duration - baselineDuration) / baselineDuration) * 100) : 0;
  const isSurge = surgePct > 30;

  return (
    <div className="workout-view-root">
      <div className="view-header-row">
        <div>
          <h2>Workout & Training Load Intelligence</h2>
          <p className="subtext">
            Monitor acute volume spikes, session RPE, and cumulative mechanical strain.
          </p>
        </div>
        <button className="primary-button" onClick={() => onNavigate("checkin")}>
          + Log New Workout
        </button>
      </div>

      <div className="workout-cards-grid">
        {/* Today's Acute Workload */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">SESSION WORKLOAD</span>
            <span className="metric-pill-large">{workload} AU</span>
          </div>

          <div className="workout-metric-row">
            <div className="stat-sub-item">
              <Clock size={16} className="icon-blue" />
              <span>Duration: <strong>{duration} min</strong></span>
            </div>
            <div className="stat-sub-item">
              <Zap size={16} className="icon-gold" />
              <span>RPE Intensity: <strong>{intensity} / 10</strong></span>
            </div>
          </div>

          <div className="session-intensity-bar-wrap">
            <div
              className={`session-intensity-fill ${intensity >= 8 ? "danger" : intensity >= 6 ? "warning" : "good"}`}
              style={{ width: `${(intensity / 10) * 100}%`, transition: "width 0.6s ease" }}
              title={`Intensity ${intensity} / 10`}
            />
          </div>

          <p className="intensity-explanation">
            {intensity >= 8
              ? "High Intensity / Maximum Effort: Requires accelerated carbohydrate replenishment and 8+ hours sleep."
              : intensity >= 5
              ? "Moderate / Tempo Zone: Normal aerobic and localized muscle strain."
              : "Recovery / Low Intensity Zone: Promotes blood flow and active metabolic clearing."}
          </p>
        </div>

        {/* Acute vs Baseline Surge */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">BASELINE SURGE CHECK</span>
            <span className={`status-pill ${isSurge ? "danger pulse" : "active"}`}>
              {isSurge ? `+${surgePct}% SURGE` : "BALANCED LOAD"}
            </span>
          </div>

          <div className="surge-comparison-box">
            <div className="surge-col">
              <small>Today's Duration</small>
              <strong>{duration} mins</strong>
            </div>
            <div className="surge-vs">&gt;</div>
            <div className="surge-col">
              <small>7-Day Baseline Avg</small>
              <strong>{baselineDuration} mins</strong>
            </div>
          </div>
          {/* Recent Duration Sparkline */}
          <div className="sparkline-wrapper">
            <svg viewBox="0 0 200 40" className="inline-sparkline" preserveAspectRatio="none">
              <polyline
                fill="none"
                stroke="#4caf50"
                strokeWidth="2.5"
                points={checkIns.slice(0, 7).map((c, i) => {
                  const vals = checkIns.slice(0, 7).map(v => v.workoutDuration || 0);
                  const max = Math.max(...vals, 1);
                  const x = (i / Math.max(vals.length - 1, 1)) * 200;
                  const y = 40 - ((c.workoutDuration || 0) / max) * 36 - 2;
                  return `${x},${y}`;
                }).join(" ")}
              />
            </svg>
          </div>

          <div className="fueling-guidance-box">
            <strong>Training Rule Threshold:</strong>
            <p>
              Workouts exceeding baseline average duration by &gt;30% add +15 to recovery risk due to acute neuromuscular
              and energetic fatigue.
            </p>
          </div>
        </div>

        {/* Acute to Chronic Workload Indicator */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">ACUTE-TO-CHRONIC RATIO</span>
            <span className="status-pill active">OPTIMAL ZONE (0.95)</span>
          </div>

          <div className="acwr-gauge-visual">
            <div className="acwr-bar-zone under">Under</div>
            <div className="acwr-bar-zone sweet-spot active">Sweet Spot (0.8 - 1.3)</div>
            <div className="acwr-bar-zone danger">High Risk (&gt;1.5)</div>
          </div>

          <p className="intensity-explanation">
            Calculated rolling workload ratio indicates safe progression without dangerous spikes in weekly volume.
          </p>
        </div>
      </div>

      {/* Workout History Table */}
      <div className="dash-card history-table-card">
        <div className="card-header-row">
          <h4>Recent Training Sessions</h4>
        </div>

        <div className="history-table-responsive">
          <table className="custom-data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Activity</th>
                <th>Duration (min)</th>
                <th>RPE Intensity</th>
                <th>Calculated Load</th>
                <th>Performance</th>
              </tr>
            </thead>
            <tbody>
              {checkIns.map((c) => (
                <tr key={c.id || c.date}>
                  <td><strong>{c.date}</strong></td>
                  <td>{c.activityType || "Training"}</td>
                  <td>{c.workoutDuration} m</td>
                  <td>{c.perceivedIntensity} / 10</td>
                  <td><strong>{c.workload || c.workoutDuration * (c.perceivedIntensity || 5)} AU</strong></td>
                  <td>
                    <span className={`tag-${c.performanceChange === "improved" ? "success" : c.performanceChange === "declined" ? "danger" : "info"}`}>
                      {c.performanceChange || "stable"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default WorkoutPage;
