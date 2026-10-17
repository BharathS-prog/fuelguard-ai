import React, { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Volume2, CheckCircle2, AlertCircle, RefreshCw, X, Sparkles } from "lucide-react";
import { api } from "../api/client";

export function VoiceCheckInModal({ isOpen, onClose, onSaveCheckIn }) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [editableFields, setEditableFields] = useState({});
  const [browserSupport, setBrowserSupport] = useState(true);
  const [statusMessage, setStatusMessage] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recognitionRef = useRef(null);

  // Check Web Speech API support
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setBrowserSupport(false);
      setStatusMessage("Speech Recognition is not natively supported in this browser. You can type spoken phrases manually.");
    }
  }, []);

  // Initialize Speech Recognition instance
  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setStatusMessage("Web Speech API unavailable. Please type your check-in phrase.");
      return;
    }

    try {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US"; // Note: en-US, en-IN supported; Tanglish handled via phonetics & keyword parser

      recognition.onstart = () => {
        setIsListening(true);
        setStatusMessage("Listening... Speak your check-in (e.g., 'I slept 5 hours, skipped breakfast, trained football for 90 mins, fatigue 8').");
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
        setStatusMessage(`Microphone error: ${event.error}. You can also type your check-in text manually below.`);
      };

      recognition.onend = () => {
        setIsListening(false);
        if (transcript) {
          handleParseTranscript(transcript);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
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
        setEditableFields({
          sleepHours: res.result.extracted.sleepHours !== undefined ? res.result.extracted.sleepHours : 7.5,
          activityType: res.result.extracted.activityType || "Training",
          workoutDuration: res.result.extracted.workoutDuration !== undefined ? res.result.extracted.workoutDuration : 60,
          perceivedIntensity: 6,
          fatigue: res.result.extracted.fatigue !== undefined ? res.result.extracted.fatigue : 3,
          soreness: res.result.extracted.soreness !== undefined ? res.result.extracted.soreness : 3,
          skippedMeals: res.result.extracted.skippedMeals || [],
          postWorkoutFueling: res.result.extracted.postWorkoutFueling !== undefined ? res.result.extracted.postWorkoutFueling : true,
          hydrationLiters: res.result.extracted.hydrationLiters || 2.5,
        });
        setStatusMessage("Extraction complete! Please review the extracted parameters before saving.");

        // Text-to-speech audio feedback if supported
        speakSummary(res.result.spokenSummary);
      }
    } catch (err) {
      setStatusMessage(`Parsing error: ${err.message}`);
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
          <div className="voice-record-stage">
            <button
              className={`mic-pulsing-btn ${isListening ? "listening" : ""}`}
              onClick={isListening ? stopListening : startListening}
              title={isListening ? "Stop Recording" : "Start Voice Input"}
            >
              {isListening ? <MicOff size={32} /> : <Mic size={32} />}
            </button>
            <span className="mic-status-label">
              {isListening ? "Listening... Click to finish" : "Click microphone to speak your daily check-in"}
            </span>
          </div>

          <div className="transcript-box-wrap">
            <label htmlFor="transcript-input">Voice Transcript (Spoken or Typed):</label>
            <textarea
              id="transcript-input"
              className="transcript-textarea"
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="e.g. 'I slept 5 hours, skipped breakfast, trained football for 90 minutes, and my fatigue is 8'"
            />
            <div className="transcript-actions">
              <button
                className="secondary-btn parse-btn"
                onClick={() => handleParseTranscript(transcript)}
                disabled={parsing || !transcript.trim()}
              >
                {parsing ? <RefreshCw className="spin" size={14} /> : <Sparkles size={14} />}
                Extract Parameters
              </button>
              {parsedData?.spokenSummary && (
                <button
                  className="icon-btn-text"
                  onClick={() => speakSummary(parsedData.spokenSummary)}
                  title="Play spoken audio summary"
                >
                  <Volume2 size={16} className={isSpeaking ? "icon-gold pulse" : ""} />
                  Listen Summary
                </button>
              )}
            </div>
          </div>

          {statusMessage && <div className="status-callout">{statusMessage}</div>}

          {/* Structured Confirmation Review Screen */}
          {parsedData && (
            <div className="structured-review-card">
              <div className="review-header">
                <CheckCircle2 size={18} className="icon-green" />
                <h4>Review Extracted Parameters Before Saving</h4>
              </div>

              {parsedData.ambiguous && parsedData.ambiguous.length > 0 && (
                <div className="ambiguity-warning">
                  <AlertCircle size={16} />
                  <span>
                    Ambiguous value detected for: {parsedData.ambiguous.map((a) => a.field).join(", ")}. Please verify below.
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
                  <div className="skipped-tags-selector">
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
              </div>

              <div className="modal-actions-footer">
                <button className="secondary-button" onClick={onClose}>
                  Cancel
                </button>
                <button className="primary-button confirm-btn" onClick={handleConfirmAndSave}>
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
