import React, { useState, useEffect, useRef } from "react";
import {
  Mic,
  MicOff,
  Volume2,
  Square,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
  Sparkles,
  Moon,
  Activity,
  Flame,
  Droplets,
  AlertTriangle,
  Send,
  MessageSquare,
  BellPlus,
  Globe,
} from "lucide-react";
import { api } from "../api/client";
import { LANGUAGE_OPTIONS, getLanguageMeta } from "../services/preferencesService";
import {
  getSpeechCapabilities,
  createSpeechRecognizer,
  speakText,
  stopSpeaking,
} from "../services/voiceService";

export function VoiceCheckInModal({
  isOpen,
  onClose,
  onSaveCheckIn,
  preferences = {},
  onUpdatePreferences,
  onReminderCreated,
  latestRisk = null,
  latestCheckIn = null,
  sensorData = null,
}) {
  const activeLang = preferences.preferredLanguage || "en";
  const [assistantTab, setAssistantTab] = useState("conversation"); // 'conversation' | 'checkin'
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoListen, setAutoListen] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [capabilities] = useState(() => getSpeechCapabilities());
  const autoListenRef = useRef(false);

  useEffect(() => {
    autoListenRef.current = autoListen;
  }, [autoListen]);

  // Conversational Assistant State
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [conversation, setConversation] = useState([
    {
      id: "vc-init",
      role: "assistant",
      text:
        activeLang === "ta"
          ? "வணக்கம்! உங்கள் தூக்கம், பயிற்சி, உணவு அல்லது மீட்பு நிலை குறித்து பேசுங்கள் அல்லது தட்டச்சு செய்யுங்கள்."
          : "Hi! Tap the microphone or type naturally — tell me how you slept, your upcoming training, or ask for your recovery status.",
      language: activeLang,
    },
  ]);
  const [savingRemId, setSavingRemId] = useState(null);

  // Structured Check-In Parser State
  const [transcript, setTranscript] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [editableFields, setEditableFields] = useState({});

  const recognitionRef = useRef(null);
  const convEndRef = useRef(null);

  const samplePhrases =
    activeLang === "ta"
      ? [
          "நேற்று 5 மணி நேரம் மட்டுமே தூங்கினேன், இன்று கால்பந்து பயிற்சி உள்ளது",
          "என் recovery நிலை என்ன?",
          "பயிற்சிக்குப் பிறகு தண்ணீர் குடிக்க நினைவூட்டு",
        ]
      : [
          "I slept only 5 hours yesterday and I have football practice today",
          "Show my recovery status",
          "Remind me to drink water after training",
          "I slept 6 hours, skipped breakfast, trained football for 90 minutes, fatigue 8",
        ];

  useEffect(() => {
    if (isOpen) {
      convEndRef.current?.scrollIntoView({ behavior: "smooth" });
    } else {
      stopSpeaking();
      setIsSpeaking(false);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      setIsListening(false);
    }
  }, [conversation, isOpen]);

  const speakResponse = (text, langOverride, allowAutoLoop = false) => {
    speakText(text, {
      language: langOverride || activeLang,
      voiceURI: preferences.ttsVoiceURI,
      rate: preferences.ttsSpeed || 1.0,
      onStart: () => setIsSpeaking(true),
      onEnd: () => {
        setIsSpeaking(false);
        if (allowAutoLoop && autoListenRef.current && capabilities.hasRecognition) {
          setTimeout(() => {
            startListening();
          }, 350);
        }
      },
      onError: () => setIsSpeaking(false),
    });
  };

  const handleStopSpeaking = () => {
    stopSpeaking();
    setIsSpeaking(false);
  };

  const proactiveAlert = React.useMemo(() => {
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    if (sensorData?.riskLevel >= 2) {
      return {
        title: `Hardware Instability (${sensorData.riskName}) at ${nowTime}`,
        detail: `Temperature ${sensorData.temperature?.toFixed?.(1) ?? sensorData.temperature}°C, Risk Level ${sensorData.riskLevel}. Stop high-heat exposure, hydrate immediately, and check sensor node.`,
      };
    }
    if (latestRisk && (latestRisk.band === "RED" || latestRisk.band === "ORANGE" || latestRisk.score >= 50)) {
      return {
        title: `Elevated Recovery Risk (${latestRisk.score}/100 ${latestRisk.band}) at ${nowTime}`,
        detail:
          latestRisk.recommendations?.[0] ||
          "Prioritize 8+ hours sleep, replenish post-workout carbs/protein, and reduce acute training load today.",
      };
    }
    if (latestCheckIn && (latestCheckIn.performanceChange === "declined" || latestCheckIn.fatigue >= 8)) {
      return {
        title: `Stability & Fatigue Alert (Fatigue ${latestCheckIn.fatigue}/10) at ${nowTime}`,
        detail: "Observed performance decline or high fatigue. Shift to active recovery (Zone 1) and hydrate with electrolytes.",
      };
    }
    return null;
  }, [latestRisk, latestCheckIn, sensorData]);

  const startListening = () => {
    if (isSpeaking) handleStopSpeaking();

    const meta = getLanguageMeta(activeLang);
    const rec = createSpeechRecognizer({
      lang: preferences.voiceRecognitionLang || (activeLang === "en" ? "en-IN" : meta.bcp47),
      onStart: () => {
        setIsListening(true);
        setLiveTranscript("");
        setStatusMessage(`Listening (${meta.nativeName})... Speak naturally.`);
      },
      onInterim: (text) => {
        setLiveTranscript(text);
        if (assistantTab === "conversation") {
          setChatInput(text);
        } else {
          setTranscript(text);
        }
      },
      onError: (friendly) => {
        setIsListening(false);
        setStatusMessage(friendly);
      },
      onEnd: (finalText) => {
        setIsListening(false);
        if (finalText) {
          setLiveTranscript(finalText);
          if (assistantTab === "conversation") {
            handleSendConversation(finalText);
          } else {
            handleParseTranscript(finalText);
          }
        }
      },
    });

    if (!rec) return;
    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setIsListening(false);
      setStatusMessage("Unable to start microphone. Please type your message below.");
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  };

  const handleSendConversation = async (overrideText) => {
    const text = (overrideText || chatInput).trim();
    if (!text || chatLoading) return;

    const userTurn = {
      id: `u-${Date.now()}`,
      role: "user",
      text,
    };

    const historyPayload = conversation
      .filter((c) => c.id !== "vc-init")
      .slice(-8)
      .map((c) => ({ role: c.role, text: c.text }));

    setConversation((prev) => [...prev, userTurn]);
    setChatInput("");
    setChatLoading(true);
    setChatError("");
    setStatusMessage("");

    try {
      const res = await api.chatAI(text, historyPayload, {
        preferredLanguage: activeLang,
        mode: "voice",
        clientContext: { latestCheckIn, latestRisk, sensorData },
      });
      if (res?.success && res.response) {
        const rawText = String(res.response.text || "");
        const followIdx = rawText.search(/\[{1,2}\s*FOLLOWUPS\b/i);
        const cleanBody = followIdx === -1 ? rawText : rawText.slice(0, followIdx).trim();
        const botTurn = {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: cleanBody,
          spokenText: res.response.spokenText || cleanBody,
          language: res.response.language || activeLang,
          provider: res.response.provider,
          isEmergency: res.response.isEmergency,
          pendingAction: res.response.pendingAction || null,
          followUpSuggestions: res.response.followUpSuggestions || [],
        };
        setConversation((prev) => [...prev, botTurn]);
        if (capabilities.hasSynthesis) {
          speakResponse(botTurn.spokenText, botTurn.language, true);
        }
      } else {
        throw new Error(res?.error || "Gemini AI response unavailable.");
      }
    } catch (err) {
      const msg = err?.message || "Unable to reach FuelMate Gemini AI.";
      const isKeyIssue =
        err?.errorCode === "GEMINI_NOT_CONFIGURED" ||
        err?.errorCode === "GEMINI_AUTH_ERROR" ||
        err?.status === 401 ||
        err?.status === 403;
      const displayErr = isKeyIssue ? `Gemini API Key Error: ${msg}` : msg;
      setChatError(displayErr);
      setStatusMessage(displayErr);
    } finally {
      setChatLoading(false);
    }
  };

  const handleConfirmReminder = async (turnId, pendingAction) => {
    setSavingRemId(turnId);
    try {
      const res = await api.createReminder({
        title: pendingAction.title,
        timeLabel: pendingAction.timeLabel,
        category: pendingAction.category,
      });
      if (res?.success) {
        onReminderCreated?.(res.reminders);
        setConversation((prev) =>
          prev.map((c) => (c.id === turnId ? { ...c, reminderConfirmed: true } : c))
        );
      }
    } catch (err) {
      setStatusMessage(`Could not save reminder: ${err.message}`);
    } finally {
      setSavingRemId(null);
    }
  };

  // Structured Check-In Parser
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
          speakResponse(res.result.spokenSummary, "en");
        }
      }
    } catch (err) {
      setStatusMessage(`Parsing note: ${err.message}`);
    } finally {
      setParsing(false);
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
            <Sparkles className="icon-blue" size={18} />
            <h3 id="voice-modal-title">FuelMate Conversational Voice Assistant</h3>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div className="drawer-lang-select-wrap">
              <Globe size={13} className="icon-blue" />
              <select
                aria-label="Voice assistant language"
                value={activeLang}
                onChange={(e) => {
                  const code = e.target.value;
                  const meta = getLanguageMeta(code);
                  onUpdatePreferences?.({
                    preferredLanguage: code,
                    voiceRecognitionLang: meta.bcp47,
                  });
                }}
                className="drawer-lang-select"
              >
                {LANGUAGE_OPTIONS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} ({l.name})
                  </option>
                ))}
              </select>
            </div>
            <button className="modal-close-btn" onClick={onClose} aria-label="Close dialog">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="voice-mode-tabs">
          <button
            type="button"
            className={`voice-tab-btn ${assistantTab === "conversation" ? "active" : ""}`}
            onClick={() => setAssistantTab("conversation")}
          >
            <MessageSquare size={14} /> Two-Way Voice Assistant
          </button>
          <button
            type="button"
            className={`voice-tab-btn ${assistantTab === "checkin" ? "active" : ""}`}
            onClick={() => setAssistantTab("checkin")}
          >
            <CheckCircle2 size={14} /> Structured Voice Check-In
          </button>
        </div>

        <div className="voice-modal-body">
          {/* Capability & Permission Notice */}
          <div className="voice-capability-strip">
            <span>
              Speech Recognition: <strong>{capabilities.hasRecognition ? "Supported (Tap-to-Speak)" : "Unavailable — Text Fallback Active"}</strong>
            </span>
            <span>
              Voice Playback: <strong>{capabilities.hasSynthesis ? "Supported" : "Text Only"}</strong>
            </span>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={autoListen}
                onChange={(e) => setAutoListen(e.target.checked)}
                disabled={!capabilities.hasRecognition}
              />
              <span>Auto-Listen after speaking</span>
            </label>
          </div>

          {/* Audio Visualizer & Mic Stage */}
          <div className="voice-record-stage">
            <div className="mic-controls-cluster">
              <button
                className={`mic-pulsing-btn ${isListening ? "listening" : ""}`}
                onClick={isListening ? stopListening : startListening}
                title={isListening ? "Stop Recording" : "Tap to Speak"}
                type="button"
                disabled={!capabilities.hasRecognition}
              >
                {isListening ? <MicOff size={24} /> : <Mic size={24} />}
              </button>

              {isSpeaking && (
                <button
                  type="button"
                  className="secondary-button small-btn"
                  onClick={handleStopSpeaking}
                  title="Stop / interrupt assistant speech"
                >
                  <Square size={12} /> Stop Speaking
                </button>
              )}
            </div>

            <div className="audio-visualizer-container" title={isListening ? "Listening" : "Idle"}>
              {[12, 22, 34, 18, 28, 38, 24, 30, 18, 14, 24, 12].map((h, i) => (
                <div
                  key={i}
                  className={`audio-bar ${isListening || isSpeaking ? "active" : ""}`}
                  style={{
                    height: isListening || isSpeaking ? `${h}px` : "5px",
                    animationDelay: `${(i % 5) * 0.14}s`,
                  }}
                />
              ))}
            </div>

            <span className="mic-status-label">
              {isListening
                ? "Listening... Tap microphone again to finish."
                : isSpeaking
                ? "Speaking response... Tap 'Stop Speaking' to interrupt."
                : "User-initiated tap-to-speak (no always-on background recording)."}
            </span>
          </div>

          {proactiveAlert && (
            <div className="proactive-risk-voice-banner">
              <div>
                <strong>
                  <AlertTriangle size={14} /> {proactiveAlert.title}
                </strong>
                <p>{proactiveAlert.detail}</p>
              </div>
              {capabilities.hasSynthesis && (
                <button
                  type="button"
                  className="secondary-button small-btn"
                  onClick={() => speakResponse(`${proactiveAlert.title}. ${proactiveAlert.detail}`, activeLang)}
                >
                  <Volume2 size={13} /> Speak Alert
                </button>
              )}
            </div>
          )}

          {isListening && (
            <div className="live-transcript-preview">
              <small>Live Speech Preview:</small>
              <span>{liveTranscript || "Listening for speech..."}</span>
            </div>
          )}

          {statusMessage && <div className="voice-status-callout">{statusMessage}</div>}

          {/* Quick Sample Phrases */}
          <div className="quick-phrases-wrap">
            <span className="subtext" style={{ fontWeight: 600 }}>Try saying or clicking:</span>
            <div className="quick-phrase-chips">
              {samplePhrases.map((phrase, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="phrase-chip"
                  onClick={() => {
                    if (assistantTab === "conversation") {
                      handleSendConversation(phrase);
                    } else {
                      setTranscript(phrase);
                      handleParseTranscript(phrase);
                    }
                  }}
                >
                  "{phrase.length > 44 ? `${phrase.slice(0, 44)}...` : phrase}"
                </button>
              ))}
            </div>
          </div>

          {assistantTab === "conversation" ? (
            <div className="voice-conversation-panel">
              <div className="voice-conv-history">
                {conversation.map((turn) => (
                  <div key={turn.id} className={`voice-turn-row ${turn.role}`}>
                    <div className={`voice-turn-bubble ${turn.role} ${turn.isEmergency ? "emergency" : ""}`}>
                      <div style={{ whiteSpace: "pre-wrap" }}>{turn.text}</div>

                      {turn.role === "assistant" && capabilities.hasSynthesis && (
                        <div className="voice-turn-actions">
                          <button
                            type="button"
                            className="copy-bubble-btn"
                            onClick={() => speakResponse(turn.text, turn.language)}
                            title="Replay voice response"
                          >
                            <Volume2 size={12} /> Listen
                          </button>
                          {turn.provider && <small>{turn.provider}</small>}
                        </div>
                      )}

                      {turn.pendingAction?.type === "CREATE_REMINDER" && (
                        <div className="inline-reminder-confirm-box">
                          <div>
                            <strong>{turn.pendingAction.title}</strong>
                            <small>{turn.pendingAction.timeLabel}</small>
                          </div>
                          {turn.reminderConfirmed ? (
                            <span className="status-pill active">
                              <CheckCircle2 size={12} /> Reminder Saved
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="primary-button small-btn"
                              disabled={savingRemId === turn.id}
                              onClick={() => handleConfirmReminder(turn.id, turn.pendingAction)}
                            >
                              <BellPlus size={12} />
                              {savingRemId === turn.id ? "Saving..." : "Confirm Reminder"}
                            </button>
                          )}
                        </div>
                      )}

                      {turn.followUpSuggestions?.length > 0 && (
                        <div className="followup-chips-row">
                          {turn.followUpSuggestions.map((s, idx) => (
                            <button
                              key={idx}
                              type="button"
                              className="followup-chip-btn"
                              onClick={() => handleSendConversation(s)}
                              disabled={chatLoading}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="voice-turn-row assistant">
                    <div className="voice-turn-bubble assistant typing-bubble-3d">
                      <div className="typing-dot-wave">
                        <span></span>
                        <span></span>
                        <span></span>
                      </div>
                      <span className="typing-text">FuelMate AI is thinking...</span>
                    </div>
                  </div>
                )}
                <div ref={convEndRef} />
              </div>

              {chatError && (
                <div className="auth-alert-box error voice-inline-error" role="alert">
                  <AlertCircle size={15} />
                  <span>{chatError}</span>
                </div>
              )}

              <form
                className="voice-conv-input-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendConversation();
                }}
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Type or speak your question in your preferred language..."
                  disabled={chatLoading}
                />
                <button
                  type="submit"
                  className="primary-button small-btn"
                  disabled={chatLoading || !chatInput.trim()}
                >
                  {chatLoading ? <RefreshCw size={13} className="spin" /> : <Send size={13} />}
                  {chatLoading ? "Sending..." : "Send"}
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Transcript Box for Structured Check-In */}
              <div className="transcript-box-wrap">
                <label htmlFor="transcript-input" style={{ marginBottom: "4px", display: "block" }}>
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
                <div className="transcript-actions" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px", gap: "8px", flexWrap: "wrap" }}>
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
                      onClick={() => speakResponse(parsedData.spokenSummary, "en")}
                    >
                      <Volume2 size={14} />
                      Listen Summary
                    </button>
                  )}
                </div>
              </div>

              {parsedData && (
                <div className="structured-review-card">
                  <div className="review-header">
                    <CheckCircle2 size={18} className="icon-green" />
                    <h4>Review Extracted Parameters Before Saving</h4>
                  </div>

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
                    {editableFields.hasIllnessOrInjury && (
                      <span className="entity-chip illness">
                        <AlertTriangle size={12} /> Reported Sickness / Injury
                      </span>
                    )}
                  </div>

                  {parsedData.ambiguous && parsedData.ambiguous.length > 0 && (
                    <div className="ambiguity-warning">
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default VoiceCheckInModal;
