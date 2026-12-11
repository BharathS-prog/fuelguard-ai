import React from "react";
import { Shield, AlertTriangle, CheckCircle, HelpCircle, FileText, Info } from "lucide-react";

export function RiskAssessmentPage({ latestRisk, checkIns = [] }) {
  const latestCheckIn = checkIns[0] || {};

  const hasCalibratedData = Boolean(
    latestRisk &&
      (checkIns.length > 0 ||
        latestRisk.score > 0 ||
        (latestRisk.contributingFactors?.length || 0) > 0)
  );

  const score = hasCalibratedData ? latestRisk.score : "--";
  const band = hasCalibratedData ? latestRisk.band : "CALIBRATING";
  const bandName = hasCalibratedData ? latestRisk.bandName : "Baseline Calibration Pending";
  const factors = latestRisk?.contributingFactors || [];
  const missingData = latestRisk?.missingDataFactors || [];
  const recommendations = latestRisk?.recommendations || [];

  return (
    <div className="risk-page-root">
      <div className="view-header-row">
        <div>
          <h2>Explainable Risk Assessment Engine</h2>
          <p className="subtext">
            Transparent, rule-based scoring (0-100) detailing exact mathematical contributions, thresholds, and missing
            data indicators.
          </p>
        </div>
        <div className="engine-version-pill">
          <span>Engine Version: <strong>{latestRisk?.ruleEngineVersion || "1.0.0-PROTOTYPE"}</strong></span>
        </div>
      </div>

      {/* Hero Score Breakdown */}
      <div className="dash-card score-hero-card">
        <div className="score-hero-flex">
          <div className="score-big-display">
            <span className="big-number">{score}</span>
            <span className="out-of">/ 100</span>
          </div>

          <div className="score-hero-details">
            <div className="band-badge-row">
              <span className={`band-large-pill ${band.toLowerCase()}`}>{band} BAND</span>
              <h3>{bandName}</h3>
            </div>
            <p className="band-description-text">
              {latestRisk?.description ||
                "Cumulative score derived from nutritional regularity, training workload surge, and restorative sleep."}
            </p>
          </div>
        </div>

        {/* Bands Scale Legend */}
        <div className="bands-scale-bar-wrap">
          <div className={`band-segment green ${band === "GREEN" ? "active-segment" : ""}`}>
            <span>GREEN (0 - 24)</span>
            <small>Optimal Recovery</small>
          </div>
          <div className={`band-segment yellow ${band === "YELLOW" ? "active-segment" : ""}`}>
            <span>YELLOW (25 - 44)</span>
            <small>Mild Strain</small>
          </div>
          <div className={`band-segment orange ${band === "ORANGE" ? "active-segment" : ""}`}>
            <span>ORANGE (45 - 64)</span>
            <small>Moderate Strain</small>
          </div>
          <div className={`band-segment red ${band === "RED" ? "active-segment" : ""}`}>
            <span>RED (65 - 100)</span>
            <small>High Deficit Risk</small>
          </div>
        </div>
      </div>

      {/* Contributing Factors & Exact Math */}
      <div className="risk-factors-grid">
        <div className="dash-card">
          <div className="card-header-row">
            <h4>Active Contributing Factors ({factors.length})</h4>
            <span className="subtext">Sum of triggered heuristic rules</span>
          </div>

          {factors.length > 0 ? (
            <div className="factor-breakdown-list">
              {factors.map((f, idx) => (
                <div key={idx} className="factor-breakdown-item">
                  <div className="factor-item-top">
                    <span className="factor-badge-category">{f.category}</span>
                    <strong className="factor-points-added">+{f.points} Points</strong>
                  </div>
                  <h4>{f.factor}</h4>
                  <p>{f.description}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="zero-factors-card">
              <CheckCircle size={32} className="icon-green" />
              <p>No penalty rules triggered. All parameters within optimal bounds.</p>
            </div>
          )}
        </div>

        <div className="dash-card">
          <h4>All 8 Demonstrator Rules & Triggers</h4>
          <div className="rules-reference-table-wrap">
            <table className="custom-data-table compact">
              <thead>
                <tr>
                  <th>Rule Definition</th>
                  <th>Weight</th>
                  <th>Status Today</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Two or more skipped meals</td>
                  <td><strong>+15</strong></td>
                  <td>
                    {(latestCheckIn.skippedMeals?.length || 0) >= 2 ? (
                      <span className="tag-danger">TRIGGERED (+15)</span>
                    ) : (
                      <span className="tag-success">Pass (0)</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <td>No post-workout food after hard training</td>
                  <td><strong>+15</strong></td>
                  <td>
                    {!latestCheckIn.postWorkoutFueling && latestCheckIn.perceivedIntensity >= 7 ? (
                      <span className="tag-danger">TRIGGERED (+15)</span>
                    ) : (
                      <span className="tag-success">Pass (0)</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <td>Workout duration &gt;30% above baseline</td>
                  <td><strong>+15</strong></td>
                  <td>
                    {factors.some((f) => f.id === "DURATION_SURGE_30_PCT") ? (
                      <span className="tag-danger">TRIGGERED (+15)</span>
                    ) : (
                      <span className="tag-success">Pass (0)</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <td>Sleep duration below 6.0 hours</td>
                  <td><strong>+10</strong></td>
                  <td>
                    {latestCheckIn.sleepHours < 6 ? (
                      <span className="tag-danger">TRIGGERED (+10)</span>
                    ) : (
                      <span className="tag-success">Pass (0)</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <td>Subjective fatigue rated 7 - 10</td>
                  <td><strong>+10</strong></td>
                  <td>
                    {latestCheckIn.fatigue >= 7 ? (
                      <span className="tag-danger">TRIGGERED (+10)</span>
                    ) : (
                      <span className="tag-success">Pass (0)</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <td>Muscle soreness rated 7 - 10</td>
                  <td><strong>+10</strong></td>
                  <td>
                    {latestCheckIn.soreness >= 7 ? (
                      <span className="tag-danger">TRIGGERED (+10)</span>
                    ) : (
                      <span className="tag-success">Pass (0)</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <td>Performance decline &gt;10% vs baseline</td>
                  <td><strong>+10</strong></td>
                  <td>
                    {latestCheckIn.performanceChange === "declined" ? (
                      <span className="tag-danger">TRIGGERED (+10)</span>
                    ) : (
                      <span className="tag-success">Pass (0)</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <td>Repeated illness or injury reported</td>
                  <td><strong>+10</strong></td>
                  <td>
                    {factors.some((f) => f.id === "REPEATED_ILLNESS_OR_INJURY") ? (
                      <span className="tag-danger">TRIGGERED (+10)</span>
                    ) : (
                      <span className="tag-success">Pass (0)</span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Practical Action Guidance & Disclaimers */}
      <div className="dash-card recommendations-panel">
        <h4>Practical Action Suggestions (Non-Diagnostic)</h4>
        <ul className="action-suggestions-list">
          {recommendations.map((rec, idx) => (
            <li key={idx}>
              <CheckCircle size={16} className="icon-green" />
              <span>{rec}</span>
            </li>
          ))}
        </ul>

        <div className="legal-non-diagnostic-card">
          <Info size={18} className="icon-gold" />
          <p>
            <strong>NON-DIAGNOSTIC NOTICE:</strong> FuelGuard AI risk scores represent observational heuristics
            illustrating training and recovery balance. The system does not claim or screen for RED-S (Relative Energy
            Deficiency in Sport), clinical eating disorders, anemia, hormonal disturbances, or cardiac conditions.
            Always consult a licensed medical doctor or certified sports dietitian for health evaluations.
          </p>
        </div>
      </div>
    </div>
  );
}

export default RiskAssessmentPage;
