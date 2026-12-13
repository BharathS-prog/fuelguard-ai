import React, { useState, useEffect } from "react";
import { Cpu, Wifi, WifiOff, AlertTriangle, RefreshCw, Bell, Shield, VolumeX, Activity } from "lucide-react";

export function WokwiMonitorPage({
  sensorData,
  connected,
  connecting,
  lastUpdated,
  error,
  history = [],
  alerts = [],
  onReconnect,
}) {
  const riskLevels = {
    0: { name: "STABLE", class: "stable", desc: "Normal operating conditions", color: "#10b981" },
    1: { name: "MONITOR", class: "monitor", desc: "Elevated movement / temperature", color: "#3b82f6" },
    2: { name: "RECOVERY", class: "recovery", desc: "Abnormal movement detected", color: "#f59e0b" },
    3: { name: "HIGH", class: "high", desc: "High-risk hardware condition", color: "#f97316" },
    4: { name: "CRITICAL", class: "alert", desc: "Critical sensor threshold breached", color: "#ef4444" },
  };

  const currentRisk = riskLevels[sensorData.riskLevel] || riskLevels[0];

  // Pure SVG real-time motion chart
  // Trigger fade-in animation after component mounts
  const [animate, setAnimate] = useState(false);
  const [streamActive, setStreamActive] = useState(false);
  const [simError, setSimError] = useState("");

  useEffect(() => {
    setAnimate(true);
  }, []);

  const injectSimulationPacket = async (riskLevel) => {
    try {
      const res = await fetch("/api/wokwi/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ riskLevel }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Simulation failed (HTTP ${res.status})`);
      }
      setSimError("");
    } catch (e) {
      setSimError(e.message || "Unable to reach simulation endpoint.");
      setStreamActive(false);
    }
  };

  useEffect(() => {
    let interval;
    if (streamActive) {
      interval = setInterval(() => {
        const randomLevel = Math.random() > 0.85 ? 3 : Math.random() > 0.6 ? 1 : 0;
        injectSimulationPacket(randomLevel);
      }, 1500);
    }
    return () => clearInterval(interval);
  }, [streamActive]);

  const renderMotionChart = () => {
    if (history.length < 2) {
      return (
        <div className="empty-chart-box">
          <p>Waiting for sensor history telemetry stream...</p>
        </div>
      );
    }

    const width = 800;
    const height = 180;
    const maxVal = Math.max(...history.map((h) => h.motion || 0), 10);

    const points = history
      .map((item, idx) => {
        const x = (idx / (history.length - 1)) * width;
        const y = height - ((item.motion || 0) / maxVal) * (height - 24) - 12;
        return `${x},${y}`;
      })
      .join(" ");

    return (
      <div className="svg-chart-container">
        <svg viewBox={`0 0 ${width} ${height}`} className="analytics-svg" preserveAspectRatio="none">
          <polyline fill="none" stroke="#3b82f6" strokeWidth="2.5" points={points} />
        </svg>
      </div>
    );
  };

  // Pure SVG real-time temperature chart
  const renderTempChart = () => {
    if (history.length < 2) {
      return (
        <div className="empty-chart-box">
          <p>Waiting for temperature telemetry stream...</p>
        </div>
      );
    }

    const width = 800;
    const height = 180;
    const temps = history.map((h) => h.temperature || 20);
    const minVal = Math.min(...temps) - 1;
    const maxVal = Math.max(...temps, minVal + 2) + 1;
    const range = maxVal - minVal || 1;

    const points = history
      .map((item, idx) => {
        const x = (idx / (history.length - 1)) * width;
        const y = height - (((item.temperature || 20) - minVal) / range) * (height - 24) - 12;
        return `${x},${y}`;
      })
      .join(" ");

    return (
      <div className="svg-chart-container">
        <svg viewBox={`0 0 ${width} ${height}`} className="analytics-svg" preserveAspectRatio="none">
          <polyline fill="none" stroke="#f59e0b" strokeWidth="2.5" points={points} />
        </svg>
      </div>
    );
  };

  return (
    <div className={`wokwi-monitor-view-root ${animate ? "fade-in" : ""}`}>
      {/* Strict Domain Separation Banner */}
      <div className="iot-domain-notice-banner">
        <Cpu size={18} className="icon-pink" />
        <span>
          <strong>LABORATORY IOT SAFETY DEMONSTRATION:</strong> These sensor observations (DS18B20 & MPU6050) represent
          isolated physical hardware telemetry from ESP32/Wokwi. They are strictly segregated from an athlete's biological
          recovery metrics.
        </span>
      </div>

      <div className="view-header-row">
        <div>
          <h2>ESP32 / Wokwi IoT Hardware Safety Monitor</h2>
          <p className="subtext">
            Real-time WebSocket telemetry stream on port 3002 &bull; Serial JSON Protocol &bull; OLED Display Visualizer
          </p>
        </div>

        <div className="connection-status-pill-group">
          <div className={`status-pill ${connected ? "active" : "danger"}`} title={connected ? "Live WebSocket stream" : "Offline / Disconnected"}>
            {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
            <span>{connected ? "LIVE WEBSOCKET STREAM" : "OFFLINE / DISCONNECTED"}</span>
          </div>

          <button className="secondary-button small-btn" onClick={onReconnect} disabled={connecting} title={connecting ? "Connecting..." : "Reconnect to sensor stream"}>
            <RefreshCw size={14} className={connecting ? "spin" : ""} />
            {connecting ? "Connecting..." : "Reconnect"}
          </button>
        </div>
      </div>

      {(error || simError) && (
        <div className="auth-alert-box error">
          <AlertTriangle size={16} />
          <span>{simError || error}</span>
        </div>
      )}

      {/* Sensor Hero Status Cards */}
      <div className="wokwi-metrics-grid">
        {/* Hardware Risk Level Card */}
        <div className={`dash-card risk-state-card ${currentRisk.class}`} title={currentRisk.desc}>
          <span className="card-badge">HARDWARE SAFETY STATE</span>
          <div className="risk-level-number-row">
            <h1 style={{ color: currentRisk.color }}>{currentRisk.name}</h1>
            <span className="level-badge" style={{ backgroundColor: currentRisk.color }}>
              LEVEL {sensorData.riskLevel}
            </span>
          </div>
          <p>{currentRisk.desc}</p>
          <div className="sensor-message-callout">
            <strong>Node Message:</strong> {sensorData.message || "Active monitoring"}
          </div>
        </div>

        {/* Temperature & Motion Index */}
        <div className="dash-card">
          <span className="card-badge">TEMPERATURE & MOVEMENT</span>
          <div className="two-stats-flex">
            <div className="big-stat-block">
              <span className="stat-label">DS18B20 Temp</span>
              <strong className="stat-val">{sensorData.temperature.toFixed(1)}°C</strong>
            </div>
            <div className="big-stat-block">
              <span className="stat-label">Motion Index</span>
              <strong className="stat-val">{sensorData.motion.toFixed(1)}</strong>
            </div>
          </div>

          <div className="buzzer-state-row">
            <VolumeX size={16} />
            <span>Buzzer Status: {sensorData.buzzerSilenced ? "SILENCED (Pushbutton Pressed)" : "ACTIVE ALARM"}</span>
          </div>
        </div>

        {/* 3-Axis Accelerometer */}
        <div className="dash-card">
          <span className="card-badge">MPU-6050 3-AXIS ACCELERATION</span>
          <div className="xyz-stats-row">
            <div className="xyz-box">
              <span>Accel X</span>
              <strong>{sensorData.accelerationX.toFixed(2)}</strong>
              <small>m/s²</small>
            </div>
            <div className="xyz-box">
              <span>Accel Y</span>
              <strong>{sensorData.accelerationY.toFixed(2)}</strong>
              <small>m/s²</small>
            </div>
            <div className="xyz-box">
              <span>Accel Z</span>
              <strong>{sensorData.accelerationZ.toFixed(2)}</strong>
              <small>m/s²</small>
            </div>
          </div>
          <small className="subtle-note">Gravity vector baseline: 9.81 m/s² on Z-axis</small>
        </div>
      </div>

      {/* Interactive Telemetry Simulation Sandbox */}
      <div className="dash-card simulation-bar-card" style={{ marginBottom: "16px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
          <div>
            <span className="topic-badge-pill cyan">
              ⚡ Interactive Hardware Telemetry Generator
            </span>
            <p className="subtext">
              Inject physical sensor states directly into WebSocket bus to test waveform responsiveness & safety state machine:
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            <button
              type="button"
              className="secondary-button small-btn"
              style={{ borderColor: "rgba(16, 185, 129, 0.4)", color: "#10b981" }}
              onClick={() => injectSimulationPacket(0)}
            >
              🟢 Safe Baseline (22°C)
            </button>
            <button
              type="button"
              className="secondary-button small-btn"
              style={{ borderColor: "rgba(245, 158, 11, 0.4)", color: "#f59e0b" }}
              onClick={() => injectSimulationPacket(2)}
            >
              🟡 Warning (38°C)
            </button>
            <button
              type="button"
              className="secondary-button small-btn"
              style={{ borderColor: "rgba(239, 68, 68, 0.4)", color: "#ef4444" }}
              onClick={() => injectSimulationPacket(4)}
            >
              🔴 Critical Hazard (65°C)
            </button>
            <button
              type="button"
              className={`primary-button small-btn ${streamActive ? "active" : ""}`}
              onClick={() => setStreamActive(!streamActive)}
            >
              {streamActive ? "⏹ Pause Stream" : "▶ Start Live Pulse"}
            </button>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="wokwi-charts-grid">
        <div className="dash-card">
          <div className="card-header-row">
            <h4>Live Motion Waveform (MPU-6050)</h4>
            <span className="metric-pill">Real-time</span>
          </div>
          {renderMotionChart()}
        </div>

        <div className="dash-card">
          <div className="card-header-row">
            <h4>Live Temperature Waveform (DS18B20)</h4>
            <span className="metric-pill">Real-time</span>
          </div>
          {renderTempChart()}
        </div>
      </div>

      {/* OLED Visualizer & Architecture Flow */}
      <div className="wokwi-bottom-grid">
        {/* SSD1306 OLED Virtual Screen */}
        <div className="dash-card oled-card">
          <div className="card-header-row">
            <h4>SSD1306 OLED Virtual Display</h4>
            <span className="tag-info">128x64 Pixels</span>
          </div>

          <div className="virtual-oled-screen">
            <div className="oled-line-1">FUELGUARD SAFETY v1</div>
            <div className="oled-divider"></div>
            <div className="oled-line-2">STATE: {currentRisk.name} (L{sensorData.riskLevel})</div>
            <div className="oled-line-3">TEMP: {sensorData.temperature.toFixed(1)} C</div>
            <div className="oled-line-4">MOT: {sensorData.motion.toFixed(1)} | BZ: {sensorData.buzzerSilenced ? "MUTE" : "ON"}</div>
          </div>
        </div>

        {/* Connection Architecture */}
        <div className="dash-card setup-card">
          <h4>Sensor Connection Architecture</h4>
          <div className="setup-flow">
            <div className="flow-step">
              <strong>01</strong>
              <span>Wokwi</span>
              <small>ESP32 Simulation</small>
            </div>
            <span className="flow-arrow">&rarr;</span>
            <div className="flow-step">
              <strong>02</strong>
              <span>Python Bridge</span>
              <small>RFC2217 Port 4000</small>
            </div>
            <span className="flow-arrow">&rarr;</span>
            <div className="flow-step">
              <strong>03</strong>
              <span>Node Server</span>
              <small>Port 3002 HTTP/WS</small>
            </div>
            <span className="flow-arrow">&rarr;</span>
            <div className="flow-step">
              <strong>04</strong>
              <span>React Dashboard</span>
              <small>Live Visualization</small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WokwiMonitorPage;
