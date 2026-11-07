import React, { useState, useEffect, useMemo } from "react";
import { Users, Activity, Award, MessageSquare, Plus, CheckCircle, Shield, AlertTriangle, Search, Filter, Radio, Send, Bell, X } from "lucide-react";
import { api } from "../api/client";

export function CoachDashboardPage({ currentUser }) {
  const [roster, setRoster] = useState([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState(null);
  const [athleteSummary, setAthleteSummary] = useState(null);
  const [newNoteText, setNewNoteText] = useState("");
  const [noteType, setNoteType] = useState("training_adjustment");
  const [loading, setLoading] = useState(false);
  const [submittingNote, setSubmittingNote] = useState(false);
  const [message, setMessage] = useState("");

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState("ALL"); // ALL, RED, ORANGE, YELLOW, GREEN

  // Squad broadcast state
  const [isBroadcastOpen, setIsBroadcastOpen] = useState(false);
  const [broadcastText, setBroadcastText] = useState("");
  const [broadcasting, setBroadcasting] = useState(false);

  const fetchRoster = async () => {
    setLoading(true);
    try {
      const res = await api.getProfessionalRoster();
      if (res.success && res.athletes && res.athletes.length > 0) {
        setRoster(res.athletes);
        setSelectedAthleteId((prev) => (res.athletes.some((a) => a.id === prev) ? prev : res.athletes[0].id));
      } else {
        const fallbackAthlete = {
          id: "demo-athlete-alex",
          name: "Alex Carter [DEMO ATHLETE]",
          sport: "Mid-Distance Track & Field",
          primaryGoal: "High-Intensity Recovery & Fueling Consistency",
          consentGrantedAt: new Date().toISOString(),
          consentScopes: ["training_load", "recovery_trends", "checkin_summaries"],
          latestRisk: { score: 72, band: "ORANGE", bandName: "High Under-Recovery Risk" }
        };
        setRoster([fallbackAthlete]);
        setSelectedAthleteId("demo-athlete-alex");
      }
    } catch (err) {
      console.warn("Failed to fetch coach roster:", err);
      const fallbackAthlete = {
        id: "demo-athlete-alex",
        name: "Alex Carter [DEMO ATHLETE]",
        sport: "Mid-Distance Track & Field",
        primaryGoal: "High-Intensity Recovery & Fueling Consistency",
        consentGrantedAt: new Date().toISOString(),
        consentScopes: ["training_load", "recovery_trends", "checkin_summaries"],
        latestRisk: { score: 72, band: "ORANGE", bandName: "High Under-Recovery Risk" }
      };
      setRoster([fallbackAthlete]);
      setSelectedAthleteId("demo-athlete-alex");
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
        return;
      }
    } catch (err) {
      console.warn("Failed to fetch athlete summary:", err);
    }
    setAthleteSummary({
      success: true,
      athlete: {
        id: "demo-athlete-alex",
        name: "Alex Carter [DEMO ATHLETE]",
        sport: "Mid-Distance Track & Field",
        primaryGoal: "High-Intensity Recovery & Fueling Consistency",
        consentGranted: true,
        consentScopes: ["training_load", "recovery_trends", "checkin_summaries"],
      },
      baseline: {
        hasSufficientHistory: true,
        metrics: { avgSleep: 7.4, avgHydration: 2.8, avgWorkload: 420 },
      },
      checkIns: [
        {
          id: "c-1",
          date: new Date().toISOString().split("T")[0],
          sleepHours: 5.5,
          fatigue: 8,
          soreness: 7,
          hydrationLiters: 2.2,
          skippedMeals: ["Breakfast"],
          workoutDuration: 70,
          perceivedIntensity: 8,
          workload: 560,
          notes: "Heavy legs and sluggish sprints.",
        },
      ],
      notes: [
        {
          id: "n-1",
          authorName: "Coach Sarah Jenkins",
          authorRole: "coach",
          noteType: "training_adjustment",
          timestamp: new Date().toISOString(),
          text: "Observed elevated fatigue in yesterday's session. Reduced interval volume for tomorrow by 25% to facilitate recovery.",
        },
      ],
      riskAssessments: [
        {
          score: 72,
          band: "ORANGE",
          bandName: "High Under-Recovery Risk",
          timestamp: new Date().toISOString(),
          contributingFactors: [
            { factor: "Low Sleep Duration", points: 25, description: "Logged 5.5h (< 6.0h threshold)" },
            { factor: "Multiple Skipped Meals", points: 30, description: "2 meals skipped during high workload" },
          ],
        },
      ],
    });
  };

  useEffect(() => {
    fetchRoster();
  }, [currentUser]);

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
      const res = await api.addProfessionalNote(selectedAthleteId, newNoteText.trim(), noteType);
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

  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastText.trim()) return;

    setBroadcasting(true);
    setMessage("");
    try {
      const res = await api.broadcastGuidance(broadcastText.trim(), "training_adjustment");
      if (res.success) {
        setMessage(`Squad Broadcast Sent: ${res.message}`);
        setBroadcastText("");
        setIsBroadcastOpen(false);
      }
    } catch (err) {
      setMessage(`Failed to broadcast: ${err.message}`);
    } finally {
      setBroadcasting(false);
    }
  };

  // Filtered Roster
  const filteredRoster = useMemo(() => {
    return roster.filter((ath) => {
      const matchesSearch =
        ath.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ath.sport.toLowerCase().includes(searchQuery.toLowerCase());
      
      const band = ath.latestRisk?.band || "GREEN";
      const matchesRisk = riskFilter === "ALL" || band === riskFilter;

      return matchesSearch && matchesRisk;
    });
  }, [roster, searchQuery, riskFilter]);

  // Squad Aggregate Stats
  const squadStats = useMemo(() => {
    const total = roster.length;
    let highRiskCount = 0;
    let totalScore = 0;
    let scoredCount = 0;

    roster.forEach((ath) => {
      if (ath.latestRisk) {
        totalScore += ath.latestRisk.score;
        scoredCount++;
        if (ath.latestRisk.band === "RED" || ath.latestRisk.band === "ORANGE") {
          highRiskCount++;
        }
      }
    });

    const avgScore = scoredCount > 0 ? Math.round(totalScore / scoredCount) : 0;
    return { total, avgScore, highRiskCount };
  }, [roster]);

  return (
    <div className="coach-view-root">
      <div className="view-header-row">
        <div>
          <h2>Coach Performance & Workload Dashboard</h2>
          <p className="subtext">
            Consented athlete roster oversight &bull; Active consent timestamps &bull; Squad-wide workload management
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <button
            type="button"
            className="primary-button small-btn"
            onClick={() => setIsBroadcastOpen(true)}
            title="Dispatch a squad-wide announcement"
          >
            <Radio size={14} /> Broadcast to Squad
          </button>
          <div className="role-tag coach">
            <Award size={14} /> COACHING WORKSPACE
          </div>
        </div>
      </div>

      {message && (
        <div className="auth-alert-box success">
          <CheckCircle size={16} />
          <span>{message}</span>
        </div>
      )}

      {/* Squad Overview Metric Strip */}
      <div className="stats-hero-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "20px" }}>
        <div className="dash-card">
          <span className="card-badge">TOTAL SQUAD ATHLETES</span>
          <h2>{squadStats.total}</h2>
          <small className="subtext">Active Consent Verified</small>
        </div>
        <div className="dash-card">
          <span className="card-badge">SQUAD AVG RISK SCORE</span>
          <h2 style={{ color: squadStats.avgScore >= 50 ? "#ef4444" : squadStats.avgScore >= 25 ? "#f59e0b" : "#10b981" }}>
            {squadStats.avgScore} / 100
          </h2>
          <small className="subtext">Longitudinal Team Index</small>
        </div>
        <div className="dash-card">
          <span className="card-badge">ELEVATED CONCERNS</span>
          <h2 style={{ color: squadStats.highRiskCount > 0 ? "#ef4444" : "#10b981" }}>
            {squadStats.highRiskCount}
          </h2>
          <small className="subtext">Athletes requiring attention</small>
        </div>
      </div>

      {/* Roster & Detail Two-Column Layout */}
      <div className="coach-two-col-layout">
        {/* Left: Consented Athlete Roster */}
        <div className="dash-card coach-roster-card">
          <div className="card-header-row">
            <h4>Consented Athlete Roster ({filteredRoster.length})</h4>
            <span className="subtext">Active Consent</span>
          </div>

          {/* Search & Filter Bar */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "14px" }}>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                placeholder="Search athlete or sport..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px 12px 8px 34px",
                  background: "rgba(15, 23, 42, 0.6)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  borderRadius: "8px",
                  color: "#fff",
                  fontSize: "0.85rem",
                }}
              />
              <Search size={14} style={{ position: "absolute", left: "10px", top: "11px", color: "#94a3b8" }} />
            </div>

            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {["ALL", "RED", "ORANGE", "YELLOW", "GREEN"].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setRiskFilter(f)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "14px",
                    fontSize: "0.75rem",
                    border: "1px solid",
                    borderColor: riskFilter === f ? "#10b981" : "rgba(255, 255, 255, 0.1)",
                    background: riskFilter === f ? "rgba(16, 185, 129, 0.2)" : "transparent",
                    color: riskFilter === f ? "#fff" : "#94a3b8",
                    cursor: "pointer",
                  }}
                >
                  {f === "ALL" ? "All Athletes" : f}
                </button>
              ))}
            </div>
          </div>

          <div className="roster-list">
            {filteredRoster.length === 0 ? (
              <div style={{ padding: "20px", textAlign: "center", color: "#94a3b8", fontSize: "0.85rem" }}>
                No athletes matching current filters.
              </div>
            ) : (
              filteredRoster.map((ath) => {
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
              })
            )}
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
                  <div style={{ marginBottom: "8px", display: "flex", gap: "8px" }}>
                    <select
                      value={noteType}
                      onChange={(e) => setNoteType(e.target.value)}
                      style={{
                        padding: "6px 10px",
                        background: "rgba(15, 23, 42, 0.6)",
                        border: "1px solid rgba(255, 255, 255, 0.15)",
                        borderRadius: "6px",
                        color: "#fff",
                        fontSize: "0.8rem",
                      }}
                    >
                      <option value="training_adjustment">Training Adjustment</option>
                      <option value="nutrition_guidance">Nutrition Guidance</option>
                      <option value="recovery_observation">Recovery Observation</option>
                      <option value="general_feedback">General Feedback</option>
                    </select>
                  </div>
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

      {/* Squad Broadcast Modal */}
      {isBroadcastOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="voice-modal-card" style={{ maxWidth: "520px" }}>
            <div className="modal-header">
              <div className="modal-title-wrap">
                <Radio className="icon-green" size={20} />
                <h3>Squad-Wide Guidance Broadcast</h3>
              </div>
              <button className="modal-close-btn" onClick={() => setIsBroadcastOpen(false)} type="button">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleBroadcast} style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
              <p style={{ margin: 0, fontSize: "0.85rem", color: "#94a3b8" }}>
                This message will be dispatched immediately as an attributed coaching note and notification to all <strong>{roster.length} consented athletes</strong> in your squad.
              </p>

              <div>
                <label style={{ fontSize: "0.85rem", display: "block", marginBottom: "6px", color: "#cbd5e1" }}>
                  Broadcast Announcement:
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="e.g. 'Matchday Fueling Protocol: Ensure +500ml water with sodium before 3 PM kick-off. High carb snack 45 mins prior.'"
                  value={broadcastText}
                  onChange={(e) => setBroadcastText(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px",
                    background: "rgba(15, 23, 42, 0.7)",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    borderRadius: "8px",
                    color: "#fff",
                    fontSize: "0.9rem",
                  }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="secondary-button" onClick={() => setIsBroadcastOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-button" disabled={broadcasting || !broadcastText.trim()}>
                  <Send size={14} />
                  {broadcasting ? "Broadcasting..." : "Dispatch Announcement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default CoachDashboardPage;
