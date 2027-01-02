/**
 * FuelGuard AI - Fast Neural Voice I/O, Noise-Suppressed Audio Recorder & Auto-Stop Speech Recognition
 */
import { api } from "../api/client";
import { getLanguageMeta, isWithinQuietHours } from "./preferencesService";

let currentAudio = null;
let currentAbort = null;
let activePlaybackId = 0;
let audioUnlocked = false;

const clientAudioCache = new Map();
const MAX_CLIENT_CACHE = 30;

const criticalTracker = {
  iot: { active: false, lastSpokenAt: 0 },
  risk: { active: false, lastSpokenAt: 0 },
};
const CRITICAL_COOLDOWN_MS = 60_000;

function detectSpeechLanguage(text = "", fallback = "en") {
  if (fallback === "tanglish") return "tanglish";
  const s = String(text || "");
  if (/[\u0B80-\u0BFF]/.test(s)) return "ta";
  if (/[\u0C00-\u0C7F]/.test(s)) return "te";
  if (/[\u0D00-\u0D7F]/.test(s)) return "ml";
  if (/[\u0C80-\u0CFF]/.test(s)) return "kn";
  if (/[\u0980-\u09FF]/.test(s)) return "bn";
  if (/[\u0900-\u097F]/.test(s)) return fallback === "mr" ? "mr" : "hi";
  return fallback || "en";
}

export function getSpeechCapabilities() {
  const hasRecognition =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const hasBrowserSynthesis =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined";
  const hasNotifications = typeof window !== "undefined" && "Notification" in window;

  return {
    hasRecognition,
    hasSynthesis: true,
    hasBrowserSynthesis,
    hasNotifications,
    hasAudioRecorder: canRecordAudio(),
    notificationPermission: hasNotifications ? window.Notification.permission : "unsupported",
  };
}

export function canRecordAudio() {
  return (
    typeof window !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)
  );
}

export async function startAudioCheckInRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  const supports =
    typeof MediaRecorder.isTypeSupported === "function"
      ? (t) => MediaRecorder.isTypeSupported(t)
      : () => false;

  const mimeType = supports("audio/webm;codecs=opus")
    ? "audio/webm;codecs=opus"
    : supports("audio/mp4")
      ? "audio/mp4"
      : "";

  const recorder = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    audioBitsPerSecond: 24000,
  });

  const chunks = [];
  let cancelled = false;

  recorder.ondataavailable = (e) => {
    if (!cancelled && e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopTracks = () => {
    stream.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        // ignore
      }
    });
  };

  const stop = () =>
    new Promise((resolve) => {
      recorder.onstop = () => {
        stopTracks();
        if (cancelled) {
          resolve({ audioBase64: "", mimeType: "audio/webm" });
          return;
        }
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = String(reader.result || "").split(",")[1] || "";
          resolve({ audioBase64: base64, mimeType: blob.type || "audio/webm" });
        };
        reader.readAsDataURL(blob);
      };
      if (recorder.state !== "inactive") recorder.stop();
      else {
        stopTracks();
        resolve({ audioBase64: "", mimeType: "audio/webm" });
      }
    });

  const cancel = () => {
    cancelled = true;
    try {
      if (recorder.state !== "inactive") recorder.stop();
    } catch {
      // ignore
    }
    stopTracks();
  };

  recorder.start(250);
  return { stop, cancel };
}

export function unlockAudioPlayback() {
  if (audioUnlocked || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") ctx.resume().catch(() => { });
    }
    audioUnlocked = true;
  } catch {
    // ignore
  }
}

export function getAvailableTTSVoices(langCode = "") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  if (!langCode) return voices;
  const prefix = langCode.split("-")[0].toLowerCase();
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  return matching.length > 0 ? matching : voices;
}

function pickBestBrowserVoice(voices = [], bcp47 = "en-IN", voiceURI = "") {
  if (voiceURI) {
    const exact = voices.find((v) => v.voiceURI === voiceURI);
    if (exact && exact.lang.toLowerCase().startsWith(bcp47.split("-")[0].toLowerCase())) {
      return exact;
    }
  }
  const langLower = bcp47.toLowerCase();
  const prefix = langLower.split("-")[0];

  const score = (v) => {
    const vl = v.lang.toLowerCase();
    const name = v.name.toLowerCase();
    let s = 0;
    if (vl === langLower) s += 50;
    else if (vl.startsWith(prefix)) s += 30;
    else return -999;

    if (name.includes("online") || name.includes("natural")) s += 40;
    if (name.includes("google")) s += 35;
    if (/pallavi|valluvar|neerja|aria|jenny|sonia|samantha|prabhat/.test(name)) s += 20;
    if (/david|mark|zira|espeak|festival/.test(name)) s -= 25;
    return s;
  };

  return [...voices].sort((a, b) => score(b) - score(a)).find((v) => score(v) > -999) || null;
}

export function stopSpeaking() {
  activePlaybackId += 1;
  if (currentAbort) {
    try {
      currentAbort.abort();
    } catch {
      // ignore
    }
    currentAbort = null;
  }
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      if (currentAudio.src?.startsWith("blob:")) URL.revokeObjectURL(currentAudio.src);
      currentAudio.src = "";
    } catch {
      // ignore
    }
    currentAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function cleanFallbackText(text = "") {
  return String(text)
    .replace(/\[{1,2}\s*FOLLOWUPS\b[\s\S]*$/i, "")
    .replace(/\[\[REMINDER_PROPOSAL\|[^\]]+\]\]/gi, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[`#*_~>|]/g, " ")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/([\u0B80-\u0BFF])\s*\([A-Za-z][A-Za-z\s\-/,&]*\)/g, "$1")
    .replace(/°C/gi, " degrees Celsius ")
    .replace(/\n+/g, ". ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function fallbackBrowserSpeak(text, { language, voiceURI, rate, playbackId, onStart, onEnd, onError }) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onError?.("Voice playback unavailable.");
    return false;
  }
  try {
    const meta = getLanguageMeta(language);
    const voices = window.speechSynthesis.getVoices() || [];
    const bestVoice = pickBestBrowserVoice(voices, meta.bcp47, voiceURI);

    if (language !== "en" && !bestVoice) {
      const msg = `Server TTS failed and no local ${meta.name} voice is installed on this device.`;
      console.warn("[FuelMate TTS]", msg);
      onError?.(msg);
      return false;
    }

    const utter = new window.SpeechSynthesisUtterance(cleanFallbackText(text));
    utter.lang = meta.bcp47;
    utter.rate = Math.min(1.25, Math.max(0.9, Number(rate) === 1.0 ? 1.04 : Number(rate) || 1.04));
    utter.pitch = 1.0;
    if (bestVoice) utter.voice = bestVoice;

    utter.onstart = () => {
      if (playbackId === activePlaybackId) onStart?.();
    };
    utter.onend = () => {
      if (playbackId === activePlaybackId) onEnd?.();
    };
    utter.onerror = (e) => {
      if (playbackId === activePlaybackId) onError?.(e?.error || "Speech playback failed");
    };

    window.speechSynthesis.speak(utter);
    return true;
  } catch (err) {
    onError?.(err.message || "Unable to play speech");
    return false;
  }
}

async function requestNeuralTTS({ text, language, style, translateTo, priority, signal }) {
  if (typeof api?.synthesizeSpeech === "function") {
    return api.synthesizeSpeech({ text, language, style, translateTo, priority, signal });
  }

  const baseUrl = (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) || "";
  const token =
    typeof window !== "undefined"
      ? window.localStorage.getItem("fuelguard_token") || ""
      : "";
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}/api/voice/tts`, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({ text, language, style, translateTo, priority }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData?.error || `TTS HTTP ${res.status}`);
  }
  return res.json();
}

async function playAudioPayload(data, { rate, playbackId, onStart, onEnd, onError }) {
  const binary = atob(data.audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  const url = URL.createObjectURL(new Blob([bytes], { type: data.mimeType || "audio/wav" }));
  const audio = new Audio(url);
  audio.preservesPitch = true;
  const numericRate = Number(rate) || 1.0;
  audio.playbackRate = Math.min(1.45, Math.max(0.8, numericRate === 1.0 ? 1.05 : numericRate));
  currentAudio = audio;

  audio.onplay = () => {
    if (playbackId === activePlaybackId) onStart?.();
  };
  audio.onended = () => {
    URL.revokeObjectURL(url);
    if (playbackId === activePlaybackId) {
      currentAudio = null;
      onEnd?.();
    }
  };
  audio.onerror = () => {
    URL.revokeObjectURL(url);
    if (playbackId === activePlaybackId) {
      currentAudio = null;
      onError?.("Audio playback failed");
    }
  };

  await audio.play();
}

export function speakText(text, options = {}) {
  const {
    language = "en",
    voiceURI = "",
    rate = 1.0,
    style = "",
    priority = "normal",
    translateTo,
    onLoading,
    onStart,
    onEnd,
    onError,
  } = options;

  if (!text || !String(text).trim()) {
    onError?.("Empty text.");
    return false;
  }

  const effectiveLang = translateTo || detectSpeechLanguage(text, language);
  const cacheKey = `${effectiveLang}|${priority}|${String(text).trim()}`;

  stopSpeaking();
  const playbackId = activePlaybackId;
  const controller = new AbortController();
  currentAbort = controller;

  // Instant 0ms client cache replay
  const cached = clientAudioCache.get(cacheKey);
  if (cached) {
    console.info(`[FuelMate TTS] Instant cache replay: lang=${effectiveLang}`);
    playAudioPayload(cached, { rate, playbackId, onStart, onEnd, onError }).catch((err) => {
      if (err?.name === "NotAllowedError") {
        onError?.("Tap anywhere on the page once to enable voice playback.");
      } else if (playbackId === activePlaybackId) {
        onError?.(err?.message || "Playback failed");
      }
    });
    return true;
  }

  onLoading?.();

  (async () => {
    try {
      const data = await requestNeuralTTS({
        text: String(text),
        language: effectiveLang,
        style,
        translateTo,
        priority,
        signal: controller.signal,
      });

      if (playbackId !== activePlaybackId) return;
      if (!data?.audioBase64) throw new Error("Empty TTS audio payload");

      if (clientAudioCache.size >= MAX_CLIENT_CACHE) {
        clientAudioCache.delete(clientAudioCache.keys().next().value);
      }
      clientAudioCache.set(cacheKey, data);

      console.info(
        `[FuelMate TTS] Playing neural audio: model=${data.model}, voice=${data.voice}, lang=${data.detectedLanguage || effectiveLang}, cached=${Boolean(data.cached)}`
      );

      await playAudioPayload(data, { rate, playbackId, onStart, onEnd, onError });
    } catch (err) {
      if (err?.name === "AbortError" || playbackId !== activePlaybackId) return;
      if (err?.name === "NotAllowedError") {
        onError?.("Tap anywhere on the page once to enable voice playback.");
        return;
      }
      console.warn("[FuelMate TTS] Server TTS failed, using browser fallback:", err?.message || err);
      fallbackBrowserSpeak(text, {
        language: effectiveLang,
        voiceURI,
        rate,
        playbackId,
        onStart,
        onEnd,
        onError,
      });
    } finally {
      if (currentAbort === controller) currentAbort = null;
    }
  })();

  return true;
}

export function createSpeechRecognizer({
  lang = "en-IN",
  silenceAutoStopMs = 0,
  onStart,
  onInterim,
  onFinal,
  onError,
  onEnd,
}) {
  const SpeechRecognition =
    typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);

  if (!SpeechRecognition) {
    onError?.("Browser speech recognition is unavailable. Please type your message below.");
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = lang;

  let finalTranscript = "";
  let lastCombinedTranscript = "";
  let wasAborted = false;
  let silenceTimer = null;

  const clearSilenceTimer = () => {
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
  };

  const originalAbort = recognition.abort.bind(recognition);
  recognition.abort = () => {
    wasAborted = true;
    clearSilenceTimer();
    try {
      originalAbort();
    } catch {
      // ignore
    }
  };

  recognition.onstart = () => {
    finalTranscript = "";
    lastCombinedTranscript = "";
    wasAborted = false;
    clearSilenceTimer();
    onStart?.();
  };

  recognition.onresult = (event) => {
    let interim = "";
    let rebuiltFinal = "";
    for (let i = 0; i < event.results.length; i++) {
      const chunk = event.results[i][0].transcript;
      if (event.results[i].isFinal) rebuiltFinal += chunk + " ";
      else interim += chunk;
    }
    finalTranscript = rebuiltFinal.trim();
    const combined = (finalTranscript + " " + interim).trim();
    lastCombinedTranscript = combined;
    onInterim?.(combined);
    if (finalTranscript) onFinal?.(finalTranscript);

    // Auto-stop shortly after the speaker pauses so hands-free queries send fast
    if (silenceAutoStopMs > 0 && combined) {
      clearSilenceTimer();
      silenceTimer = setTimeout(() => {
        if (!wasAborted) {
          try {
            recognition.stop();
          } catch {
            // ignore
          }
        }
      }, silenceAutoStopMs);
    }
  };

  recognition.onerror = (event) => {
    clearSilenceTimer();
    const code = event?.error || "unknown";
    if (code === "aborted") {
      wasAborted = true;
      return;
    }
    let friendly = `Microphone error (${code}). You can type your message below.`;
    if (code === "not-allowed" || code === "service-not-allowed") {
      friendly = "Microphone permission was denied. Allow mic access in your browser or type below.";
    } else if (code === "no-speech") {
      friendly = "No speech detected. Tap the microphone and speak clearly, or type below.";
    } else if (code === "network") {
      friendly = "Speech recognition network error. Check your connection or type manually.";
    }
    onError?.(friendly, code);
  };

  recognition.onend = () => {
    clearSilenceTimer();
    if (wasAborted) {
      onEnd?.("");
      return;
    }
    const completed = (finalTranscript || lastCombinedTranscript).trim();
    onEnd?.(completed);
  };

  return recognition;
}

/**
 * Web Audio API Voice Activity Detection (VAD) monitor for Hands-Free Auto-Listen & Instant Barge-In.
 * Uses AnalyserNode RMS volume thresholding with echoCancellation, noiseSuppression, and autoGainControl.
 */
export async function createVoiceActivityMonitor({
  threshold = 0.045,
  bargeInThreshold = 0.065,
  silenceMs = 1500,
  isPlaybackActive = () => false,
  onSpeechStart,
  onSpeechEnd,
  onBargeIn,
  onVolume,
} = {}) {
  if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Microphone VAD is unavailable in this browser.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume().catch(() => {});
  }

  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.25;
  source.connect(analyser);

  const dataArray = new Uint8Array(analyser.fftSize);
  let active = true;
  let speaking = false;
  let lastVoiceAt = 0;
  let rafId = null;

  const tick = () => {
    if (!active) return;
    analyser.getByteTimeDomainData(dataArray);
    let sumSq = 0;
    for (let i = 0; i < dataArray.length; i++) {
      const norm = (dataArray[i] - 128) / 128;
      sumSq += norm * norm;
    }
    const rms = Math.sqrt(sumSq / dataArray.length);
    onVolume?.(rms);

    const now = performance.now();
    const playbackOn = Boolean(isPlaybackActive());
    const effectiveThreshold = playbackOn ? bargeInThreshold : threshold;

    if (rms >= effectiveThreshold) {
      lastVoiceAt = now;
      if (playbackOn) {
        stopSpeaking();
        speaking = true;
        onBargeIn?.(rms);
      } else if (!speaking) {
        speaking = true;
        onSpeechStart?.(rms);
      }
    } else if (speaking && now - lastVoiceAt >= silenceMs) {
      speaking = false;
      onSpeechEnd?.();
    }

    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  return {
    stop() {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      try {
        source.disconnect();
      } catch {
        // ignore
      }
      try {
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
      try {
        if (audioCtx.state !== "closed") audioCtx.close().catch(() => {});
      } catch {
        // ignore
      }
    },
  };
}

export function buildDetailedCriticalAlertMessage({
  source,
  sensorData = null,
  latestRisk = null,
  latestCheckIn = null,
  language = "en",
}) {
  const isTa = language === "ta";

  if (source === "iot" && sensorData) {
    const temp =
      sensorData.temperature !== undefined && sensorData.temperature !== null
        ? Number(sensorData.temperature).toFixed(1)
        : null;
    const motion =
      sensorData.motionIndex !== undefined && sensorData.motionIndex !== null
        ? Number(sensorData.motionIndex).toFixed(1)
        : sensorData.motion !== undefined && sensorData.motion !== null
          ? Number(sensorData.motion).toFixed(1)
          : null;
    const level = sensorData.riskLevel ?? 4;
    const alarmActive = Boolean(sensorData.buzzerActive || sensorData.buzzerOn || sensorData.alarmActive);
    const nodeMsg = sensorData.message || sensorData.nodeMessage || "Critical sensor threshold breached";

    if (isTa) {
      const tempPart = temp ? `வெப்பநிலை ${temp} டிகிரி செல்சியஸ்.` : "";
      const motionPart = motion ? `இயக்க குறியீடு ${motion}.` : "";
      const alarmPart = alarmActive ? "அலாரம் இயங்குகிறது." : "";
      return `முக்கிய அவசர எச்சரிக்கை. ஈ.எஸ்.பி 32 நிலை கிரிட்டிகல் லெவல் ${level}. ${tempPart} ${motionPart} ${alarmPart} உடனே பயிற்சியை நிறுத்தி ஓய்வெடுத்து தண்ணீர் குடிக்கவும்.`;
    }

    const tempPart = temp ? `Temperature is ${temp} degrees Celsius.` : "";
    const motionPart = motion ? `Motion index is ${motion}.` : "";
    const alarmPart = alarmActive ? "The buzzer alarm is active." : "";
    return `Critical hardware alert. ESP32 reached Level ${level} Critical. ${nodeMsg}. ${tempPart} ${motionPart} ${alarmPart} Stop activity immediately, rest, and hydrate.`;
  }

  const score = latestRisk?.score ?? "high";
  const band = latestRisk?.band || "RED";
  const sleep = latestCheckIn?.sleepHours;
  const skipped = Array.isArray(latestCheckIn?.skippedMeals) ? latestCheckIn.skippedMeals : [];
  const fatigue = latestCheckIn?.fatigue;
  const guidance = latestRisk?.recommendations?.[0] || "Prioritize carbs, hydration, and rest.";

  if (isTa) {
    const details = [];
    if (sleep !== undefined && sleep !== null) details.push(`தூக்கம் ${sleep} மணி நேரம்`);
    if (skipped.length > 0) details.push(`${skipped.join(", ")} தவிர்க்கப்பட்டது`);
    if (fatigue !== undefined && fatigue !== null) details.push(`சோர்வு 10 க்கு ${fatigue}`);
    return `முக்கிய மீட்பு எச்சரிக்கை. ஆபத்து மதிப்பெண் 100 க்கு ${score}. ${details.join(", ")}. உடனே உணவும் நீர்ச்சத்தும் எடுத்து ஓய்வெடுக்கவும்.`;
  }

  const details = [];
  if (sleep !== undefined && sleep !== null) details.push(`sleep ${sleep} hours`);
  if (skipped.length > 0) details.push(`skipped ${skipped.join(" and ")}`);
  if (fatigue !== undefined && fatigue !== null) details.push(`fatigue ${fatigue} out of 10`);
  return `Critical recovery alert. Risk score is ${score} out of 100 in the ${band} zone. ${details.join(", ")}. ${guidance}`;
}

export function monitorAndSpeakCriticalStatus({
  sensorData = null,
  latestRisk = null,
  latestCheckIn = null,
  preferences = {},
  onVisualAlert,
}) {
  const lang = preferences?.preferredLanguage || "en";
  const criticalVoiceAllowed = preferences?.criticalVoiceAlertsEnabled !== false;
  const now = Date.now();

  const isIoTCritical = Boolean(
    sensorData &&
    (Number(sensorData.riskLevel) >= 3 ||
      String(sensorData.riskName || "").toUpperCase().includes("CRITICAL") ||
      String(sensorData.state || "").toUpperCase().includes("CRITICAL"))
  );

  const isRiskCritical = Boolean(
    latestRisk &&
    (String(latestRisk.band || "").toUpperCase() === "RED" || Number(latestRisk.score) >= 80)
  );

  if (!isIoTCritical) criticalTracker.iot.active = false;
  if (!isRiskCritical) criticalTracker.risk.active = false;

  const shouldSpeak = (key, isCrit) => {
    if (!isCrit) return false;
    const t = criticalTracker[key];
    if (!t.active) {
      t.active = true;
      t.lastSpokenAt = now;
      return true;
    }
    if (now - t.lastSpokenAt >= CRITICAL_COOLDOWN_MS) {
      t.lastSpokenAt = now;
      return true;
    }
    return false;
  };

  if (shouldSpeak("iot", isIoTCritical)) {
    const detailed = buildDetailedCriticalAlertMessage({ source: "iot", sensorData, language: lang });
    return dispatchVoiceOrVisualAlert({
      eventKey: `iot-critical-${now}`,
      category: "sensor",
      title: `CRITICAL Hardware Alert (Level ${sensorData.riskLevel ?? 4})`,
      message: detailed,
      isUrgent: true,
      preferences: { ...preferences, voiceAlertsEnabled: criticalVoiceAllowed },
      onVisualAlert,
      translateTo: lang !== "en" && lang !== "ta" ? lang : undefined,
    });
  }

  if (shouldSpeak("risk", isRiskCritical)) {
    const detailed = buildDetailedCriticalAlertMessage({
      source: "risk",
      latestRisk,
      latestCheckIn,
      language: lang,
    });
    return dispatchVoiceOrVisualAlert({
      eventKey: `risk-critical-${now}`,
      category: "risk",
      title: `CRITICAL Recovery Risk (${latestRisk.score}/100 RED)`,
      message: detailed,
      isUrgent: true,
      preferences: { ...preferences, voiceAlertsEnabled: criticalVoiceAllowed },
      onVisualAlert,
      translateTo: lang !== "en" && lang !== "ta" ? lang : undefined,
    });
  }

  return { dispatched: false, reason: "no_new_critical_state" };
}

const announcedEventTimestamps = new Map();

export function dispatchVoiceOrVisualAlert({
  eventKey,
  category,
  title,
  message,
  isUrgent = false,
  preferences = {},
  onVisualAlert,
  translateTo,
}) {
  const now = Date.now();
  const prevTime = announcedEventTimestamps.get(eventKey);
  if (!eventKey || (prevTime && now - prevTime < CRITICAL_COOLDOWN_MS)) {
    return { dispatched: false, reason: "duplicate" };
  }

  const categoryEnabled = preferences?.voiceAlertCategories?.[category] !== false;
  if (!categoryEnabled && !isUrgent) {
    return { dispatched: false, reason: "category_disabled" };
  }

  announcedEventTimestamps.set(eventKey, now);
  if (announcedEventTimestamps.size > 100) {
    announcedEventTimestamps.delete(announcedEventTimestamps.keys().next().value);
  }

  onVisualAlert?.({
    id: eventKey,
    category,
    title,
    message,
    isUrgent,
    timestamp: new Date().toISOString(),
  });

  if (
    typeof window !== "undefined" &&
    "Notification" in window &&
    window.Notification.permission === "granted"
  ) {
    try {
      new window.Notification(`FuelGuard AI: ${title}`, { body: message });
    } catch {
      // ignore
    }
  }

  const quiet = isWithinQuietHours(preferences);
  const criticalMuted = preferences?.criticalVoiceAlertsEnabled === false;
  const shouldSpeakNow = isUrgent
    ? !criticalMuted
    : Boolean(preferences?.voiceAlertsEnabled && !quiet);

  if (shouldSpeakNow) {
    const lang = preferences?.preferredLanguage || "en";
    speakText(isUrgent ? message : `${title}. ${message}`, {
      language: lang === "ta" ? "ta" : "en",
      translateTo: translateTo || (lang !== "en" && lang !== "ta" ? lang : undefined),
      voiceURI: preferences?.ttsVoiceURI,
      rate: preferences?.ttsSpeed || 1.0,
      priority: isUrgent ? "critical" : "normal",
    });
    return { dispatched: true, mode: "voice+visual" };
  }

  return { dispatched: true, mode: quiet ? "visual_only_quiet_hours" : "visual_only" };
}