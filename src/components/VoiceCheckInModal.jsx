import React, { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Volume2, CheckCircle2, AlertCircle, RefreshCw, X, Sparkles, Moon, Activity, Flame, Droplets, AlertTriangle } from "lucide-react";
import { api } from "../api/client";

export function VoiceCheckInModal({ isOpen, onClose, onSaveCheckIn }) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [editableFields, setEditableFields] = useState({});
  const [statusMessage, setStatusMessage] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recognitionRef = useRef(null);

  const samplePhrases = [
    "I slept 5 hours, skipped breakfast, trained football for 90 minutes, and my fatigue is 8",
    "7 hours sleep, trained running for 45 mins, effort 8, drank 4 glasses of water, recovery shake after",
    "Feeling sick with fever, no workout today, slept 9 hours",
    "Kalai saapidala, thookam 6 hours, bayangara fatigue",
  ];

  // Initialize Speech Recognition
  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setStatusMessage("Speech Recognition API unavailable in this browser. You can click a sample phrase or type manually.");
      return;
    }

    try {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsListening(true);
        setStatusMessage("Listening... Speak your check-in naturally.");
      };

      recognition.onresult = (event) => {
        let currentTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setTranscript(currentTranscript);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        setStatusMessage(`Microphone note: ${event.error}. You can also type or click sample phrases.`);
      };

      recognition.onend = () => {
        setIsListening(false);
        if (transcript) {
          handleParseTranscript(transcript);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setStatusMessage("Could not access microphone. Please ensure microphone permissions are granted.");
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
    if (transcript) {
      handleParseTranscript(transcript);
    }
  };

  const handleParseTranscript = async (textToParse) => {
    const text = textToParse || transcript;
    if (!text.trim()) return;

    setParsing(true);
    setStatusMessage("Extracting structured sports health parameters...");

    try {
      const res = await api.parseVoice(text);
      if (res.success && res.result) {
        setParsedData(res.result);
        const ext = res.result.extracted || {};
        setEditableFields({
          sleepHours: ext.sleepHours !== undefined ? ext.sleepHours : 7.5,
          activityType: ext.activityType || "Training",
          workoutDuration: ext.workoutDuration !== undefined ? ext.workoutDuration : 60,
          perceivedIntensity: ext.perceivedIntensity !== undefined ? ext.perceivedIntensity : 6,
          fatigue: ext.fatigue !== undefined ? ext.fatigue : 3,
          soreness: ext.soreness !== undefined ? ext.soreness : 3,
          skippedMeals: ext.skippedMeals || [],
          postWorkoutFueling: ext.postWorkoutFueling !== undefined ? ext.postWorkoutFueling : true,
          hydrationLiters: ext.hydrationLiters !== undefined ? ext.hydrationLiters : 2.5,
          hasIllnessOrInjury: ext.hasIllnessOrInjury || false,
          illnessDetails: ext.illnessDetails || "",
          injuryDetails: ext.injuryDetails || "",
        });
        setStatusMessage("Extraction complete! Review and adjust parameters before confirming.");

        if (res.result.spokenSummary) {
          speakSummary(res.result.spokenSummary);
        }
      }
    } catch (err) {
      setStatusMessage(`Parsing note: ${err.message}`);
    } finally {
      setParsing(false);
    }
  };

  const speakSummary = (text) => {
    if ("speechSynthesis" in window && text) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
      }
    }
  };

  const handleFieldChange = (field, value) => {
    setEditableFields((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleConfirmAndSave = () => {
    if (onSaveCheckIn) {
      onSaveCheckIn({
        ...editableFields,
        voiceAssisted: true,
        voiceTranscript: transcript,
      });
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="voice-modal-title">
      <div className="voice-modal-card">
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Sparkles className="icon-gold" size={20} />
            <h3 id="voice-modal-title">Voice-Assisted Daily Check-In</h3>
          </div>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>

        <div className="voice-modal-body">
          {/* Audio Visualizer & Mic Button */}
          <div className="voice-record-stage">
            <button
              className={`mic-pulsing-btn ${isListening ? "listening" : ""}`}
              onClick={isListening ? stopListening : startListening}
              title={isListening ? "Stop Recording" : "Start Voice Input"}
              type="button"
            >
              {isListening ? <MicOff size={32} /> : <Mic size={32} />}
            </button>

            {/* Equalizer Frequency Bars */}
            <div className="audio-visualizer-container" title={isListening ? "Recording audio stream" : "Microphone idle"}>
              {[12, 24, 38, 18, 30, 42, 26, 34, 20, 16, 28, 14].map((h, i) => (
                <div
                  key={i}
                  className={`audio-bar ${isListening ? "active" : ""}`}
                  style={{
                    height: isListening ? `${h}px` : "6px",
                    animationDelay: `${(i % 5) * 0.15}s`,
                  }}
                />
              ))}
            </div>

            <span className="mic-status-label">
              {isListening ? "Listening... Speak your recovery metrics (Click to stop)" : "Click the microphone or choose a sample phrase below"}
            </span>
          </div>

          {/* Quick Click Sample Phrases */}
          <div className="quick-phrases-wrap">
            <span style={{ fontSize: "0.8rem", color: "var(--text-secondary, #94a3b8)", fontWeight: 600 }}>
              Quick Spoken Phrases:
            </span>
            <div className="quick-phrase-chips">
              {samplePhrases.map((phrase, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="phrase-chip"
                  onClick={() => {
                    setTranscript(phrase);
                    handleParseTranscript(phrase);
                  }}
                >
                  "{phrase.slice(0, 40)}..."
                </button>
              ))}
            </div>
          </div>

          {/* Transcript Box */}
          <div className="transcript-box-wrap">
            <label htmlFor="transcript-input" style={{ fontSize: "0.85rem", color: "var(--text-secondary, #94a3b8)", marginBottom: "4px", display: "block" }}>
              Voice Transcript (Spoken or Typed):
            </label>
            <textarea
              id="transcript-input"
              className="transcript-textarea"
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="e.g. 'I slept 5 hours, skipped breakfast, trained football for 90 minutes, and my fatigue is 8'"
            />
            <div className="transcript-actions" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
              <button
                type="button"
                className="secondary-button small-btn"
                onClick={() => handleParseTranscript(transcript)}
                disabled={parsing || !transcript.trim()}
              >
                {parsing ? <RefreshCw className="spin" size={14} /> : <Sparkles size={14} />}
                Extract Parameters
              </button>
              {parsedData?.spokenSummary && (
                <button
                  type="button"
                  className="secondary-button small-btn"
                  onClick={() => speakSummary(parsedData.spokenSummary)}
                  title="Play audio feedback"
                >
                  <Volume2 size={14} className={isSpeaking ? "pulse icon-gold" : ""} />
                  {isSpeaking ? "Speaking..." : "Listen Summary"}
                </button>
              )}
            </div>
          </div>

          {statusMessage && <div className="status-callout" style={{ padding: "8px 12px", background: "rgba(16, 185, 129, 0.1)", borderRadius: "8px", fontSize: "0.85rem", color: "#10b981", border: "1px solid rgba(16, 185, 129, 0.2)" }}>{statusMessage}</div>}

          {/* Structured Confirmation Review Screen */}
          {parsedData && (
            <div className="structured-review-card">
              <div className="review-header">
                <CheckCircle2 size={18} className="icon-green" />
                <h4>Review Extracted Parameters Before Saving</h4>
              </div>

              {/* Extracted Entity Tag Badges */}
              <div className="entity-chips-row">
                {editableFields.sleepHours && (
                  <span className="entity-chip sleep">
                    <Moon size={12} /> Sleep: {editableFields.sleepHours} hrs
                  </span>
                )}
                {editableFields.activityType && (
                  <span className="entity-chip activity">
                    <Activity size={12} /> {editableFields.activityType} ({editableFields.workoutDuration || 60}m)
                  </span>
                )}
                {editableFields.perceivedIntensity && (
                  <span className="entity-chip fatigue">
                    <Flame size={12} /> Intensity: {editableFields.perceivedIntensity}/10
                  </span>
                )}
                {editableFields.hydrationLiters && (
                  <span className="entity-chip hydration">
                    <Droplets size={12} /> Hydration: {editableFields.hydrationLiters}L
                  </span>
                )}
                {editableFields.skippedMeals?.length > 0 && (
                  <span className="entity-chip meals">
                    Skipped: {editableFields.skippedMeals.join(", ")}
                  </span>
                )}
                {editableFields.hasIllnessOrInjury && (
                  <span className="entity-chip illness">
                    <AlertTriangle size={12} /> Reported Sickness / Injury
                  </span>
                )}
              </div>

              {parsedData.ambiguous && parsedData.ambiguous.length > 0 && (
                <div className="ambiguity-warning" style={{ background: "rgba(245, 158, 11, 0.15)", border: "1px solid #f59e0b", padding: "8px 12px", borderRadius: "8px", color: "#fde68a", fontSize: "0.85rem", display: "flex", gap: "8px", alignItems: "center" }}>
                  <AlertCircle size={16} />
                  <span>
                    Ambiguous value detected: {parsedData.ambiguous.map((a) => a.field).join(", ")}. Please verify below.
                  </span>
                </div>
              )}

              <div className="review-grid">
                <div className="field-group">
                  <label>Sleep (Hours):</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="16"
                    value={editableFields.sleepHours || ""}
                    onChange={(e) => handleFieldChange("sleepHours", Number(e.target.value))}
                  />
                </div>

                <div className="field-group">
                  <label>Sport / Activity:</label>
                  <input
                    type="text"
                    value={editableFields.activityType || ""}
                    onChange={(e) => handleFieldChange("activityType", e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label>Duration (Minutes):</label>
                  <input
                    type="number"
                    min="0"
                    max="360"
                    value={editableFields.workoutDuration || ""}
                    onChange={(e) => handleFieldChange("workoutDuration", Number(e.target.value))}
                  />
                </div>

                <div className="field-group">
                  <label>Perceived Intensity (1-10 RPE):</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={editableFields.perceivedIntensity || 6}
                    onChange={(e) => handleFieldChange("perceivedIntensity", Number(e.target.value))}
                  />
                </div>

                <div className="field-group">
                  <label>Fatigue (1-10):</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={editableFields.fatigue || ""}
                    onChange={(e) => handleFieldChange("fatigue", Number(e.target.value))}
                  />
                </div>

                <div className="field-group">
                  <label>Soreness (1-10):</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={editableFields.soreness || ""}
                    onChange={(e) => handleFieldChange("soreness", Number(e.target.value))}
                  />
                </div>

                <div className="field-group">
                  <label>Hydration (Liters):</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    max="10"
                    value={editableFields.hydrationLiters || 2.5}
                    onChange={(e) => handleFieldChange("hydrationLiters", Number(e.target.value))}
                  />
                </div>

                <div className="field-group">
                  <label>Post-Workout Replenishment:</label>
                  <select
                    value={editableFields.postWorkoutFueling ? "yes" : "no"}
                    onChange={(e) => handleFieldChange("postWorkoutFueling", e.target.value === "yes")}
                  >
                    <option value="yes">Yes (Replenished carbs/protein)</option>
                    <option value="no">No (Skipped replenishment)</option>
                  </select>
                </div>

                <div className="field-group full-width">
                  <label>Skipped Meals Logged:</label>
                  <div className="skipped-tags-selector" style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "4px" }}>
                    {["Breakfast", "Lunch", "Dinner", "Snacks"].map((meal) => {
                      const isSelected = editableFields.skippedMeals?.includes(meal);
                      return (
                        <button
                          key={meal}
                          type="button"
                          className={`pill-toggle ${isSelected ? "selected" : ""}`}
                          onClick={() => {
                            const current = editableFields.skippedMeals || [];
                            const updated = isSelected
                              ? current.filter((m) => m !== meal)
                              : [...current, meal];
                            handleFieldChange("skippedMeals", updated);
                          }}
                        >
                          {isSelected ? `✓ ${meal} Skipped` : `+ ${meal}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {editableFields.hasIllnessOrInjury && (
                  <div className="field-group full-width" style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.3)", padding: "10px", borderRadius: "8px" }}>
                    <label style={{ color: "#fca5a5" }}>Illness or Injury Details:</label>
                    <input
                      type="text"
                      value={editableFields.illnessDetails || editableFields.injuryDetails || "Active concern"}
                      onChange={(e) => handleFieldChange("illnessDetails", e.target.value)}
                      placeholder="e.g. Mild fever / hamstring tightness"
                    />
                  </div>
                )}
              </div>

              <div className="modal-actions-footer">
                <button type="button" className="secondary-button" onClick={onClose}>
                  Cancel
                </button>
                <button type="button" className="primary-button confirm-btn" onClick={handleConfirmAndSave}>
                  <CheckCircle2 size={16} />
                  Confirm & Save Check-In
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default VoiceCheckInModal;
