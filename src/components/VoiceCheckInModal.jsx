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
  Utensils,
} from "lucide-react";
import { api } from "../api/client";
import { LANGUAGE_OPTIONS, getLanguageMeta } from "../services/preferencesService";
import {
  getSpeechCapabilities,
  createSpeechRecognizer,
  createVoiceActivityMonitor,
  canRecordAudio,
  startAudioCheckInRecording,
  speakText,
  stopSpeaking,
  unlockAudioPlayback,
  buildDetailedCriticalAlertMessage,
} from "../services/voiceService";

const MEAL_OPTIONS = ["Breakfast", "Lunch", "Dinner", "Snacks"];

function looksLikeCheckInStatement(text = "") {
  return /(slept|sleep|hrs?|hours?|mani|thookam|thoonginen|skip|missed|breakfast|lunch|dinner|saapidala|sapudala|trained|workout|practice|gym|ran|football|cricket|fatigue|sore|pain|rpe|intensity|liters?|litres?|water|hydration|fever|sick|injur|தூங்க|தூக்கம்|உணவு|சாப்பிட|சோர்வு|வலி|பயிற்சி|தண்ணீர்|லிட்டர்)/i.test(
    String(text)
  );
}

function getConversationWelcome(lang) {
  if (lang === "ta") {
    return "வணக்கம்! நான் FuelMate AI. அன்றாட வாழ்க்கை, படிப்பு, கோடிங், சமையல், பயணம், உடல்நலம் அல்லது உங்கள் FuelGuard மீட்பு நிலை — எதைப் பற்றியும் கேளுங்கள்.";
  }
  if (lang === "tanglish") {
    return "Vanakkam! Naan FuelMate AI. Coding, study, everyday questions, illana unga FuelGuard recovery status — edhuvenaalum pesunga illana type pannunga!";
  }
  return "Hi! I am FuelMate AI. Ask me any everyday question — coding, studies, travel, cooking, health, or your recovery status.";
}

function parseMessageAndFollowUps(rawText, existingFollowUps = []) {
  const text = String(rawText || "");
  const followIdx = text.search(/\[{1,2}\s*FOLLOWUPS\b/i);
  if (followIdx === -1) return { bodyText: text, parsedFollowUps: existingFollowUps };
  const bodyText = text.slice(0, followIdx).trim();
  const inner = text
    .slice(followIdx)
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
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={pIdx}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={pIdx} style={{ padding: "1px 4px", borderRadius: "4px", background: "rgba(255,255,255,0.08)", fontSize: "0.9em" }}>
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
        return <div key={idx} style={{ fontWeight: 700, marginTop: "4px", marginBottom: "2px" }}>{renderInlineMarkdown(trimmed.replace(/^#{1,3}\s+/, ""))}</div>;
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
      return <div key={idx} style={{ marginBottom: "2px" }}>{renderInlineMarkdown(trimmed)}</div>;
    });
}

function buildMergedCheckIn(ext = {}, latestCheckIn = null) {
  const base = latestCheckIn || {};
  return {
    sleepHours: ext.sleepHours ?? base.sleepHours ?? 7.5,
    activityType: ext.activityType || base.activityType || "Training",
    workoutDuration: ext.workoutDuration ?? base.workoutDuration ?? 60,
    perceivedIntensity: ext.perceivedIntensity ?? base.perceivedIntensity ?? 6,
    fatigue: ext.fatigue ?? base.fatigue ?? 3,
    soreness: ext.soreness ?? base.soreness ?? 3,
    skippedMeals: Array.isArray(ext.skippedMeals) ? ext.skippedMeals : Array.isArray(base.skippedMeals) ? base.skippedMeals : [],
    skippedMealsCount: ext.skippedMealsCount,
    postWorkoutFueling: ext.postWorkoutFueling !== undefined ? ext.postWorkoutFueling : base.postWorkoutFueling !== undefined ? base.postWorkoutFueling : true,
    hydrationLiters: ext.hydrationLiters ?? base.hydrationLiters ?? 2.5,
    hasIllnessOrInjury: ext.hasIllnessOrInjury !== undefined ? ext.hasIllnessOrInjury : Boolean(base.hasIllnessOrInjury),
    illnessDetails: ext.illnessDetails || base.illnessDetails || "",
    injuryDetails: ext.injuryDetails || base.injuryDetails || "",
  };
}

function formatTimer(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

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
  initialTab = "checkin",
}) {
  const activeLang = preferences.preferredLanguage || "en";
  const [assistantTab, setAssistantTab] = useState(initialTab);
  const [isListening, setIsListening] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [isLoadingTTS, setIsLoadingTTS] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loadingTurnId, setLoadingTurnId] = useState(null);
  const [speakingTurnId, setSpeakingTurnId] = useState(null);
  const [autoListen, setAutoListen] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [capabilities] = useState(() => getSpeechCapabilities());
  const [hasAudioRecorder] = useState(() => canRecordAudio());
  const autoListenRef = useRef(false);
  const assistantTabRef = useRef(initialTab);
  const isOpenRef = useRef(isOpen);
  const languageRef = useRef(activeLang);
  const isSpeakingRef = useRef(false);
  const isLoadingTTSRef = useRef(false);
  const isListeningRef = useRef(false);
  const vadMonitorRef = useRef(null);

  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [conversation, setConversation] = useState([
    { id: "vc-init", role: "assistant", text: getConversationWelcome(activeLang), language: activeLang },
  ]);
  const [savingRemId, setSavingRemId] = useState(null);
  const [savingTurnCheckInId, setSavingTurnCheckInId] = useState(null);

  const [transcript, setTranscript] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [editableFields, setEditableFields] = useState({});
  const [savingCheckIn, setSavingCheckIn] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const convEndRef = useRef(null);
  const wasOpenRef = useRef(false);

  useEffect(() => { autoListenRef.current = autoListen; }, [autoListen]);
  useEffect(() => { assistantTabRef.current = assistantTab; }, [assistantTab]);
  useEffect(() => { isOpenRef.current = isOpen; }, [isOpen]);
  useEffect(() => { isSpeakingRef.current = isSpeaking; }, [isSpeaking]);
  useEffect(() => { isLoadingTTSRef.current = isLoadingTTS; }, [isLoadingTTS]);
  useEffect(() => { isListeningRef.current = isListening; }, [isListening]);
  useEffect(() => {
    languageRef.current = activeLang;
    if (recognitionRef.current) {
      const meta = getLanguageMeta(activeLang);
      recognitionRef.current.lang = meta.speechLang || meta.bcp47 || "en-IN";
    }
  }, [activeLang]);

  useEffect(() => {
    if (!isListening) {
      setRecSeconds(0);
      return;
    }
    const id = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isListening]);

  useEffect(() => {
    setConversation((prev) => {
      if (prev.length === 1 && prev[0].id === "vc-init") {
        return [{ ...prev[0], text: getConversationWelcome(activeLang), language: activeLang }];
      }
      return prev;
    });
  }, [activeLang]);

  const stopActiveAudio = () => {
    stopSpeaking();
    setIsLoadingTTS(false);
    setIsSpeaking(false);
    setLoadingTurnId(null);
    setSpeakingTurnId(null);
    if (vadMonitorRef.current) {
      try { vadMonitorRef.current.stop(); } catch { }
      vadMonitorRef.current = null;
    }
    if (mediaRecorderRef.current) {
      try { mediaRecorderRef.current.cancel?.(); } catch { }
      mediaRecorderRef.current = null;
    }
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch { }
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      assistantTabRef.current = initialTab;
      setAssistantTab(initialTab);
      setLiveTranscript("");
      setStatusMessage("");
      setChatError("");
      setSaveError("");
      setSaveSuccess("");
    }
    wasOpenRef.current = isOpen;

    if (isOpen) {
      unlockAudioPlayback();
      convEndRef.current?.scrollIntoView({ behavior: "smooth" });
    } else {
      stopActiveAudio();
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (isOpen && assistantTab === "conversation") {
      convEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [conversation, isOpen, assistantTab]);

  const proactiveAlert = React.useMemo(() => {
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    if (sensorData?.riskLevel >= 2) {
      return {
        source: "iot",
        title: `Hardware Alert (${sensorData.riskName || `Level ${sensorData.riskLevel}`}) at ${nowTime}`,
        detail: buildDetailedCriticalAlertMessage({ source: "iot", sensorData, language: activeLang }),
      };
    }
    if (latestRisk && (latestRisk.band === "RED" || latestRisk.band === "ORANGE" || latestRisk.score >= 50)) {
      return {
        source: "risk",
        title: `Elevated Recovery Risk (${latestRisk.score}/100 ${latestRisk.band}) at ${nowTime}`,
        detail: buildDetailedCriticalAlertMessage({ source: "risk", latestRisk, latestCheckIn, language: activeLang }),
      };
    }
    if (latestCheckIn && (latestCheckIn.performanceChange === "declined" || latestCheckIn.fatigue >= 8)) {
      return {
        source: "checkin",
        title: `Stability & Fatigue Alert (Fatigue ${latestCheckIn.fatigue}/10) at ${nowTime}`,
        detail:
          activeLang === "ta"
            ? "சோர்வு அதிகமாக உள்ளது. லேசான மீட்பு பயிற்சிக்கு மாறி, நீர்ச்சத்து மற்றும் ஓய்வு எடுத்துக்கொள்ளவும்."
            : "Observed performance decline or high fatigue. Shift to active recovery and hydrate with electrolytes.",
      };
    }
    return null;
  }, [latestRisk, latestCheckIn, sensorData, activeLang]);

  const samplePhrases =
    assistantTab === "conversation"
      ? activeLang === "ta"
        ? ["நாளைக் காலையில் செய்ய எளிமையான காலை உணவு சொல்லு", "Python-ல் API என்றால் என்ன?", "என் recovery நிலை என்ன?"]
        : activeLang === "tanglish"
          ? ["Ennoda recovery score eppadi irukku?", "Ennoda 7-day trend summarize pannunga", "Inniku workout apram enna saapidalam?"]
          : ["Explain Python async/await simply", "Give me a quick 15-minute dinner idea", "How is my recovery looking right now?"]
      : activeLang === "ta"
        ? ["நேற்று 5 மணி நேரம் தூங்கினேன், காலை உணவு சாப்பிடவில்லை, 90 நிமிடம் கால்பந்து, சோர்வு 8", "I slept 6 hours, skipped breakfast, trained football for 90 minutes, fatigue 8"]
        : ["I slept 6 hours, skipped breakfast, trained football for 90 minutes, fatigue 8", "Slept 8 hours, ran 45 minutes moderate intensity, hydration 3 liters, soreness 3"];

  const handleTabSwitch = (nextTab) => {
    if (nextTab === assistantTab) return;
    stopActiveAudio();
    setLiveTranscript("");
    setStatusMessage("");
    setChatError("");
    setSaveError("");
    setSaveSuccess("");
    assistantTabRef.current = nextTab;
    setAssistantTab(nextTab);
  };

  const handleStopSpeaking = () => {
    stopSpeaking();
    setIsLoadingTTS(false);
    setIsSpeaking(false);
    setLoadingTurnId(null);
    setSpeakingTurnId(null);
  };

  const speakResponse = (
    text,
    langOverride,
    allowAutoLoop = false,
    { turnId = null, priority = "normal" } = {}
  ) => {
    const langToUse = langOverride || activeLang;
    if (turnId && (speakingTurnId === turnId || loadingTurnId === turnId)) {
      handleStopSpeaking();
      return;
    }

    unlockAudioPlayback();
    speakText(text, {
      language: langToUse,
      translateTo: priority === "critical" && langToUse !== "en" && langToUse !== "ta" ? langToUse : undefined,
      voiceURI: preferences.ttsVoiceURI,
      rate: preferences.ttsSpeed || 1.0,
      priority,
      onLoading: () => {
        setIsLoadingTTS(true);
        setIsSpeaking(false);
        setLoadingTurnId(turnId);
        setSpeakingTurnId(null);
      },
      onStart: () => {
        setIsLoadingTTS(false);
        setIsSpeaking(true);
        setLoadingTurnId(null);
        setSpeakingTurnId(turnId);
      },
      onEnd: () => {
        setIsLoadingTTS(false);
        setIsSpeaking(false);
        setLoadingTurnId(null);
        setSpeakingTurnId(null);
        if (allowAutoLoop && autoListenRef.current && assistantTabRef.current === "conversation" && capabilities.hasRecognition) {
          setTimeout(() => {
            if (isOpenRef.current && assistantTabRef.current === "conversation") startListening();
          }, 300);
        }
      },
      onError: (msg) => {
        setIsLoadingTTS(false);
        setIsSpeaking(false);
        setLoadingTurnId(null);
        setSpeakingTurnId(null);
        if (msg) setStatusMessage(String(msg));
      },
    });
  };

  const startListening = async () => {
    unlockAudioPlayback();
    if (isSpeaking || isLoadingTTS) handleStopSpeaking();

    if (assistantTabRef.current === "checkin" && canRecordAudio()) {
      try {
        const recorder = await startAudioCheckInRecording();
        if (!isOpenRef.current || assistantTabRef.current !== "checkin") {
          recorder.cancel?.();
          return;
        }
        mediaRecorderRef.current = recorder;
        setIsListening(true);
        setLiveTranscript("Recording audio... click \"Stop & Analyze\" when done.");
        setSaveError("");
        setSaveSuccess("");
        setStatusMessage("Recording... Speak clearly (sleep, meals, workout, fatigue), then click Stop & Analyze.");
        return;
      } catch (err) {
        if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
          setStatusMessage("Microphone permission was denied. Allow mic access in your browser or type below.");
          return;
        }
      }
    }

    const meta = getLanguageMeta(languageRef.current);
    const rec = createSpeechRecognizer({
      lang: meta.speechLang || meta.bcp47 || "en-IN",
      silenceAutoStopMs: assistantTabRef.current === "conversation" ? 1500 : 0,
      onStart: () => {
        setIsListening(true);
        setLiveTranscript("");
        setSaveError("");
        setSaveSuccess("");
        setStatusMessage(`Listening (${meta.nativeName})... Pause briefly to auto-send.`);
      },
      onInterim: (text) => {
        setLiveTranscript(text);
        if (assistantTabRef.current === "conversation") setChatInput(text);
        else setTranscript(text);
      },
      onError: (friendly) => {
        setIsListening(false);
        setStatusMessage(friendly);
      },
      onEnd: (finalText) => {
        setIsListening(false);
        if (finalText) {
          setLiveTranscript(finalText);
          if (assistantTabRef.current === "conversation") handleSendConversation(finalText);
          else {
            setTranscript(finalText);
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

  const stopListening = async () => {
    if (mediaRecorderRef.current) {
      const active = mediaRecorderRef.current;
      mediaRecorderRef.current = null;
      setIsListening(false);
      setParsing(true);
      setSaveError("");
      setSaveSuccess("");
      setStatusMessage("Transcribing & extracting check-in metrics...");
      try {
        const { audioBase64, mimeType } = await active.stop();
        if (!audioBase64) throw new Error("Empty audio recording.");
        const res = await api.parseVoiceAudio({ audioBase64, mimeType, language: activeLang });
        if (res?.success && res.result) {
          if (res.result.transcript) setTranscript(res.result.transcript);
          setParsedData(res.result);
          setEditableFields(buildMergedCheckIn(res.result.extracted || {}, latestCheckIn));
          const count = res.result.recognizedFields?.length || 0;
          setStatusMessage(
            count > 0
              ? `Extracted ${count} field${count > 1 ? "s" : ""}. Review & click "Confirm & Save Check-In".`
              : "No structured metrics detected. Try mentioning sleep, meals, workout, hydration, or fatigue."
          );
          if (res.result.spokenSummary && capabilities.hasSynthesis) {
            speakResponse(res.result.spokenSummary, activeLang, false, { turnId: "checkin-summary" });
          }
        } else {
          setStatusMessage("Could not parse audio recording. Please try again or type below.");
        }
      } catch (err) {
        setStatusMessage(`Audio parse error: ${err.message}`);
      } finally {
        setParsing(false);
      }
      return;
    }

    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch { }
    }
    setIsListening(false);
  };

  const handleSendConversation = async (overrideText) => {
    const text = (overrideText || chatInput).trim();
    if (!text || chatLoading) return;

    unlockAudioPlayback();
    const userTurn = { id: `u-${Date.now()}`, role: "user", text };
    const historyPayload = conversation.filter((c) => c.id !== "vc-init").slice(-8).map((c) => ({ role: c.role, text: c.text }));

    setConversation((prev) => [...prev, userTurn]);
    setChatInput("");
    setChatLoading(true);
    setChatError("");
    setStatusMessage("");

    const requestLang = languageRef.current;
    const checkInPromise = looksLikeCheckInStatement(text) ? api.parseVoice(text, requestLang).catch(() => null) : Promise.resolve(null);

    try {
      const [res, parseRes] = await Promise.all([
        api.chatAI(text, historyPayload, {
          preferredLanguage: requestLang,
          mode: "voice",
          assistantScope: "general",
          clientContext: { latestCheckIn, latestRisk, sensorData },
        }),
        checkInPromise,
      ]);

      const detectedCheckIn = parseRes?.success && parseRes?.result?.recognizedFields?.length > 0 ? parseRes.result : null;

      if (res?.success && res.response) {
        const { bodyText, parsedFollowUps } = parseMessageAndFollowUps(res.response.text, res.response.followUpSuggestions || []);
        const turnId = `a-${Date.now()}`;
        const botTurn = {
          id: turnId,
          role: "assistant",
          text: bodyText,
          spokenText: res.response.spokenText || bodyText,
          language: res.response.language || requestLang,
          provider: res.response.provider,
          isEmergency: res.response.isEmergency,
          pendingAction: res.response.pendingAction || null,
          followUpSuggestions: parsedFollowUps,
          detectedCheckIn,
        };
        setConversation((prev) => [...prev, botTurn]);
        if (capabilities.hasSynthesis) {
          speakResponse(botTurn.spokenText, botTurn.language, true, { turnId });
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

  const handleApplyDetectedCheckIn = async (turnId, detectedResult) => {
    if (!onSaveCheckIn || !detectedResult?.extracted) return;
    setSavingTurnCheckInId(turnId);
    setChatError("");
    try {
      const merged = buildMergedCheckIn(detectedResult.extracted, latestCheckIn);
      await Promise.resolve(onSaveCheckIn({ ...merged, voiceAssisted: true, voiceTranscript: detectedResult.transcript || "" }));
      setConversation((prev) => prev.map((c) => (c.id === turnId ? { ...c, checkInApplied: true } : c)));
      setStatusMessage("Today's check-in updated from your voice message!");
    } catch (err) {
      setChatError(`Could not update check-in: ${err?.message || "Save failed"}`);
    } finally {
      setSavingTurnCheckInId(null);
    }
  };

  const handleConfirmReminder = async (turnId, pendingAction) => {
    setSavingRemId(turnId);
    try {
      const res = await api.createReminder({ title: pendingAction.title, timeLabel: pendingAction.timeLabel, category: pendingAction.category });
      if (res?.success) {
        onReminderCreated?.(res.reminders);
        setConversation((prev) => prev.map((c) => (c.id === turnId ? { ...c, reminderConfirmed: true } : c)));
      }
    } catch (err) {
      setStatusMessage(`Could not save reminder: ${err.message}`);
    } finally {
      setSavingRemId(null);
    }
  };

  const handleParseTranscript = async (textToParse) => {
    const text = (textToParse ?? transcript).trim();
    if (!text) return;

    setParsing(true);
    setSaveError("");
    setSaveSuccess("");
    setStatusMessage("Extracting structured sports health parameters...");

    try {
      const res = await api.parseVoice(text, activeLang);
      if (res?.success && res.result) {
        setParsedData(res.result);
        setEditableFields(buildMergedCheckIn(res.result.extracted || {}, latestCheckIn));
        const count = res.result.recognizedFields?.length || 0;
        setStatusMessage(
          count > 0
            ? `Extracted ${count} field${count > 1 ? "s" : ""}. Review below and click "Confirm & Save Check-In".`
            : "No structured metrics detected. Try saying sleep, meals, workout, hydration, or fatigue."
        );
        if (res.result.spokenSummary && capabilities.hasSynthesis) {
          speakResponse(res.result.spokenSummary, activeLang, false, { turnId: "checkin-summary" });
        }
      } else {
        setStatusMessage("Could not parse spoken status. Please adjust and try again.");
      }
    } catch (err) {
      setStatusMessage(`Parsing note: ${err.message}`);
    } finally {
      setParsing(false);
    }
  };

  const handleFieldChange = (field, value) => setEditableFields((prev) => ({ ...prev, [field]: value }));

  const toggleSkippedMeal = (meal) => {
    setEditableFields((prev) => {
      const current = Array.isArray(prev.skippedMeals) ? prev.skippedMeals : [];
      return { ...prev, skippedMeals: current.includes(meal) ? current.filter((m) => m !== meal) : [...current, meal] };
    });
  };

  const handleConfirmAndSave = async () => {
    if (!onSaveCheckIn || savingCheckIn) return;
    setSavingCheckIn(true);
    setSaveError("");
    setSaveSuccess("");
    try {
      await Promise.resolve(onSaveCheckIn({ ...editableFields, voiceAssisted: true, voiceTranscript: transcript }));
      setSaveSuccess("Check-In updated and recovery risk score refreshed!");
      setTimeout(() => onClose(), 350);
    } catch (err) {
      setSaveError(`Failed to save check-in: ${err?.message || "Please try again."}`);
    } finally {
      setSavingCheckIn(false);
    }
  };

  if (!isOpen) return null;

  const recognizedSet = new Set(parsedData?.recognizedFields || []);
  const canUseMic = assistantTab === "checkin" ? hasAudioRecorder || capabilities.hasRecognition : capabilities.hasRecognition;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="voice-modal-title" onClick={unlockAudioPlayback}>
      <div className="voice-modal-card">
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Sparkles className="icon-blue" size={18} />
            <h3 id="voice-modal-title">FuelMate Voice Check-In & AI Assistant</h3>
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
                  languageRef.current = code;
                  if (recognitionRef.current) {
                    recognitionRef.current.lang = meta.speechLang || meta.bcp47 || "en-IN";
                  }
                  onUpdatePreferences?.({ preferredLanguage: code, voiceRecognitionLang: meta.speechLang || meta.bcp47 });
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

        <div className="voice-mode-tabs" role="tablist" aria-label="Voice assistant mode">
          <button type="button" role="tab" aria-selected={assistantTab === "checkin"} className={`voice-tab-btn ${assistantTab === "checkin" ? "active" : ""}`} onClick={() => handleTabSwitch("checkin")}>
            <CheckCircle2 size={14} /> Structured Voice Check-In
          </button>
          <button type="button" role="tab" aria-selected={assistantTab === "conversation"} className={`voice-tab-btn ${assistantTab === "conversation" ? "active" : ""}`} onClick={() => handleTabSwitch("conversation")}>
            <MessageSquare size={14} /> General Voice Assistant
          </button>
        </div>

        <div className="voice-modal-body">
          <div className="voice-capability-strip">
            <span>
              Speech Input:{" "}
              <strong>
                {assistantTab === "checkin" && hasAudioRecorder ? "Clear Audio (Noise-Suppressed)" : capabilities.hasRecognition ? "Auto-Send on Pause" : "Text Fallback"}
              </strong>
            </span>
            <span>
              Voice Speaker: <strong>Unified Studio Voice</strong>
            </span>
            {assistantTab === "conversation" && (
              <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={autoListen}
                  onChange={async (e) => {
                    const enabled = e.target.checked;
                    setAutoListen(enabled);
                    autoListenRef.current = enabled;
                    if (enabled && capabilities.hasRecognition) {
                      try {
                        if (vadMonitorRef.current) {
                          vadMonitorRef.current.stop();
                          vadMonitorRef.current = null;
                        }
                        vadMonitorRef.current = await createVoiceActivityMonitor({
                          silenceMs: 1500,
                          isPlaybackActive: () => isSpeakingRef.current || isLoadingTTSRef.current,
                          onBargeIn: () => {
                            setIsSpeaking(false);
                            setIsLoadingTTS(false);
                            setSpeakingTurnId(null);
                            setLoadingTurnId(null);
                            setStatusMessage("Barge-in detected — listening...");
                            if (!isListeningRef.current) startListening();
                          },
                          onSpeechStart: () => {
                            if (isOpenRef.current && assistantTabRef.current === "conversation" && !isListeningRef.current && !isSpeakingRef.current) {
                              startListening();
                            }
                          },
                          onSpeechEnd: () => {
                            if (isListeningRef.current) stopListening();
                          },
                        });
                        setStatusMessage("Hands-Free Auto-Listen & Barge-In active.");
                      } catch (err) {
                        setAutoListen(false);
                        autoListenRef.current = false;
                        setStatusMessage(`Hands-Free mic unavailable: ${err?.message || "Permission denied"}`);
                      }
                    } else if (vadMonitorRef.current) {
                      vadMonitorRef.current.stop();
                      vadMonitorRef.current = null;
                      setStatusMessage("Hands-Free Auto-Listen disabled.");
                    }
                  }}
                  disabled={!capabilities.hasRecognition}
                />
                <span>Hands-Free Auto-Listen</span>
              </label>
            )}
          </div>

          <div className="voice-record-stage">
            <div className="mic-controls-cluster">
              <button
                className={`mic-pulsing-btn ${isListening ? "listening" : ""}`}
                onClick={isListening ? stopListening : startListening}
                title={isListening ? "Stop & Analyze" : "Tap to Speak"}
                type="button"
                disabled={parsing || !canUseMic}
              >
                {parsing ? <RefreshCw size={24} className="spin" /> : isListening ? <MicOff size={24} /> : <Mic size={24} />}
              </button>

              {isListening && (
                <button type="button" className="primary-button small-btn" onClick={stopListening}>
                  <Square size={12} /> Stop &amp; Analyze ({formatTimer(recSeconds)})
                </button>
              )}

              {(isSpeaking || isLoadingTTS) && (
                <button type="button" className="secondary-button small-btn" onClick={handleStopSpeaking}>
                  {isLoadingTTS ? <RefreshCw size={12} className="spin" /> : <Square size={12} />}
                  {isLoadingTTS ? "Loading Voice..." : "Stop Speaking"}
                </button>
              )}
            </div>

            <div className="audio-visualizer-container" title={isListening ? "Listening" : "Idle"}>
              {[12, 22, 34, 18, 28, 38, 24, 30, 18, 14, 24, 12].map((h, i) => (
                <div
                  key={i}
                  className={`audio-bar ${isListening || isSpeaking ? "active" : ""}`}
                  style={{ height: isListening || isSpeaking ? `${h}px` : "5px", animationDelay: `${(i % 5) * 0.14}s` }}
                />
              ))}
            </div>

            <span className="mic-status-label">
              {isListening
                ? assistantTab === "checkin"
                  ? `Recording (${formatTimer(recSeconds)}) — Click "Stop & Analyze" when finished.`
                  : `Listening (${formatTimer(recSeconds)}) — Pause briefly to auto-send.`
                : parsing
                  ? "Transcribing & extracting check-in fields..."
                  : isLoadingTTS
                    ? "Preparing studio voice..."
                    : isSpeaking
                      ? "Speaking response... Tap 'Stop Speaking' to interrupt."
                      : assistantTab === "checkin"
                        ? "Speak your sleep, meals, workout, hydration, fatigue, or soreness."
                        : "Ask anything — everyday questions, studies, coding, health, or your status."}
            </span>
          </div>

          {proactiveAlert && (
            <div className="proactive-risk-voice-banner">
              <div>
                <strong><AlertTriangle size={14} /> {proactiveAlert.title}</strong>
                <p>{proactiveAlert.detail}</p>
              </div>
              <button
                type="button"
                className="secondary-button small-btn"
                onClick={() => speakResponse(proactiveAlert.detail, activeLang, false, { turnId: "proactive-alert", priority: "critical" })}
              >
                {loadingTurnId === "proactive-alert" ? (
                  <><RefreshCw size={13} className="spin" /> Loading...</>
                ) : speakingTurnId === "proactive-alert" ? (
                  <><Square size={13} /> Stop</>
                ) : (
                  <><Volume2 size={13} /> Speak Alert</>
                )}
              </button>
            </div>
          )}

          {isListening && (
            <div className="live-transcript-preview">
              <small>Live Speech Preview:</small>
              <span>{liveTranscript || "Listening for speech..."}</span>
            </div>
          )}

          {statusMessage && <div className="voice-status-callout">{statusMessage}</div>}

          <div className="quick-phrases-wrap">
            <span className="subtext" style={{ fontWeight: 600 }}>Try saying or clicking:</span>
            <div className="quick-phrase-chips">
              {samplePhrases.map((phrase, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="phrase-chip"
                  onClick={() => {
                    if (assistantTab === "conversation") handleSendConversation(phrase);
                    else {
                      setTranscript(phrase);
                      handleParseTranscript(phrase);
                    }
                  }}
                >
                  "{phrase.length > 48 ? `${phrase.slice(0, 48)}...` : phrase}"
                </button>
              ))}
            </div>
          </div>

          {assistantTab === "conversation" ? (
            <div className="voice-conversation-panel">
              <div className="voice-conv-history">
                {conversation.map((turn) => {
                  const { bodyText, parsedFollowUps } =
                    turn.role === "assistant"
                      ? parseMessageAndFollowUps(turn.text, turn.followUpSuggestions || [])
                      : { bodyText: turn.text, parsedFollowUps: [] };
                  const isTurnLoading = loadingTurnId === turn.id;
                  const isTurnSpeaking = speakingTurnId === turn.id;
                  return (
                    <div key={turn.id} className={`voice-turn-row ${turn.role}`}>
                      <div className={`voice-turn-bubble ${turn.role} ${turn.isEmergency ? "emergency" : ""}`}>
                        <div>{turn.role === "assistant" ? renderFormattedText(bodyText) : bodyText}</div>

                        {turn.role === "assistant" && (
                          <div className="voice-turn-actions">
                            <button
                              type="button"
                              className="copy-bubble-btn"
                              onClick={() => speakResponse(turn.spokenText || bodyText, turn.language, false, { turnId: turn.id })}
                              title="Play voice response"
                            >
                              {isTurnLoading ? (
                                <><RefreshCw size={12} className="spin" /> Loading...</>
                              ) : isTurnSpeaking ? (
                                <><Square size={12} /> Stop</>
                              ) : (
                                <><Volume2 size={12} /> Listen</>
                              )}
                            </button>
                            {turn.provider && <small>{turn.provider}</small>}
                          </div>
                        )}

                        {turn.detectedCheckIn && (
                          <div className="inline-reminder-confirm-box">
                            <div>
                              <strong>Check-In Status Detected</strong>
                              <small>{turn.detectedCheckIn.recognizedFields.join(", ")}</small>
                            </div>
                            {turn.checkInApplied ? (
                              <span className="status-pill active"><CheckCircle2 size={12} /> Check-In Updated</span>
                            ) : (
                              <button
                                type="button"
                                className="primary-button small-btn"
                                disabled={savingTurnCheckInId === turn.id}
                                onClick={() => handleApplyDetectedCheckIn(turn.id, turn.detectedCheckIn)}
                              >
                                <CheckCircle2 size={12} />
                                {savingTurnCheckInId === turn.id ? "Updating..." : "Update Check-In"}
                              </button>
                            )}
                          </div>
                        )}

                        {turn.pendingAction?.type === "CREATE_REMINDER" && (
                          <div className="inline-reminder-confirm-box">
                            <div>
                              <strong>{turn.pendingAction.title}</strong>
                              <small>{turn.pendingAction.timeLabel}</small>
                            </div>
                            {turn.reminderConfirmed ? (
                              <span className="status-pill active"><CheckCircle2 size={12} /> Reminder Saved</span>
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

                        {turn.pendingAction?.type === "DRAFT_ALERT" && (
                          <div className="inline-reminder-confirm-box">
                            <div>
                              <strong>Draft {turn.pendingAction.recipient || "Coach"} Alert ({turn.pendingAction.severity || "high"})</strong>
                              <small>{turn.pendingAction.summary}</small>
                            </div>
                            <button
                              type="button"
                              className="secondary-button small-btn"
                              onClick={() => navigator.clipboard?.writeText(`[FuelGuard ${String(turn.pendingAction.severity || "high").toUpperCase()}] ${turn.pendingAction.summary || bodyText}`)}
                            >
                              Copy Alert
                            </button>
                          </div>
                        )}

                        {turn.pendingAction?.type === "LOG_CHECKIN" && (
                          <div className="inline-reminder-confirm-box">
                            <div>
                              <strong>Check-In Action Proposed</strong>
                              <small>
                                Sleep: {turn.pendingAction.sleepHours ?? "—"}h • Hydration: {turn.pendingAction.hydrationLiters ?? "—"}L • Fatigue: {turn.pendingAction.fatigue ?? "—"}/10
                              </small>
                            </div>
                            <button
                              type="button"
                              className="primary-button small-btn"
                              disabled={savingTurnCheckInId === turn.id}
                              onClick={() =>
                                handleApplyDetectedCheckIn(turn.id, {
                                  extracted: {
                                    sleepHours: turn.pendingAction.sleepHours ? Number(turn.pendingAction.sleepHours) : undefined,
                                    hydrationLiters: turn.pendingAction.hydrationLiters ? Number(turn.pendingAction.hydrationLiters) : undefined,
                                    workoutDuration: turn.pendingAction.workoutDuration ? Number(turn.pendingAction.workoutDuration) : undefined,
                                    fatigue: turn.pendingAction.fatigue ? Number(turn.pendingAction.fatigue) : undefined,
                                    soreness: turn.pendingAction.soreness ? Number(turn.pendingAction.soreness) : undefined,
                                    activityType: turn.pendingAction.activityType || undefined,
                                  },
                                  transcript: "",
                                })
                              }
                            >
                              <CheckCircle2 size={12} /> Save Check-In
                            </button>
                          </div>
                        )}

                        {parsedFollowUps.length > 0 && (
                          <div className="followup-chips-row">
                            {parsedFollowUps.map((s, idx) => (
                              <button key={idx} type="button" className="followup-chip-btn" onClick={() => handleSendConversation(s)} disabled={chatLoading}>
                                {s}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {chatLoading && (
                  <div className="voice-turn-row assistant">
                    <div className="voice-turn-bubble assistant typing-bubble-3d">
                      <div className="typing-dot-wave"><span></span><span></span><span></span></div>
                      <span className="typing-text">FuelMate AI is thinking...</span>
                    </div>
                  </div>
                )}
                <div ref={convEndRef} />
              </div>

              {chatError && (
                <div className="auth-alert-box error voice-inline-error" role="alert">
                  <AlertCircle size={15} /><span>{chatError}</span>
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
                  placeholder={activeLang === "ta" ? "எந்த கேள்வியும் கேளுங்கள்..." : "Ask anything..."}
                  disabled={chatLoading}
                />
                <button type="submit" className="primary-button small-btn" disabled={chatLoading || !chatInput.trim()}>
                  {chatLoading ? <RefreshCw size={13} className="spin" /> : <Send size={13} />}
                  {chatLoading ? "Sending..." : "Send"}
                </button>
              </form>
            </div>
          ) : (
            <>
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
                  <button type="button" className="secondary-button small-btn" onClick={() => handleParseTranscript(transcript)} disabled={parsing || !transcript.trim()}>
                    {parsing ? <RefreshCw className="spin" size={14} /> : <Sparkles size={14} />}
                    Extract Parameters
                  </button>
                  {parsedData?.spokenSummary && (
                    <button
                      type="button"
                      className="secondary-button small-btn"
                      onClick={() => speakResponse(parsedData.spokenSummary, activeLang, false, { turnId: "checkin-summary" })}
                    >
                      {loadingTurnId === "checkin-summary" ? (
                        <><RefreshCw size={14} className="spin" /> Loading...</>
                      ) : speakingTurnId === "checkin-summary" ? (
                        <><Square size={14} /> Stop</>
                      ) : (
                        <><Volume2 size={14} /> Listen Summary</>
                      )}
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
                    {editableFields.sleepHours !== undefined && (
                      <span className="entity-chip sleep"><Moon size={12} /> Sleep: {editableFields.sleepHours} hrs{recognizedSet.has("sleepHours") ? " ✓" : ""}</span>
                    )}
                    {editableFields.activityType && (
                      <span className="entity-chip activity"><Activity size={12} /> {editableFields.activityType} ({editableFields.workoutDuration ?? 0}m)</span>
                    )}
                    {editableFields.perceivedIntensity !== undefined && (
                      <span className="entity-chip fatigue"><Flame size={12} /> Intensity: {editableFields.perceivedIntensity}/10</span>
                    )}
                    {editableFields.hydrationLiters !== undefined && (
                      <span className="entity-chip hydration"><Droplets size={12} /> Hydration: {editableFields.hydrationLiters}L</span>
                    )}
                    {editableFields.skippedMeals?.length > 0 && (
                      <span className="entity-chip fatigue"><Utensils size={12} /> Skipped: {editableFields.skippedMeals.join(", ")}</span>
                    )}
                    {editableFields.hasIllnessOrInjury && (
                      <span className="entity-chip illness"><AlertTriangle size={12} /> Reported Sickness / Injury</span>
                    )}
                  </div>

                  <div className="review-grid">
                    <div className="field-group">
                      <label>Sleep (Hours):</label>
                      <input type="number" step="0.5" min="0" max="24" value={editableFields.sleepHours ?? ""} onChange={(e) => handleFieldChange("sleepHours", e.target.value === "" ? 0 : Number(e.target.value))} />
                    </div>
                    <div className="field-group">
                      <label>Sport / Activity:</label>
                      <input type="text" value={editableFields.activityType || ""} onChange={(e) => handleFieldChange("activityType", e.target.value)} />
                    </div>
                    <div className="field-group">
                      <label>Duration (Minutes):</label>
                      <input type="number" min="0" max="600" value={editableFields.workoutDuration ?? ""} onChange={(e) => handleFieldChange("workoutDuration", e.target.value === "" ? 0 : Number(e.target.value))} />
                    </div>
                    <div className="field-group">
                      <label>Perceived Intensity (1-10 RPE):</label>
                      <input type="number" min="1" max="10" value={editableFields.perceivedIntensity ?? 6} onChange={(e) => handleFieldChange("perceivedIntensity", Number(e.target.value))} />
                    </div>
                    <div className="field-group">
                      <label>Fatigue (1-10):</label>
                      <input type="number" min="1" max="10" value={editableFields.fatigue ?? 3} onChange={(e) => handleFieldChange("fatigue", Number(e.target.value))} />
                    </div>
                    <div className="field-group">
                      <label>Soreness (1-10):</label>
                      <input type="number" min="1" max="10" value={editableFields.soreness ?? 3} onChange={(e) => handleFieldChange("soreness", Number(e.target.value))} />
                    </div>
                    <div className="field-group">
                      <label>Hydration (Liters):</label>
                      <input type="number" step="0.25" min="0" max="15" value={editableFields.hydrationLiters ?? 0} onChange={(e) => handleFieldChange("hydrationLiters", e.target.value === "" ? 0 : Number(e.target.value))} />
                    </div>
                    <div className="field-group">
                      <label>Post-Workout Replenishment:</label>
                      <select value={editableFields.postWorkoutFueling ? "yes" : "no"} onChange={(e) => handleFieldChange("postWorkoutFueling", e.target.value === "yes")}>
                        <option value="yes">Yes (Replenished carbs/protein)</option>
                        <option value="no">No (Skipped replenishment)</option>
                      </select>
                    </div>
                  </div>

                  <div className="field-group" style={{ marginTop: "10px" }}>
                    <label>Skipped Meals:</label>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "4px" }}>
                      {MEAL_OPTIONS.map((meal) => {
                        const selected = (editableFields.skippedMeals || []).includes(meal);
                        return (
                          <button
                            key={meal}
                            type="button"
                            className={`phrase-chip ${selected ? "active" : ""}`}
                            style={selected ? { background: "rgba(239, 68, 68, 0.22)", borderColor: "rgba(239, 68, 68, 0.7)" } : undefined}
                            onClick={() => toggleSkippedMeal(meal)}
                          >
                            {selected ? `✕ ${meal}` : meal}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {saveError && (
                    <div className="auth-alert-box error" role="alert" style={{ marginTop: "10px" }}>
                      <AlertCircle size={15} /><span>{saveError}</span>
                    </div>
                  )}

                  {saveSuccess && (
                    <div className="voice-status-callout" style={{ marginTop: "10px" }}>
                      <CheckCircle2 size={14} /> {saveSuccess}
                    </div>
                  )}

                  <div className="modal-actions-footer">
                    <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
                    <button type="button" className="primary-button confirm-btn" onClick={handleConfirmAndSave} disabled={savingCheckIn}>
                      {savingCheckIn ? <RefreshCw size={16} className="spin" /> : <CheckCircle2 size={16} />}
                      {savingCheckIn ? "Saving Check-In..." : "Confirm & Save Check-In"}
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