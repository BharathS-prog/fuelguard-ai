import React from "react";
import { Utensils, Droplets, CheckCircle, AlertCircle, Info, Sparkles, BarChart2 } from "lucide-react";

export function NutritionPage({ checkIns = [], onOpenFuelMate, onNavigate }) {
  const latest = checkIns[0] || {};
  const skippedCount = latest.skippedMeals?.length || 0;
  const postFueling = latest.postWorkoutFueling;
  const hydration = latest.hydrationLiters || 2.5;
  const { carbs = 0, protein = 0, fats = 0 } = latest;

  return (
    <div className="nutrition-view-root">
      <div className="view-header-row">
        <div>
          <h2>Meal Regularity & Hydration Intelligence</h2>
          <p className="subtext">
            Monitor glycogen restoration cadence, post-exercise feeding windows, and fluid balance.
          </p>
        </div>
        <button className="secondary-button" onClick={onOpenFuelMate}>
          <Sparkles size={16} className="icon-gold" />
          Nutrition Q&A with FuelMate
        </button>
      </div>

      <div className="nutrition-cards-grid">
        {/* Meal Regularity Card */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">FUELING CADENCE</span>
            <span className={`status-pill ${skippedCount === 0 ? "active" : "danger"}`}>
              {skippedCount === 0 ? "OPTIMAL" : `${skippedCount} MISSED`}
            </span>
          </div>

          <div className="fueling-status-display">
            <Utensils size={36} className={skippedCount === 0 ? "icon-green" : "icon-red"} />
            <div>
              <h3>{skippedCount === 0 ? "Regular Meal Cadence" : "Irregular Fueling Detected"}</h3>
              <p>
                {skippedCount === 0
                  ? "All daily meals logged consistently. Steady carbohydrate availability supports continuous glycogen replenishment."
                  : `Reported skipping: ${latest.skippedMeals?.join(", ")}. Missing meals during training days elevates energy deficit risk.`}
              </p>
            </div>
          </div>

          <div className="fueling-guidance-box">
            <strong>Sports Nutrition Rule:</strong>
            <p>
              Two or more skipped meals triggers a +15 point risk escalation. Regular 3-4 hour feeding windows preserve
              lean mass and optimize metabolic efficiency.
            </p>
          </div>
        </div>

        {/* Post-Workout Anabolic / Glycogen Window */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">POST-TRAINING RECOVERY</span>
            <span className={`status-pill ${postFueling ? "active" : "danger"}`}>
              {postFueling ? "REPLENISHED" : "MISSED WINDOW"}
            </span>
          </div>

          <div className="fueling-status-display">
            <CheckCircle size={36} className={postFueling ? "icon-green" : "icon-gold"} />
            <div>
              <h3>{postFueling ? "Post-Workout Fueling Logged" : "Replenishment Missed"}</h3>
              <p>
                {postFueling
                  ? `Logged post-workout intake: ${latest.postWorkoutFoodDescription || "Carbohydrates + protein consumed within 60 mins."}`
                  : "No post-workout food logged after high-intensity training. Glycogen synthesis rate is highest in the first 45 minutes post-exercise."}
              </p>
            </div>
          </div>

          <div className="fueling-guidance-box">
            <strong>Optimal Recovery Ratio:</strong>
            <p>
              Combine 0.8–1.2g/kg carbohydrates with 20–35g high-leucine protein within 45–60 minutes of demanding
              sessions.
            </p>
          </div>
        </div>

        {/* Hydration Tracker */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">DAILY FLUID INTAKE</span>
            <span className="metric-pill-large">{hydration} L / 3.0 L</span>
          </div>

          <div className="hydration-progress-bar-wrap">
            <div
              className="hydration-progress-fill"
              style={{ width: `${Math.min(100, (hydration / 3.0) * 100)}%`, transition: "width 0.5s ease" }}
              title={`${Math.round((hydration / 3.0) * 100)}% of target`}
            />
          </div>

          <div className="hydration-meta-row">
            <span>Progress: {Math.round((hydration / 3.0) * 100)}% of target</span>
            <span>Adequacy: {latest.hydrationAdequacy || "Adequate"}</span>
          </div>

          <div className="fueling-guidance-box">
            <strong>Electrolyte Protocol:</strong>
            <p>
              In sessions exceeding 60 minutes or in high ambient temperatures, supplement water with 300-600 mg/hr
              sodium to prevent hyponatremia and cramping.
            </p>
          </div>
        </div>
                  {/* Macro Nutrient Breakdown Card */}
            <div className="dash-card macro-card">
              <div className="card-header-row">
                <span className="card-badge">MACRO NUTRIENTS</span>
              </div>
              <div className="macro-breakdown-grid">
                <div className="macro-item">
                  <BarChart2 size={24} className={carbs > 0 ? "icon-green" : "icon-gray"} />
                  <div className="macro-info">
                    <span className="macro-label">Carbs</span>
                    <strong>{carbs} g</strong>
                  </div>
                </div>
                <div className="macro-item">
                  <BarChart2 size={24} className={protein > 0 ? "icon-green" : "icon-gray"} />
                  <div className="macro-info">
                    <span className="macro-label">Protein</span>
                    <strong>{protein} g</strong>
                  </div>
                </div>
                <div className="macro-item">
                  <BarChart2 size={24} className={fats > 0 ? "icon-green" : "icon-gray"} />
                  <div className="macro-info">
                    <span className="macro-label">Fats</span>
                    <strong>{fats} g</strong>
                  </div>
                </div>
              </div>
              <div className="macro-guidance-box">
                <strong>Typical Targets:</strong> 3–5 g/kg carbs, 1.6–2.2 g/kg protein, 0.8–1 g/kg fats.
              </div>
            </div>
            </div>

      {/* Historical Logging Table */}
      <div className="dash-card history-table-card">
        <div className="card-header-row">
          <h4>Recent 7-Day Fueling & Hydration Log</h4>
          <button className="primary-button small-btn" onClick={() => onNavigate("checkin")}>
            + Log Entry
          </button>
        </div>

        <div className="history-table-responsive">
          <table className="custom-data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Activity</th>
                <th>Skipped Meals</th>
                <th>Post-Workout Fueling</th>
                <th>Hydration (L)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {checkIns.map((c) => (
                <tr key={c.id || c.date}>
                  <td><strong>{c.date}</strong></td>
                  <td>{c.activityType || "General Training"}</td>
                  <td>
                    {c.skippedMeals?.length > 0 ? (
                      <span className="tag-warning">{c.skippedMeals.join(", ")}</span>
                    ) : (
                      <span className="tag-success">None (Regular)</span>
                    )}
                  </td>
                  <td>
                    {c.postWorkoutFueling ? (
                      <span className="tag-success">✓ Yes</span>
                    ) : (
                      <span className="tag-danger">✕ Missed</span>
                    )}
                  </td>
                  <td>{c.hydrationLiters || 2.0} L</td>
                  <td>
                    <span className={`status-pill ${c.skippedMeals?.length > 1 || !c.postWorkoutFueling ? "danger" : "active"}`}>
                      {c.skippedMeals?.length > 1 ? "Energy Strain" : "Optimal"}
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

export default NutritionPage;
