import React, { useState } from "react";
import {
  Activity,
  Mic,
  Moon,
  Droplets,
  Utensils,
  AlertTriangle,
  CheckCircle2,
  Save,
  HelpCircle,
  ShieldAlert,
} from "lucide-react";
import { api } from "../api/client";

export function CheckInPage({ onCheckInSaved, onOpenVoice, existingCheckIn = null }) {
  const [date, setDate] = useState(
    existingCheckIn?.date || new Date().toISOString().split("T")[0]
  );
  const [activityType, setActivityType] = useState(
    existingCheckIn?.activityType || "Football Training"
  );
  const [workoutDuration, setWorkoutDuration] = useState(
    existingCheckIn?.workoutDuration !== undefined ? existingCheckIn.workoutDuration : 75
  );
  const [perceivedIntensity, setPerceivedIntensity] = useState(
    existingCheckIn?.perceivedIntensity !== undefined ? existingCheckIn.perceivedIntensity : 7
  );
  const [skippedMeals, setSkippedMeals] = useState(existingCheckIn?.skippedMeals || []);
  const [mealRegularity, setMealRegularity] = useState(
    existingCheckIn?.mealRegularity || "regular"
  );
  const [postWorkoutFueling, setPostWorkoutFueling] = useState(
    existingCheckIn?.postWorkoutFueling !== undefined ? existingCheckIn.postWorkoutFueling : true
  );
  const [postWorkoutFoodDescription, setPostWorkoutFoodDescription] = useState(
    existingCheckIn?.postWorkoutFoodDescription || ""
  );
  const [hydrationLiters, setHydrationLiters] = useState(
    existingCheckIn?.hydrationLiters !== undefined ? existingCheckIn.hydrationLiters : 2.5
  );
  const [sleepHours, setSleepHours] = useState(
    existingCheckIn?.sleepHours !== undefined ? existingCheckIn.sleepHours : 7.0
  );
  const [sleepQuality, setSleepQuality] = useState(
    existingCheckIn?.sleepQuality !== undefined ? existingCheckIn.sleepQuality : 7
  );
  const [fatigue, setFatigue] = useState(
    existingCheckIn?.fatigue !== undefined ? existingCheckIn.fatigue : 4
  );
  const [soreness, setSoreness] = useState(
    existingCheckIn?.soreness !== undefined ? existingCheckIn.soreness : 4
  );
  const [energyLevel, setEnergyLevel] = useState(
    existingCheckIn?.energyLevel !== undefined ? existingCheckIn.energyLevel : 7
  );
  const [performanceChange, setPerformanceChange] = useState(
    existingCheckIn?.performanceChange || "stable"
  );
  const [symptoms, setSymptoms] = useState(existingCheckIn?.symptoms || []);
  const [notes, setNotes] = useState(existingCheckIn?.notes || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const calculatedWorkload = workoutDuration * perceivedIntensity;

  const toggleSkippedMeal = (meal) => {
    setSkippedMeals((prev) =>
      prev.includes(meal) ? prev.filter((m) => m !== meal) : [...prev, meal]
    );
  };

  const toggleSymptom = (sym) => {
    setSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const hasRedFlagSymptom = symptoms.some((s) =>
    ["chest pain", "fainting", "severe shortness of breath", "acute confusion"].includes(s)
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    const payload = {
      date,
      activityType,
      workoutDuration: Number(workoutDuration),
      perceivedIntensity: Number(perceivedIntensity),
      workload: calculatedWorkload,
      skippedMeals,
      mealRegularity,
      postWorkoutFueling,
      postWorkoutFoodDescription,
      hydrationLiters: Number(hydrationLiters),
      sleepHours: Number(sleepHours),
      sleepQuality: Number(sleepQuality),
      fatigue: Number(fatigue),
      soreness: Number(soreness),
      energyLevel: Number(energyLevel),
      performanceChange,
      symptoms,
      notes,
    };

    try {
      let res;
      if (existingCheckIn?.id) {
        res = await api.updateCheckIn(existingCheckIn.id, payload);
      } else {
        res = await api.createCheckIn(payload);
      }

      if (res.success) {
        setSuccess("Daily check-in recorded successfully! Risk assessment updated.");
        if (onCheckInSaved) {
          onCheckInSaved(res.checkIn, res.riskAssessment);
        }
      }
    } catch (err) {
      setError(err.message || "Failed to save daily check-in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="checkin-view-root">
      <div className="checkin-container">
        <div className="checkin-header-row">
          <div>
            <h2>Daily Athlete Check-In</h2>
            <p className="subtext">
              Log your training, fueling cadence, sleep architecture, and subjective recovery.
            </p>
          </div>
          <button type="button" className="secondary-button voice-btn" onClick={onOpenVoice}>
            <Mic size={16} className="icon-gold" />
            Use Voice Assistant
          </button>
        </div>

        {error && (
          <div className="auth-alert-box error">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="auth-alert-box success">
            <CheckCircle2 size={16} />
            <span>{success}</span>
          </div>
        )}

        {hasRedFlagSymptom && (
          <div className="red-flag-live-warning">
            <ShieldAlert size={20} className="icon-red" />
            <div>
              <strong>Acute Symptom Selected:</strong>
              <p>
                Reporting chest pain, fainting, or severe shortness of breath triggers an emergency medical override.
                Seek immediate clinical care (112 / 911).
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="checkin-form">
          {/* Section 1: Workout & Training Load */}
          <div className="checkin-card-section">
            <div className="section-title-wrap">
              <Activity size={20} className="icon-blue" />
              <h3>1. Training Session & Workload</h3>
            </div>

            <div className="form-grid-2col">
              <div className="form-field-group">
                <label>Date of Activity</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>

              <div className="form-field-group">
                <label>Activity / Sport</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Football Scrimmage, Track Intervals, Gym"
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2col">
              <div className="form-field-group">
                <label>
                  Duration: <strong>{workoutDuration} mins</strong>
                </label>
                <input
                  type="range"
                  min="0"
                  max="240"
                  step="5"
                  value={workoutDuration}
                  onChange={(e) => setWorkoutDuration(Number(e.target.value))}
                />
              </div>

              <div className="form-field-group">
                <label>
                  Perceived Intensity (RPE 1-10): <strong>{perceivedIntensity} / 10</strong>
                </label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={perceivedIntensity}
                  onChange={(e) => setPerceivedIntensity(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="workload-computed-pill">
              <span>Calculated Acute Workload:</span>
              <strong>{calculatedWorkload} Arbitrary Units</strong>
              <small>(Duration {workoutDuration}m × RPE {perceivedIntensity})</small>
            </div>
          </div>

          {/* Section 2: Nutrition & Hydration Cadence */}
          <div className="checkin-card-section">
            <div className="section-title-wrap">
              <Utensils size={20} className="icon-gold" />
              <h3>2. Fueling Cadence & Hydration</h3>
            </div>

            <div className="form-field-group">
              <label>Skipped Meals (Tap all that apply):</label>
              <div className="pills-selection-grid">
                {["Breakfast", "Lunch", "Dinner", "Snacks"].map((meal) => {
                  const isSelected = skippedMeals.includes(meal);
                  return (
                    <button
                      key={meal}
                      type="button"
                      className={`pill-toggle ${isSelected ? "selected danger" : ""}`}
                      onClick={() => toggleSkippedMeal(meal)}
                    >
                      {isSelected ? `✕ ${meal} Skipped` : `+ ${meal}`}
                    </button>
                  );
                })}
              </div>
              <small className="field-hint">
                Rule note: Skipping 2 or more meals adds +15 to recovery risk due to energy deficit.
              </small>
            </div>

            <div className="form-grid-2col">
              <div className="form-field-group">
                <label>Overall Meal Regularity</label>
                <select value={mealRegularity} onChange={(e) => setMealRegularity(e.target.value)}>
                  <option value="regular">Regular (Consistent 3-4h meal timing)</option>
                  <option value="irregular">Irregular (Delayed or compressed eating window)</option>
                  <option value="erratic">Erratic (Unpredictable timing / prolonged fasts)</option>
                </select>
              </div>

              <div className="form-field-group">
                <label>Post-Workout Nutrition Window (within 60 mins)</label>
                <div className="radio-pills-row">
                  <button
                    type="button"
                    className={`pill-toggle ${postWorkoutFueling ? "selected" : ""}`}
                    onClick={() => setPostWorkoutFueling(true)}
                  >
                    Yes (Carbs + Protein consumed)
                  </button>
                  <button
                    type="button"
                    className={`pill-toggle ${!postWorkoutFueling ? "selected danger" : ""}`}
                    onClick={() => setPostWorkoutFueling(false)}
                  >
                    No (Missed post-workout food)
                  </button>
                </div>
              </div>
            </div>

            <div className="form-field-group">
              <label>
                Fluid Intake Today: <strong>{hydrationLiters} Liters</strong>
              </label>
              <input
                type="range"
                min="0.5"
                max="6.0"
                step="0.1"
                value={hydrationLiters}
                onChange={(e) => setHydrationLiters(Number(e.target.value))}
              />
            </div>
          </div>

          {/* Section 3: Sleep Architecture & Fatigue */}
          <div className="checkin-card-section">
            <div className="section-title-wrap">
              <Moon size={20} className="icon-purple" />
              <h3>3. Sleep, Fatigue & Muscle Soreness</h3>
            </div>

            <div className="form-grid-2col">
              <div className="form-field-group">
                <label>
                  Sleep Duration: <strong>{sleepHours} Hours</strong>
                </label>
                <input
                  type="range"
                  min="3.0"
                  max="12.0"
                  step="0.5"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                />
                <small className="field-hint">Rule note: Sleep below 6.0h adds +10 to recovery risk.</small>
              </div>

              <div className="form-field-group">
                <label>
                  Subjective Sleep Quality: <strong>{sleepQuality} / 10</strong>
                </label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={sleepQuality}
                  onChange={(e) => setSleepQuality(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="form-grid-2col">
              <div className="form-field-group">
                <label>
                  Fatigue Level: <strong>{fatigue} / 10</strong>
                </label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={fatigue}
                  onChange={(e) => setFatigue(Number(e.target.value))}
                />
                <small className="field-hint">Rating 7-10 adds +10 to recovery risk.</small>
              </div>

              <div className="form-field-group">
                <label>
                  Muscle Soreness: <strong>{soreness} / 10</strong>
                </label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={soreness}
                  onChange={(e) => setSoreness(Number(e.target.value))}
                />
                <small className="field-hint">Rating 7-10 adds +10 to recovery risk.</small>
              </div>
            </div>
          </div>

          {/* Section 4: Performance & Symptoms */}
          <div className="checkin-card-section">
            <div className="section-title-wrap">
              <AlertTriangle size={20} className="icon-gold" />
              <h3>4. Symptoms & Performance Observations</h3>
            </div>

            <div className="form-field-group">
              <label>Observed Performance Relative to Baseline</label>
              <select value={performanceChange} onChange={(e) => setPerformanceChange(e.target.value)}>
                <option value="improved">Improved (High power output / sustained pace)</option>
                <option value="stable">Stable (Matched expected baseline)</option>
                <option value="declined">Declined &gt;10% (Struggled with standard intensities)</option>
              </select>
            </div>

            <div className="form-field-group">
              <label>Reported Symptoms or Sensations:</label>
              <div className="pills-selection-grid">
                {[
                  "heavy legs",
                  "muscle cramps",
                  "headache",
                  "dizziness",
                  "hamstring strain",
                  "joint tightness",
                  "chest pain",
                  "fainting",
                  "severe shortness of breath",
                ].map((s) => {
                  const isSelected = symptoms.includes(s);
                  const isRedFlag = ["chest pain", "fainting", "severe shortness of breath"].includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      className={`pill-toggle ${isSelected ? (isRedFlag ? "emergency-toggle" : "selected") : ""}`}
                      onClick={() => toggleSymptom(s)}
                    >
                      {isSelected ? `✓ ${s}` : `+ ${s}`}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-field-group">
              <label>Athlete Notes / Subjective Context</label>
              <textarea
                rows={2}
                placeholder="Optional notes regarding session, weather conditions, or nutrition..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="checkin-submit-row">
            <button type="submit" className="primary-button save-checkin-btn" disabled={loading}>
              <Save size={18} />
              {loading ? "Evaluating & Saving..." : "Save Daily Check-In & Update Risk"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CheckInPage;
