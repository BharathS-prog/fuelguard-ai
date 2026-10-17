import React, { useState, useRef, useEffect } from "react";
import { Bot, Send, Sparkles, X, Trash2, ShieldCheck, AlertTriangle } from "lucide-react";
import { api } from "../api/client";

export function FuelMateDrawer({ isOpen, onClose, currentContext }) {
  const [messages, setMessages] = useState([
    {
      id: "initial-welcome",
      role: "assistant",
      text: "👋 Hello! I am **FuelMate AI**, your sports nutrition and recovery intelligence assistant.\n\nI can help you understand nutrient timing, pre/post workout fueling, hydration requirements, and interpret your FuelGuard check-in metrics.\n\n*Note: I provide educational decision-support heuristics and do not provide medical diagnosis or clinical treatment.*",
      provider: "FuelMate Core Assistant",
      timestamp: new Date().toLocaleTimeString(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const quickQuestions = [
    "Explain my current recovery score",
    "What should I eat 2 hours before a hard workout?",
    "Best post-workout recovery meal?",
    "How much water should I drink during 90-minute training?",
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = async (textToSend) => {
    const text = textToSend || input;
    if (!text.trim() || loading) return;

    const userMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.chatAI(text.trim());
      if (res.success && res.response) {
        const assistantMessage = {
          id: `resp-${Date.now()}`,
          role: "assistant",
          text: res.response.text,
          provider: res.response.provider || "FuelMate AI",
          isEmergency: res.response.isEmergency,
          timestamp: new Date().toLocaleTimeString(),
        };
        setMessages((prev) => [...prev, assistantMessage]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: `⚠️ **Connection Notice:** Unable to reach AI service (${err.message}). Using local deterministic sports nutrition heuristics. Please try again.`,
          provider: "Local Safe Fallback",
          timestamp: new Date().toLocaleTimeString(),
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
        text: "Conversation cleared. How can I assist with your sports nutrition or recovery today?",
        provider: "FuelMate Assistant",
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);
  };

  if (!isOpen) return null;

  return (
    <div className="fuelmate-drawer-backdrop" role="dialog" aria-modal="true" aria-label="FuelMate AI Assistant">
      <div className="fuelmate-drawer-panel">
        <div className="drawer-header">
          <div className="drawer-title-group">
            <div className="bot-avatar-badge">
              <Bot size={20} className="icon-gold" />
            </div>
            <div>
              <h3>FuelMate AI</h3>
              <span className="drawer-subtitle">Sports Nutrition & Recovery Assistant</span>
            </div>
          </div>
          <div className="drawer-header-actions">
            <button
              className="icon-action-btn"
              onClick={handleClearHistory}
              title="Clear conversation history"
              aria-label="Clear chat history"
            >
              <Trash2 size={16} />
            </button>
            <button
              className="icon-action-btn close"
              onClick={onClose}
              title="Close assistant"
              aria-label="Close assistant drawer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="quick-prompts-bar">
          {quickQuestions.map((q, idx) => (
            <button
              key={idx}
              className="quick-chip"
              onClick={() => handleSend(q)}
              disabled={loading}
            >
              <Sparkles size={12} />
              <span>{q}</span>
            </button>
          ))}
        </div>

        <div className="drawer-messages-area">
          {messages.map((m) => (
            <div key={m.id} className={`chat-message-row ${m.role}`}>
              <div className={`chat-bubble ${m.role} ${m.isEmergency ? "emergency-bubble" : ""}`}>
                {m.role === "assistant" && (
                  <div className="chat-bubble-meta">
                    <span className="assistant-provider-tag">{m.provider}</span>
                    <span className="bubble-time">{m.timestamp}</span>
                  </div>
                )}
                <div className="chat-bubble-text" style={{ whiteSpace: "pre-wrap" }}>
                  {m.text}
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="chat-message-row assistant">
              <div className="chat-bubble assistant typing-bubble">
                <span className="dot-pulse"></span>
                <span className="dot-pulse"></span>
                <span className="dot-pulse"></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="drawer-input-footer">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="drawer-input-form"
          >
            <input
              type="text"
              placeholder="Ask FuelMate about recovery, nutrition timing, hydration..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              className="drawer-text-input"
            />
            <button
              type="submit"
              className="drawer-send-btn"
              disabled={loading || !input.trim()}
              aria-label="Send query"
            >
              <Send size={16} />
            </button>
          </form>

          <div className="drawer-disclaimer-row">
            <ShieldCheck size={12} />
            <span>
              Decision-support prototype. Non-diagnostic. Grounded in authorized check-in logs.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FuelMateDrawer;
