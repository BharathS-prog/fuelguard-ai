/**
 * FuelGuard AI - Voice I/O, Capability Detection & Opt-In Alert Scheduler
 * Uses Web Speech API where supported and degrades gracefully when unavailable.
 * Never claims background/always-on wake-word listening when unsupported.
 */
import { getLanguageMeta, isWithinQuietHours } from "./preferencesService";

export function getSpeechCapabilities() {
  const hasRecognition =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const hasSynthesis =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined";
  const hasNotifications = typeof window !== "undefined" && "Notification" in window;

  return {
    hasRecognition,
    hasSynthesis,
    hasNotifications,
    notificationPermission: hasNotifications ? window.Notification.permission : "unsupported",
  };
}

export function getAvailableTTSVoices(langCode = "") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  if (!langCode) return voices;
  const prefix = langCode.split("-")[0].toLowerCase();
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  return matching.length > 0 ? matching : voices;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
}

export function speakText(text, options = {}) {
  const {
    language = "en",
    voiceURI = "",
    rate = 1.0,
    onStart,
    onEnd,
    onError,
  } = options;

  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) {
    onError?.("Speech synthesis is not supported in this browser.");
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    // Strip markdown symbols so TTS sounds completely natural without reading punctuation aloud
    const cleanText = String(text)
      .replace(/```[\s\S]*?```/g, "")
      .replace(/[#*_`~>|]/g, "")
      .replace(/^\s*[-•]\s+/gm, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/\n+/g, ". ")
      .replace(/\s{2,}/g, " ")
      .trim();

    const utterance = new window.SpeechSynthesisUtterance(cleanText);
    const meta = getLanguageMeta(language);
    utterance.lang = meta.bcp47;
    utterance.rate = Math.min(1.5, Math.max(0.75, Number(rate) || 1.0));
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices() || [];
    if (voiceURI) {
      const exact = voices.find((v) => v.voiceURI === voiceURI);
      if (exact) utterance.voice = exact;
    } else {
      const langPrefix = meta.bcp47.split("-")[0].toLowerCase();
      const matched = voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
      if (matched) utterance.voice = matched;
    }

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = (e) => onError?.(e?.error || "Speech playback failed");

    window.speechSynthesis.speak(utterance);
    return true;
  } catch (err) {
    onError?.(err.message || "Unable to play speech");
    return false;
  }
}

export function createSpeechRecognizer({ lang = "en-US", onStart, onInterim, onFinal, onError, onEnd }) {
  const SpeechRecognition =
    typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);

  if (!SpeechRecognition) {
    onError?.("Browser speech recognition is unavailable. Please type your message below.");
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = lang;

  let finalTranscript = "";

  recognition.onstart = () => {
    finalTranscript = "";
    onStart?.();
  };

  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const chunk = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += chunk + " ";
      } else {
        interim += chunk;
      }
    }
    const combined = (finalTranscript + interim).trim();
    onInterim?.(combined);
    if (finalTranscript.trim()) {
      onFinal?.(finalTranscript.trim());
    }
  };

  recognition.onerror = (event) => {
    const code = event?.error || "unknown";
    let friendly = `Microphone error (${code}). You can type your message below.`;
    if (code === "not-allowed" || code === "service-not-allowed") {
      friendly = "Microphone permission was denied. Allow mic access in your browser or use text input below.";
    } else if (code === "no-speech") {
      friendly = "No speech detected. Tap the microphone and speak clearly, or type below.";
    } else if (code === "network") {
      friendly = "Speech recognition network error. Check your connection or type manually.";
    }
    onError?.(friendly, code);
  };

  recognition.onend = () => {
    onEnd?.(finalTranscript.trim());
  };

  return recognition;
}

/**
 * Deduplicated foreground alert dispatcher.
 * Respects opt-in toggle, category toggles, quiet hours, and permission states.
 */
const announcedEventKeys = new Set();

export function dispatchVoiceOrVisualAlert({
  eventKey,
  category,
  title,
  message,
  isUrgent = false,
  preferences,
  onVisualAlert,
}) {
  if (!eventKey || announcedEventKeys.has(eventKey)) {
    return { dispatched: false, reason: "duplicate" };
  }

  const categoryEnabled = preferences?.voiceAlertCategories?.[category] !== false;
  if (!categoryEnabled && !isUrgent) {
    return { dispatched: false, reason: "category_disabled" };
  }

  announcedEventKeys.add(eventKey);
  if (announcedEventKeys.size > 100) {
    const first = announcedEventKeys.values().next().value;
    announcedEventKeys.delete(first);
  }

  // Always surface visual alert inside the app
  onVisualAlert?.({
    id: eventKey,
    category,
    title,
    message,
    isUrgent,
    timestamp: new Date().toISOString(),
  });

  // Browser notification if granted
  if (typeof window !== "undefined" && "Notification" in window && window.Notification.permission === "granted") {
    try {
      new window.Notification(`FuelGuard AI: ${title}`, { body: message });
    } catch {
      // Ignore notification errors
    }
  }

  // Voice playback only when opt-in enabled & outside quiet hours (unless urgent)
  const quiet = isWithinQuietHours(preferences);
  if (preferences?.voiceAlertsEnabled && (!quiet || isUrgent)) {
    const lang = preferences.preferredLanguage || "en";
    speakText(`${title}. ${message}`, {
      language: lang,
      voiceURI: preferences.ttsVoiceURI,
      rate: preferences.ttsSpeed || 1.0,
    });
    return { dispatched: true, mode: "voice+visual" };
  }

  return { dispatched: true, mode: quiet ? "visual_only_quiet_hours" : "visual_only" };
}
