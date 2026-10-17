import React, { useState, useEffect } from "react";
import { Users, Activity, Award, MessageSquare, Plus, CheckCircle, Shield, AlertTriangle } from "lucide-react";
import { api } from "../api/client";

export function CoachDashboardPage({ currentUser }) {
  const [roster, setRoster] = useState([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState(null);
  const [athleteSummary, setAthleteSummary] = useState(null);
  const [newNoteText, setNewNoteText] = useState("");
  const [loading, setLoading] = useState(false);
  const [submittingNote, setSubmittingNote] = useState(false);
  const [message, setMessage] = useState("");

  const fetchRoster = async () => {
    setLoading(true);
    try {
      const res = await api.getProfessionalRoster();
      if (res.success && res.athletes) {
        setRoster(res.athletes);
        if (res.athletes.length > 0 && !selectedAthleteId) {
          setSelectedAthleteId(res.athletes[0].id);
        }
      }
    } catch (err) {
      console.warn("Failed to fetch coach roster:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAthleteSummary = async (athleteId) => {
    if (!athleteId) return;
    try {
      const res = await api.getAthleteSummary(athleteId);
      if (res.success) {
        setAthleteSummary(res);
      }
    } catch (err) {
      console.warn("Failed to fetch athlete summary:", err);
    }
  };

  useEffect(() => {
    fetchRoster();
  }, []);

  useEffect(() => {
    if (selectedAthleteId) {
      fetchAthleteSummary(selectedAthleteId);
    }
  }, [selectedAthleteId]);

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNoteText.trim() || !selectedAthleteId) return;

    setSubmittingNote(true);
    setMessage("");
    try {
      const res = await api.addProfessionalNote(selectedAthleteId, newNoteText.trim(), "training_adjustment");
      if (res.success) {
        setMessage("Coaching note logged and dispatched to athlete.");
        setNewNoteText("");
        fetchAthleteSummary(selectedAthleteId);
      }
    } catch (err) {
      setMessage(`Failed to add note: ${err.message}`);
    } finally {
      setSubmittingNote(false);
    }
  };

  return (
    <div className="coach-view-root">
      <div className="view-header-row">
        <div>
          <h2>Coach Performance & Workload Dashboard</h2>
          <p className="subtext">
            Consented athlete roster oversight &bull; Active consent timestamps &bull; Attributed training adjustments
          </p>
        </div>
        <div className="role-tag coach">
          <Award size={14} /> COACHING WORKSPACE
        </div>
      </div>

      {message && (
        <div className="auth-alert-box success">
          <CheckCircle size={16} />
          <span>{message}</span>
        </div>
      )}

      {/* Roster & Detail Two-Column Layout */}
      <div className="coach-two-col-layout">
        {/* Left: Consented Athlete Roster */}
        <div className="dash-card coach-roster-card">
          <div className="card-header-row">
            <h4>Consented Athlete Roster ({roster.length})</h4>
            <span className="subtext">Active Consent Enforced</span>
          </div>

          <div className="roster-list">
            {roster.map((ath) => {
              const isSelected = selectedAthleteId === ath.id;
              const risk = ath.latestRisk;
              return (
                <div
                  key={ath.id}
                  className={`roster-athlete-item ${isSelected ? "selected" : ""}`}
                  onClick={() => setSelectedAthleteId(ath.id)}
                >
                  <div className="roster-athlete-avatar">
                    {ath.name.charAt(0)}
                  </div>
                  <div className="roster-athlete-info">
                    <strong>{ath.name}</strong>
                    <small>{ath.sport}</small>
                    <div className="roster-meta-tags">
                      <span className="scope-tag">
                        Scopes: {ath.consentScopes?.join(", ") || "General"}
                      </span>
                    </div>
                  </div>
                  {risk && (
                    <div className="roster-risk-badge">
                      <span className={`status-pill ${risk.band === "RED" ? "danger" : risk.band === "ORANGE" ? "warning" : "active"}`}>
                        {risk.score} / 100 ({risk.band})
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Athlete Detailed Summary & Coaching Notes */}
        <div className="dash-card coach-detail-card">
          {athleteSummary ? (
            <div>
              <div className="card-header-row">
                <div>
                  <h3>{athleteSummary.athlete.name} &mdash; Workload & Recovery</h3>
                  <small>Primary Goal: {athleteSummary.athlete.primaryGoal}</small>
                </div>
                <div className="consent-verified-badge">
                  <Shield size={14} className="icon-green" />
                  <span>CONSENT ACTIVE</span>
                </div>
              </div>

              {/* Baseline Summary */}
              {athleteSummary.baseline?.metrics && (
                <div className="coach-baseline-metrics-row">
                  <div className="mini-stat-box">
                    <span>Avg Duration</span>
                    <strong>{athleteSummary.baseline.metrics.avgWorkoutDuration} min</strong>
                  </div>
                  <div className="mini-stat-box">
                    <span>Avg Workload</span>
                    <strong>{athleteSummary.baseline.metrics.avgWorkload} AU</strong>
                  </div>
                  <div className="mini-stat-box">
                    <span>Avg Sleep</span>
                    <strong>{athleteSummary.baseline.metrics.avgSleepHours} hrs</strong>
                  </div>
                  <div className="mini-stat-box">
                    <span>Avg Fatigue</span>
                    <strong>{athleteSummary.baseline.metrics.avgFatigueScore} / 10</strong>
                  </div>
                </div>
              )}

              {/* Attributed Coaching Note Form */}
              <div className="coaching-note-section">
                <h4>Author Coaching Observation / Training Adjustment</h4>
                <form onSubmit={handleAddNote} className="note-form">
                  <textarea
                    rows={3}
                    placeholder="Enter attributed training feedback, deload suggestion, or workload adjustment..."
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    required
                  />
                  <button
                    type="submit"
                    className="primary-button small-btn"
                    disabled={submittingNote || !newNoteText.trim()}
                  >
                    <Plus size={14} />
                    {submittingNote ? "Logging..." : "Log Attributed Coaching Note"}
                  </button>
                </form>
              </div>

              {/* Previous Attributed Notes */}
              <div className="existing-notes-list">
                <h4>Previous Professional Notes ({athleteSummary.notes?.length || 0})</h4>
                {athleteSummary.notes?.map((n) => (
                  <div key={n.id} className="note-history-card">
                    <div className="note-meta-row">
                      <strong>{n.authorName} ({n.authorRole})</strong>
                      <small>{new Date(n.timestamp).toLocaleDateString()}</small>
                    </div>
                    <p>{n.text}</p>
                    <span className="note-type-pill">{n.noteType}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="empty-selection-placeholder">
              <p>Select an athlete from the roster to review workload and author notes.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CoachDashboardPage;
