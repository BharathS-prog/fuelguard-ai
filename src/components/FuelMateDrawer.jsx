import React, { useState, useRef, useEffect } from "react";
import {
  Bot,
  Send,
  Sparkles,
  X,
  Trash2,
  ShieldCheck,
  Zap,
  Copy,
  Check,
  Mic,
  MicOff,
  Volume2,
  Square,
  BellPlus,
  Globe,
  RefreshCw,
} from "lucide-react";
import { api } from "../api/client";
import { LANGUAGE_OPTIONS, getLanguageMeta } from "../services/preferencesService";
import {
  createSpeechRecognizer,
  speakText,
  stopSpeaking,
  unlockAudioPlayback,
} from "../services/voiceService";

function getWelcomeMessage(lang) {
  if (lang === "ta") {
    return "வணக்கம்! நான் FuelMate AI. அன்றாட வாழ்க்கை, படிப்பு, கோடிங், சமையல், பயணம், பொது அறிவு, உடல்நலம் அல்லது உங்கள் FuelGuard மீட்பு நிலை — எதுவாக இருந்தாலும் கேட்கலாம்.";
  }
  if (lang === "tanglish") {
    return "Vanakkam! Naan FuelMate AI. Coding, study, everyday questions, illana unga FuelGuard recovery metrics — edhuvenaalum kelunga!";
  }
  return "Hi! I am FuelMate AI. Ask me anything — everyday questions, coding, studies, travel, cooking, health, or your live FuelGuard recovery status.";
}

function getQuickQuestions(lang) {
  if (lang === "ta") {
    return [
      { label: "பொது கேள்வி", query: "Python-ல் API என்றால் என்ன? சுருக்கமாகச் சொல்லு" },
      { label: "Recovery நிலை", query: "என் recovery நிலை என்ன?" },
      { label: "சோர்வு & தூக்கம்", query: "எனக்கு ரொம்ப சோர்வா இருக்கு. தூக்கம் சரியா வரல" },
    ];
  }
  if (lang === "tanglish") {
    return [
      { label: "My Recovery", query: "Ennoda recovery status eppadi irukku?" },
      { label: "7-Day Trends", query: "Ennoda 7-day trend summarize pannunga" },
      { label: "Hydration Tip", query: "Inniku workout apram enna saapidalam?" },
    ];
  }
  return [
    { label: "My Recovery", query: "How is my recovery looking right now?" },
    { label: "Quick Meal Idea", query: "Give me a quick high-protein dinner idea" },
    { label: "Remind Hydration", query: "Remind me to drink water after training" },
  ];
}

function parseMessageAndFollowUps(rawText, existingFollowUps = []) {
  const text = String(rawText || "");
  const followIdx = text.search(/\[{1,2}\s*FOLLOWUPS\b/i);
  if (followIdx === -1) {
    return { bodyText: text, parsedFollowUps: existingFollowUps };
  }
  const bodyText = text.slice(0, followIdx).trim();
  const tail = text.slice(followIdx);
  const inner = tail
    .replace(/^\[{1,2}\s*FOLLOWUPS\s*[:|]?\s*/i, "")
    .replace(/\]{1,2}\s*$/, "")
    .trim();
  const extracted = inner
    ? (inner.includes("|") ? inner.split("|") : inner.split(/\r?\n+/))
      .map((s) => s.replace(/^[-*•\d.)\s]+/, "").trim())
      .filter((s) => s.length > 0 && s.length <= 120)
      .slice(0, 3)
    : [];
  return {
    bodyText,
    parsedFollowUps: existingFollowUps.length > 0 ? existingFollowUps : extracted,
  };
}

function renderInlineMarkdown(line) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, pIdx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={pIdx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={pIdx}
          style={{
            padding: "1px 4px",
            borderRadius: "4px",
            background: "rgba(255,255,255,0.08)",
            fontSize: "0.9em",
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={pIdx}>{part}</span>;
  });
}

function renderFormattedText(text) {
  if (!text) return null;
  return String(text)
    .split("\n")
    .map((rawLine, idx) => {
      const trimmed = rawLine.trim();
      if (!trimmed) return <div key={idx} style={{ height: "6px" }} />;
      if (/^#{1,3}\s+/.test(trimmed)) {
        return (
          <div key={idx} style={{ fontWeight: 700, marginTop: "4px", marginBottom: "2px" }}>
            {renderInlineMarkdown(trimmed.replace(/^#{1,3}\s+/, ""))}
          </div>
        );
      }
      const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
      if (bulletMatch) {
        return (
          <div key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "6px", marginBottom: "2px" }}>
            <span style={{ opacity: 0.85, lineHeight: 1.4 }}>•</span>
            <span style={{ flex: 1 }}>{renderInlineMarkdown(bulletMatch[1])}</span>
          </div>
        );
      }
      return (
        <div key={idx} style={{ marginBottom: "2px" }}>
          {renderInlineMarkdown(trimmed)}
        </div>
      );
    });
}

export function FuelMateDrawer({
  isOpen,
  onClose,
  currentContext = {},
  preferences = {},
  onUpdatePreferences,
  onReminderCreated,
}) {
  const activeLang = preferences.preferredLanguage || "en";
  const [messages, setMessages] = useState([
    {
      id: "welcome-1",
      role: "assistant",
      text: getWelcomeMessage(activeLang),
      language: activeLang,
      provider: "FuelMate AI",
      providerMode: "ready",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [loadingMsgId, setLoadingMsgId] = useState(null);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [micStatus, setMicStatus] = useState("");
  const [savingReminderId, setSavingReminderId] = useState(null);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const languageRef = useRef(activeLang);

  useEffect(() => {
    languageRef.current = activeLang;
    if (recognitionRef.current) {
      const meta = getLanguageMeta(activeLang);
      recognitionRef.current.lang = meta.speechLang || meta.bcp47 || "en-IN";
    }
    setMessages((prev) => {
      if (prev.length === 1 && (prev[0].id === "welcome-1" || prev[0].id === "cleared-welcome")) {
        return [{ ...prev[0], text: getWelcomeMessage(activeLang), language: activeLang }];
      }
      return prev;
    });
  }, [activeLang]);

  const toggleVoiceInput = () => {
    unlockAudioPlayback();
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const langMeta = getLanguageMeta(languageRef.current);
    const rec = createSpeechRecognizer({
      lang: langMeta.speechLang || langMeta.bcp47 || "en-IN",
      silenceAutoStopMs: 0,
      onStart: () => {
        setIsListening(true);
        setMicStatus("");
      },
      onInterim: (text) => setInput(text),
      onError: (friendly) => {
        setIsListening(false);
        setMicStatus(friendly);
      },
      onEnd: (finalText) => {
        setIsListening(false);
        if (finalText) setInput(finalText);
      },
    });

    if (!rec) return;
    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      unlockAudioPlayback();
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    } else {
      stopSpeaking();
      setLoadingMsgId(null);
      setSpeakingMsgId(null);
    }
  }, [messages, isOpen]);

  const handleCopyText = (id, text) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSpeakMessage = (id, text, msgLang) => {
    unlockAudioPlayback();
    if (speakingMsgId === id || loadingMsgId === id) {
      stopSpeaking();
      setLoadingMsgId(null);
      setSpeakingMsgId(null);
      return;
    }
    setMicStatus("");
    speakText(text, {
      language: msgLang || activeLang,
      voiceURI: preferences.ttsVoiceURI,
      rate: preferences.ttsSpeed || 1.0,
      onLoading: () => {
        setLoadingMsgId(id);
        setSpeakingMsgId(null);
      },
      onStart: () => {
        setLoadingMsgId(null);
        setSpeakingMsgId(id);
      },
      onEnd: () => {
        setLoadingMsgId(null);
        setSpeakingMsgId(null);
      },
      onError: (msg) => {
        setLoadingMsgId(null);
        setSpeakingMsgId(null);
        if (msg) setMicStatus(String(msg));
      },
    });
  };

  const handleLanguageChange = (newLang) => {
    const meta = getLanguageMeta(newLang);
    languageRef.current = newLang;
    if (recognitionRef.current) {
      recognitionRef.current.lang = meta.speechLang || meta.bcp47 || "en-IN";
    }
    onUpdatePreferences?.({
      preferredLanguage: newLang,
      voiceRecognitionLang: meta.speechLang || meta.bcp47,
    });
  };

  const handleConfirmReminder = async (msgId, pendingAction) => {
    if (!pendingAction) return;
    setSavingReminderId(msgId);
    try {
      const res = await api.createReminder({
        title: pendingAction.title,
        timeLabel: pendingAction.timeLabel,
        category: pendingAction.category,
      });
      if (res?.success) {
        onReminderCreated?.(res.reminders);
        setMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, reminderConfirmed: true } : m))
        );
      }
    } catch (err) {
      setMicStatus(`Could not save reminder: ${err.message}`);
    } finally {
      setSavingReminderId(null);
    }
  };

  const handleSend = async (textToSend) => {
    const text = textToSend || input;
    if (!text.trim() || loading) return;

    unlockAudioPlayback();

    const userMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const historyPayload = messages
      .filter((m) => m.id !== "welcome-1" && m.id !== "cleared-welcome")
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);
    setMicStatus("");

    const requestLang = languageRef.current;
    try {
      const res = await api.chatAI(text.trim(), historyPayload, {
        preferredLanguage: requestLang,
        mode: "chat",
        assistantScope: "general",
        clientContext: currentContext,
      });
      if (res && res.success && res.response) {
        const { bodyText, parsedFollowUps } = parseMessageAndFollowUps(
          res.response.text,
          res.response.followUpSuggestions || []
        );
        const assistantMessage = {
          id: `resp-${Date.now()}`,
          role: "assistant",
          text: bodyText,
          spokenText: res.response.spokenText || bodyText,
          language: res.response.language || requestLang,
          provider: res.response.provider || "FuelMate AI",
          providerMode: res.response.providerMode || "gemini",
          isEmergency: res.response.isEmergency,
          pendingAction: res.response.pendingAction || null,
          followUpSuggestions: parsedFollowUps,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        throw new Error(res?.error || "Empty response from Gemini AI endpoint.");
      }
    } catch (err) {
      const isKeyIssue =
        err?.errorCode === "GEMINI_NOT_CONFIGURED" ||
        err?.errorCode === "GEMINI_AUTH_ERROR" ||
        err?.status === 401 ||
        err?.status === 403;
      const diagnosticText = isKeyIssue
        ? `⚠️ **Gemini API Key Required:** ${err.message}\n\nPlease configure a valid \`GEMINI_API_KEY\` in \`.env.local\` or \`server/.env\` and restart the server.`
        : `⚠️ **FuelMate AI Notice:** ${err.message}`;

      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: diagnosticText,
          provider: err?.errorCode === "GEMINI_HIGH_TRAFFIC" ? "High Traffic" : "Gemini Diagnostic",
          providerMode: "error",
          isError: true,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = () => {
    stopSpeaking();
    setLoadingMsgId(null);
    setSpeakingMsgId(null);
    setMessages([
      {
        id: "cleared-welcome",
        role: "assistant",
        text: getWelcomeMessage(activeLang),
        language: activeLang,
        provider: "FuelMate AI",
        providerMode: "ready",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
  };

  if (!isOpen) return null;

  const quickQuestions = getQuickQuestions(activeLang);

  return (
    <div
      className="fuelmate-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="FuelMate AI Assistant"
      onClick={onClose}
    >
      <div
        className="fuelmate-drawer-panel"
        onClick={(e) => {
          e.stopPropagation();
          unlockAudioPlayback();
        }}
      >
        <div className="drawer-header-3d compact">
          <div className="drawer-title-group">
            <div className="holographic-orb-avatar compact">
              <div className="orb-core">
                <Bot size={15} className="orb-bot-icon" />
              </div>
              <span className="live-status-pulse"></span>
            </div>
            <div className="title-row-ai">
              <h3>FuelMate AI</h3>
              <span className="ai-badge-pill">LIVE</span>
            </div>
          </div>

          <div className="drawer-header-actions">
            <div className="drawer-lang-select-wrap" title="Preferred response language">
              <Globe size={13} className="icon-blue" />
              <select
                aria-label="FuelMate response language"
                value={activeLang}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="drawer-lang-select"
              >
                {LANGUAGE_OPTIONS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} ({l.name})
                  </option>
                ))}
              </select>
            </div>
            <button
              className="icon-action-btn-3d"
              onClick={handleClearHistory}
              title="Clear conversation history"
              aria-label="Clear chat history"
            >
              <Trash2 size={14} />
            </button>
            <button
              className="icon-action-btn-3d close"
              onClick={onClose}
              title="Close assistant"
              aria-label="Close assistant drawer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="quick-prompts-bar-3d">
          <div className="quick-chips-scroll">
            {quickQuestions.map((item, idx) => (
              <button
                key={idx}
                className="quick-chip-3d"
                onClick={() => handleSend(item.query)}
                disabled={loading}
              >
                <Sparkles size={12} className="chip-sparkle" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="drawer-messages-area-3d">
          {messages.map((m) => {
            const { bodyText, parsedFollowUps } =
              m.role === "assistant"
                ? parseMessageAndFollowUps(m.text, m.followUpSuggestions || [])
                : { bodyText: m.text, parsedFollowUps: [] };
            const isLoadingThis = loadingMsgId === m.id;
            const isSpeakingThis = speakingMsgId === m.id;
            return (
              <div key={m.id} className={`chat-message-row ${m.role}`}>
                {m.role === "assistant" && (
                  <div className="msg-avatar-badge-3d">
                    <Bot size={14} />
                  </div>
                )}
                <div
                  className={`chat-bubble-3d ${m.role} ${m.isEmergency ? "emergency-bubble-3d" : ""} ${m.isError ? "error-bubble-3d" : ""
                    }`}
                >
                  {m.role === "assistant" && (
                    <div className="chat-bubble-meta-3d">
                      <span className="assistant-provider-tag-3d">
                        <Zap size={10} /> {m.provider}
                      </span>
                      <div className="bubble-actions-group">
                        <span className="bubble-time">{m.timestamp}</span>
                        <button
                          type="button"
                          className="copy-bubble-btn"
                          onClick={() => handleSpeakMessage(m.id, m.spokenText || bodyText, m.language)}
                          title={
                            isLoadingThis
                              ? "Preparing voice (click to cancel)"
                              : isSpeakingThis
                                ? "Stop voice playback"
                                : "Listen to response"
                          }
                          aria-label={isLoadingThis ? "Loading voice" : isSpeakingThis ? "Stop speaking" : "Listen"}
                        >
                          {isLoadingThis ? (
                            <RefreshCw size={11} className="spin" />
                          ) : isSpeakingThis ? (
                            <Square size={11} />
                          ) : (
                            <Volume2 size={11} />
                          )}
                        </button>
                        <button
                          type="button"
                          className="copy-bubble-btn"
                          onClick={() => handleCopyText(m.id, bodyText)}
                          title="Copy message"
                          aria-label="Copy message"
                        >
                          {copiedId === m.id ? <Check size={11} className="icon-green" /> : <Copy size={11} />}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="chat-bubble-text-3d">{renderFormattedText(bodyText)}</div>

                  {m.pendingAction?.type === "CREATE_REMINDER" && (
                    <div className="inline-reminder-confirm-box">
                      <div>
                        <strong>{m.pendingAction.title}</strong>
                        <small>{m.pendingAction.timeLabel}</small>
                      </div>
                      {m.reminderConfirmed ? (
                        <span className="status-pill active">
                          <Check size={12} /> Saved
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="primary-button small-btn"
                          disabled={savingReminderId === m.id}
                          onClick={() => handleConfirmReminder(m.id, m.pendingAction)}
                        >
                          <BellPlus size={12} />
                          {savingReminderId === m.id ? "Saving..." : "Confirm Reminder"}
                        </button>
                      )}
                    </div>
                  )}

                  {m.pendingAction?.type === "DRAFT_ALERT" && (
                    <div className="inline-reminder-confirm-box">
                      <div>
                        <strong>Draft {m.pendingAction.recipient || "Coach"} Alert ({m.pendingAction.severity || "high"})</strong>
                        <small>{m.pendingAction.summary}</small>
                      </div>
                      <button
                        type="button"
                        className="secondary-button small-btn"
                        onClick={() => handleCopyText(m.id, `[FuelGuard ${String(m.pendingAction.severity || "high").toUpperCase()}] ${m.pendingAction.summary || bodyText}`)}
                      >
                        <Copy size={12} /> Copy Alert
                      </button>
                    </div>
                  )}

                  {m.pendingAction?.type === "LOG_CHECKIN" && (
                    <div className="inline-reminder-confirm-box">
                      <div>
                        <strong>Check-In Action Proposed</strong>
                        <small>
                          Sleep: {m.pendingAction.sleepHours ?? "—"}h • Hydration: {m.pendingAction.hydrationLiters ?? "—"}L • Fatigue: {m.pendingAction.fatigue ?? "—"}/10
                        </small>
                      </div>
                      <span className="status-pill active">Ready</span>
                    </div>
                  )}

                  {parsedFollowUps.length > 0 && (
                    <div className="followup-chips-row">
                      {parsedFollowUps.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className="followup-chip-btn"
                          onClick={() => handleSend(s)}
                          disabled={loading}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="chat-message-row assistant">
              <div className="msg-avatar-badge-3d">
                <Bot size={14} />
              </div>
              <div className="chat-bubble-3d assistant typing-bubble-3d">
                <div className="typing-dot-wave">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
                <span className="typing-text">FuelMate AI is thinking...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="drawer-input-footer-3d">
          {micStatus && <div className="mic-inline-warning">{micStatus}</div>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="drawer-input-form-3d"
          >
            <input
              type="text"
              placeholder={
                activeLang === "ta"
                  ? "எந்த கேள்வியும் கேளுங்கள் — அன்றாட வாழ்க்கை, படிப்பு, உணவு, தூக்கம் அல்லது recovery..."
                  : "Ask anything — daily life, studies, coding, health, or your recovery..."
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              className="drawer-text-input-3d"
            />
            <button
              type="button"
              className={`drawer-mic-btn-3d ${isListening ? "listening" : ""}`}
              onClick={toggleVoiceInput}
              title={isListening ? "Listening... click to stop" : "Speak query with microphone"}
              disabled={loading}
              aria-label="Voice input"
            >
              {isListening ? <MicOff size={15} /> : <Mic size={15} />}
            </button>
            <button
              type="submit"
              className="drawer-send-btn-3d"
              disabled={loading || !input.trim()}
              aria-label="Send query"
            >
              <Send size={15} />
            </button>
          </form>

          <div className="drawer-disclaimer-row-3d">
            <ShieldCheck size={12} className="icon-emerald" />
            <span>
              General AI assistant + non-diagnostic recovery decision-support (uses your data only when asked).
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FuelMateDrawer;