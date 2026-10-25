import React from "react";
import { Moon, Bed, BatteryCharging, AlertCircle, TrendingDown, CheckCircle2 } from "lucide-react";


export function SleepPage({ checkIns = [], baseline = null, onNavigate }) {
  const latest = checkIns[0] || {};
  const sleepHours = latest.sleepHours || 7.0;
  const sleepQuality = latest.sleepQuality || 7;
  const fatigue = latest.fatigue || 3;
  const soreness = latest.soreness || 3;

  const isSleepDeficit = sleepHours < 6.0;
  const isHighFatigue = fatigue >= 7;
  const isHighSoreness = soreness >= 7;

  return (
    <div className="sleep-view-root">
      <div className="view-header-row">
        <div>
          <h2>Sleep & Neuromuscular Recovery Intelligence</h2>
          <p className="subtext">
            Analyze slow-wave restorative sleep windows, subjective fatigue, and localized muscle soreness.
          </p>
        </div>
        <button className="primary-button" onClick={() => onNavigate("checkin")}>
          + Log Sleep & Recovery
        </button>
      </div>

      <div className="sleep-cards-grid">
        {/* Sleep Duration Card */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">SLEEP DURATION</span>
            <span className={`status-pill ${isSleepDeficit ? "danger pulse" : "active"}`}>
              {isSleepDeficit ? "SUB-6H DEFICIT" : "RESTORATIVE WINDOW"}
            </span>
          </div>

          <div className="sleep-stat-hero">
            <Moon size={40} className={isSleepDeficit ? "icon-red" : "icon-purple"} />
            <div>
              <h3>{sleepHours} Hours</h3>
              <p>Quality Score: <strong>{sleepQuality} / 10</strong></p>
            </div>
          </div>

          <div className="fueling-guidance-box">
            <strong>Rule Engine Threshold:</strong>
            <p>
              Sleep below 6.0 hours adds +10 points to recovery risk. Deep slow-wave sleep is essential for anabolic
              tissue repair and immune function.
            </p>
          </div>
        </div>

        {/* Fatigue Status Card */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">SUBJECTIVE FATIGUE</span>
            <span className={`status-pill ${isHighFatigue ? "danger pulse" : "active"}`}>
              {fatigue} / 10
            </span>
          </div>

          <div className="stat-level-bar-wrap">
            <div
              className={`stat-level-fill ${isHighFatigue ? "danger" : fatigue >= 5 ? "warning" : "good"}`}
              style={{ width: `${(fatigue / 10) * 100}%` }}
            />
          </div>

          <p className="intensity-explanation">
            {isHighFatigue
              ? "Elevated systemic fatigue (7-10) reported (+10 pts risk). Suggests central nervous system strain or cumulative sleep debt."
              : "Fatigue is within manageable athletic tolerance. Maintain regular recovery protocols."}
          </p>

          <div className="fueling-guidance-box">
            <strong>CNS Fatigue Management:</strong>
            <p>
              Consider a low-intensity active recovery protocol or a deload day when fatigue remains &ge;7 for two consecutive days.
            </p>
          </div>
        </div>

        {/* Muscle Soreness Card */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">MUSCLE SORENESS</span>
            <span className={`status-pill ${isHighSoreness ? "danger pulse" : "active"}`}>
              {soreness} / 10
            </span>
          </div>

          <div className="stat-level-bar-wrap">
            <div
              className={`stat-level-fill ${isHighSoreness ? "danger" : soreness >= 5 ? "warning" : "good"}`}
              style={{ width: `${(soreness / 10) * 100}%` }}
            />
          </div>

          <p className="intensity-explanation">
            {isHighSoreness
              ? "Significant localized soreness (7-10) reported (+10 pts risk). Indicates substantial myofibrillar micro-trauma."
              : "Muscle soreness is within normal training adaptation limits."}
          </p>

          <div className="fueling-guidance-box">
            <strong>Tissue Repair Advice:</strong>
            <p>
              Hydrate with adequate sodium/magnesium and consume 25-35g leucine-rich protein before sleep to stimulate overnight muscle protein synthesis.
            </p>
          </div>
        </div>
      </div>

      {/* Sleep & Recovery History */}
      <div className="dash-card history-table-card">
        <div className="card-header-row">
          <h4>Recent 7-Day Sleep & Recovery Log</h4>
        </div>

        <div className="history-table-responsive">
          <table className="custom-data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Sleep Hours</th>
                <th>Sleep Quality</th>
                <th>Fatigue (1-10)</th>
                <th>Soreness (1-10)</th>
                <th>Recovery State</th>
              </tr>
            </thead>
            <tbody>
              {checkIns.map((c) => (
                <tr key={c.id || c.date}>
                  <td><strong>{c.date}</strong></td>
                  <td>
                    <span className={c.sleepHours < 6 ? "text-danger" : ""}>
                      {c.sleepHours} hrs
                    </span>
                  </td>
                  <td>{c.sleepQuality} / 10</td>
                  <td>
                    <span className={c.fatigue >= 7 ? "text-danger" : ""}>{c.fatigue} / 10</span>
                  </td>
                  <td>
                    <span className={c.soreness >= 7 ? "text-danger" : ""}>{c.soreness} / 10</span>
                  </td>
                  <td>
                    <span className={`status-pill ${c.sleepHours < 6 || c.fatigue >= 7 ? "danger" : "active"}`}>
                      {c.sleepHours < 6 || c.fatigue >= 7 ? "High Strain" : "Restorative"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
{/* Recent Sleep Hours Sparkline */}
<div className="sparkline-wrapper">
  <svg viewBox="0 0 200 40" className="inline-sparkline" preserveAspectRatio="none">
    <polyline
      fill="none"
      stroke="#4caf50"
      strokeWidth="2.5"
      points={checkIns.slice(0, 7).map((c, i) => {
        const vals = checkIns.slice(0, 7).map(v => v.sleepHours || 0);
        const max = Math.max(...vals, 1);
        const x = (i / Math.max(vals.length - 1, 1)) * 200;
        const y = 40 - ((c.sleepHours || 0) / max) * 36 - 2;
        return `${x},${y}`;
      }).join(" ")}
    />
  </svg>
</div>
    </div>
  );
}

export default SleepPage;
