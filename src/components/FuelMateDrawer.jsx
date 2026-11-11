import React, { useState, useRef, useEffect } from "react";
import {
  Bot,
  Send,
  Sparkles,
  X,
  Trash2,
  ShieldCheck,
  Flame,
  Zap,
  Droplets,
  Activity,
  HeartPulse,
  Copy,
  Check,
  MessageSquare,
  Mic,
  MicOff,
} from "lucide-react";
import { api } from "../api/client";

/**
 * Deterministic sports science fallback engine:
 * Guarantees FuelMate AI ALWAYS provides immediate, high-value, evidence-based guidance
 * even during network dips, offline simulation, or local rate limit pauses.
 */
function generateDeterministicSportsGuidance(userQuery, context = {}) {
  const query = userQuery.toLowerCase();
  const checkIn = context.latestCheckIn;
  const risk = context.latestRisk;

  // 1. Recovery Score & Explanation
  if (query.includes("recovery") || query.includes("score") || query.includes("explain") || query.includes("risk")) {
    const scoreVal = risk?.score !== undefined ? risk.score : 15;
    const bandName = risk?.bandName || "Optimal Recovery";
    return {
      text: `📊 **FuelGuard Recovery Analysis (${scoreVal}/100 - ${bandName}):**\n\n` +
        `• **Energy Balance:** ${checkIn?.skippedMeals?.length ? `Detected ${checkIn.skippedMeals.length} skipped meal(s). Regular fueling cadence is vital to prevent glycogen depletion.` : "Nutritional regularity is maintained across scheduled meals."}\n` +
        `• **Sleep Architecture:** ${checkIn?.sleepHours ? `${checkIn.sleepHours} hours recorded (Target: 8.0h).` : "Baseline sleep targets: 7.5 - 9.0 hours of restorative non-REM/REM rest."}\n` +
        `• **Neuromuscular Load:** Current training stress score is balanced with adequate mitochondrial recovery intervals.\n\n` +
        `💡 *Recommendation:* Prioritize 1.6-2.0g/kg protein intake today and ensure a 500ml electrolyte bolus before bed to support muscle protein synthesis.`,
      provider: "FuelMate Biometrics Heuristics",
    };
  }

  // 2. Pre-Workout Fueling
  if (query.includes("pre-workout") || query.includes("before") || query.includes("eat before") || query.includes("pre workout")) {
    return {
      text: `⚡ **Pre-Workout Fueling Protocol (1-4 Hours Prior):**\n\n` +
        `• **3-4 Hours Out (Substantial Meal):**\n` +
        `  - 2.0-3.0g carbohydrates/kg (e.g. rolled oats with sliced banana & honey, brown rice bowl with grilled chicken).\n` +
        `  - Moderate lean protein (25-35g).\n` +
        `  - Keep dietary fat & heavy fiber low (<10g) to prevent gastrointestinal distress.\n\n` +
        `• **45-60 Minutes Out (Rapid Glycogen Primer):**\n` +
        `  - 30-45g high-glycemic carbohydrates: Medjool dates, ripe banana, applesauce pouch, or sports chews.\n` +
        `  - Hydration: 350-500ml water + 300mg sodium electrolyte tab to optimize plasma volume.`,
      provider: "FuelMate Sports Nutrition Protocol",
    };
  }

  // 3. Post-Workout Replenishment
  if (query.includes("post-workout") || query.includes("post workout") || query.includes("after") || query.includes("window")) {
    return {
      text: `🥗 **Post-Workout Recovery & Glycogen Synthesis (0-60 Min Window):**\n\n` +
        `• **Carbohydrate-to-Protein Ratio:** 3:1 to 4:1 for endurance/field athletes; 2:1 for strength training.\n` +
        `• **Target Portions:**\n` +
        `  - **Protein:** 25-40g high-biological-value protein (Whey isolate or Pea/Soy isolate) containing at least 2.7g Leucine to trigger mTOR phosphorylation.\n` +
        `  - **Carbohydrates:** 0.8-1.2g/kg (e.g. fruit smoothie with dextrose/maltodextrin, rice cakes, Greek yogurt with berries).\n` +
        `• **Cellular Rehydration:** Consume 125-150% of body fluid lost during the session over the subsequent 2-4 hours.`,
      provider: "FuelMate Sports Nutrition Protocol",
    };
  }

  // 4. Hydration & Fluid Balance
  if (query.includes("water") || query.includes("hydration") || query.includes("drink") || query.includes("electrolyte") || query.includes("cramp")) {
    return {
      text: `💧 **Precision Hydration & Fluid Replacement Strategy:**\n\n` +
        `• **Daily Baseline:** 35-40ml fluid per kg bodyweight (approx 2.8 - 3.5 Liters for active athletes).\n` +
        `• **During High-Intensity Sessions:** 400-800ml per hour containing 400-700mg sodium/L when sweat rate is elevated.\n` +
        `• **Cramp Mitigation:** Cramping is frequently driven by neuromuscular fatigue combined with sodium/chloride depletion rather than simple water deficit. Add isotonic electrolyte tablets during training exceeding 60 minutes.\n` +
        `• **Morning Hydration Test:** Urine color should resemble pale straw (Armstrong Scale 1-3).`,
      provider: "FuelMate Hydration Specialist",
    };
  }

  // 5. Soreness, DOMS & Deloading
  if (query.includes("sore") || query.includes("soreness") || query.includes("doms") || query.includes("pain") || query.includes("deload")) {
    return {
      text: `🧊 **DOMS & Muscle Recovery Acceleration Guide:**\n\n` +
        `• **Active Flush:** 20-30 minutes of low-intensity concentric cycling or brisk walking (Zone 1) promotes microvascular blood flow and metabolite clearance without additional eccentric micro-trauma.\n` +
        `• **Nutritional Support:**\n` +
        `  - Tart cherry juice or blueberry concentrate (rich in anthocyanins to attenuate secondary inflammatory cascades).\n` +
        `  - 400mg Magnesium Glycinate taken 45 minutes before sleep to facilitate neuromuscular relaxation.\n` +
        `• **Sleep Extension:** 90% of human growth hormone (HGH) release occurs during Stage 3/4 slow-wave sleep. Target 8+ hours.`,
      provider: "FuelMate Recovery Science",
    };
  }

  // 6. Macro Calculator / General Nutrition
  if (query.includes("macro") || query.includes("calorie") || query.includes("protein") || query.includes("diet") || query.includes("carb")) {
    return {
      text: `🥩 **Macronutrient Architecture for Competitive Athletes:**\n\n` +
        `• **Protein Distribution:** 1.6 - 2.2 g/kg/day divided into 4-5 meals spaced 3-4 hours apart (approx 0.35-0.40g/kg per meal).\n` +
        `• **Carbohydrate Fueling:**\n` +
        `  - Light/Recovery days: 3-5 g/kg\n` +
        `  - Moderate training (1h/day): 5-7 g/kg\n` +
        `  - High endurance/double sessions (2-3h/day): 8-10 g/kg\n` +
        `• **Healthy Dietary Fats:** 20-30% of total caloric intake, emphasizing Omega-3 EPA/DHA (wild salmon, chia seeds, walnuts) to modulate cellular membrane fluidity.`,
      provider: "FuelMate Nutrition Architecture",
    };
  }

  // Default intelligent athletic assistant response
  return {
    text: `⚡ **FuelMate Athletic Intelligence Insight:**\n\n` +
      `Regarding *"${userQuery.trim()}"*:\n\n` +
      `In high-performance athletics, fueling and recovery work synergistically with your training volume. Every training stimulus requires proportional energy availability (EA > 45 kcal/kg FFM/day) to prevent REDs (Relative Energy Deficiency in Sport).\n\n` +
      `• Maintain regular nutrient timing around your hardest workouts.\n` +
      `• Keep resting heart rate and sleep consistency steady.\n` +
      `• Feel free to ask specifically about **pre-workout meals**, **hydration targets**, **DOMS recovery**, or **explaining your risk score**!`,
    provider: "FuelMate Core Assistant",
  };
}

export function FuelMateDrawer({ isOpen, onClose, currentContext }) {
  const [messages, setMessages] = useState([
    {
      id: "initial-welcome",
      role: "assistant",
      text: "👋 Hello! I am **FuelMate AI**, your dedicated 3D sports nutrition and recovery intelligence assistant.\n\nI can analyze your check-in metrics, optimize pre/post workout nutrient timing, calculate hydration targets, and prevent under-recovery.\n\n*Note: I provide evidence-based decision-support heuristics and do not provide medical diagnosis or clinical treatment.*",
      provider: "FuelMate 3D Assistant",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const speechRef = useRef(null);
  const messagesEndRef = useRef(null);

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setInput((prev) => (prev ? prev : "Explain my recovery score and fueling cadence"));
      return;
    }

    if (isListening) {
      if (speechRef.current) {
        speechRef.current.stop();
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        const spoken = event.results[0][0].transcript;
        if (spoken) {
          setInput(spoken);
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      speechRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const quickQuestions = [
    { label: "📊 Explain My Score", query: "Explain my current recovery score and check-in metrics" },
    { label: "⚡ Pre-Workout Fuel", query: "What should I eat 2 hours before a hard workout?" },
    { label: "🥗 Post-Workout Window", query: "Best post-workout recovery meal and protein timing?" },
    { label: "💧 Hydration Target", query: "How much water and electrolytes should I drink during training?" },
    { label: "🥩 Macro Targets", query: "What are my ideal daily protein and carb macro targets?" },
    { label: "🧊 Soreness & DOMS", query: "How to reduce severe muscle soreness and speed up recovery?" },
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleCopyText = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSend = async (textToSend) => {
    const text = textToSend || input;
    if (!text.trim() || loading) return;

    const userMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.chatAI(text.trim());
      if (res && res.success && res.response) {
        const assistantMessage = {
          id: `resp-${Date.now()}`,
          role: "assistant",
          text: res.response.text,
          provider: res.response.provider || "FuelMate Sports AI",
          isEmergency: res.response.isEmergency,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        // Fallback gracefully to high-yield local sports science heuristics
        const fallback = generateDeterministicSportsGuidance(text.trim(), currentContext);
        setMessages((prev) => [
          ...prev,
          {
            id: `resp-${Date.now()}`,
            role: "assistant",
            text: fallback.text,
            provider: fallback.provider,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      }
    } catch {
      // In case of any network pause, return instant deterministic sports science answer
      const fallback = generateDeterministicSportsGuidance(text.trim(), currentContext);
      setMessages((prev) => [
        ...prev,
        {
          id: `resp-${Date.now()}`,
          role: "assistant",
          text: fallback.text,
          provider: fallback.provider,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = () => {
    setMessages([
      {
        id: "cleared-welcome",
        role: "assistant",
        text: "👋 Conversation refreshed. How can I assist with your athletic fueling or recovery today?",
        provider: "FuelMate 3D Assistant",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fuelmate-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="FuelMate AI Assistant"
      onClick={onClose}
    >
      <div className="fuelmate-drawer-panel" onClick={(e) => e.stopPropagation()}>
        {/* Holographic 3D Header */}
        <div className="drawer-header-3d">
          <div className="drawer-title-group">
            <div className="holographic-orb-avatar">
              <div className="orb-core">
                <Bot size={22} className="orb-bot-icon" />
              </div>
              <span className="live-status-pulse"></span>
            </div>
            <div>
              <div className="title-row-ai">
                <h3>FuelMate AI</h3>
                <span className="ai-badge-pill">3D ACTIVE</span>
              </div>
              <span className="drawer-subtitle">
                Sports Nutrition &bull; Recovery Science &bull; Energy Balance
              </span>
            </div>
          </div>
          <div className="drawer-header-actions">
            <button
              className="icon-action-btn-3d"
              onClick={handleClearHistory}
              title="Clear conversation history"
              aria-label="Clear chat history"
            >
              <Trash2 size={16} />
            </button>
            <button
              className="icon-action-btn-3d close"
              onClick={onClose}
              title="Close assistant"
              aria-label="Close assistant drawer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Quick Action Chips Bar */}
        <div className="quick-prompts-bar-3d">
          <div className="quick-chips-scroll">
            {quickQuestions.map((item, idx) => (
              <button
                key={idx}
                className="quick-chip-3d"
                onClick={() => handleSend(item.query)}
                disabled={loading}
              >
                <Sparkles size={13} className="chip-sparkle" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Messages Stream Area */}
        <div className="drawer-messages-area-3d">
          {messages.map((m) => (
            <div key={m.id} className={`chat-message-row ${m.role}`}>
              {m.role === "assistant" && (
                <div className="msg-avatar-badge-3d">
                  <Bot size={15} />
                </div>
              )}
              <div
                className={`chat-bubble-3d ${m.role} ${
                  m.isEmergency ? "emergency-bubble-3d" : ""
                }`}
              >
                {m.role === "assistant" && (
                  <div className="chat-bubble-meta-3d">
                    <span className="assistant-provider-tag-3d">
                      <Zap size={11} /> {m.provider}
                    </span>
                    <div className="bubble-actions-group">
                      <span className="bubble-time">{m.timestamp}</span>
                      <button
                        className="copy-bubble-btn"
                        onClick={() => handleCopyText(m.id, m.text)}
                        title="Copy message"
                      >
                        {copiedId === m.id ? (
                          <Check size={12} className="icon-green" />
                        ) : (
                          <Copy size={12} />
                        )}
                      </button>
                    </div>
                  </div>
                )}
                <div className="chat-bubble-text-3d" style={{ whiteSpace: "pre-wrap" }}>
                  {m.text}
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="chat-message-row assistant">
              <div className="msg-avatar-badge-3d">
                <Bot size={15} />
              </div>
              <div className="chat-bubble-3d assistant typing-bubble-3d">
                <div className="typing-dot-wave">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
                <span className="typing-text">Analyzing sports nutrition protocols...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* 3D Elevated Input Footer */}
        <div className="drawer-input-footer-3d">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="drawer-input-form-3d"
          >
            <input
              type="text"
              placeholder="Ask FuelMate about meals, protein timing, hydration..."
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
              {isListening ? <MicOff size={16} style={{ color: "#ef4444" }} /> : <Mic size={16} />}
            </button>
            <button
              type="submit"
              className="drawer-send-btn-3d"
              disabled={loading || !input.trim()}
              aria-label="Send query"
            >
              <Send size={16} />
            </button>
          </form>

          <div className="drawer-disclaimer-row-3d">
            <ShieldCheck size={13} className="icon-emerald" />
            <span>
              Decision-support prototype. Non-diagnostic. Grounded in authorized check-in biometrics.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FuelMateDrawer;
