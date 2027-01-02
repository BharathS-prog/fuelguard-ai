import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Activity,
  Zap,
  Mic,
  Moon,
  Droplets,
  Utensils,
  Bot,
  AlertTriangle,
  Watch,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Shield,
  FileText,
  Users,
  Stethoscope,
  Lock,
  Settings,
  Bell,
  Cpu,
  LogOut,
  Menu,
  X,
  Brain,
  Home,
  BarChart2,
} from "lucide-react";

import { api, getStoredUser, getStoredToken, setStoredToken, setStoredUser, subscribeColdStart } from "./api/client";
import { loadLocalPreferences, saveLocalPreferences } from "./services/preferencesService";
import {
  dispatchVoiceOrVisualAlert,
  stopSpeaking,
  unlockAudioPlayback,
  monitorAndSpeakCriticalStatus,
} from "./services/voiceService";
import { EmergencyBanner } from "./components/EmergencyBanner";
import { RoleSwitcher, DEMO_USERS } from "./components/RoleSwitcher";
import { VoiceCheckInModal } from "./components/VoiceCheckInModal";
import { FuelMateDrawer } from "./components/FuelMateDrawer";

// View components
import { LandingPage } from "./views/LandingPage";
import { AuthPage } from "./views/AuthPage";
import { OnboardingPage } from "./views/OnboardingPage";
import { DashboardPage } from "./views/DashboardPage";
import { CheckInPage } from "./views/CheckInPage";
import { NutritionPage } from "./views/NutritionPage";
import { WorkoutPage } from "./views/WorkoutPage";
import { SleepPage } from "./views/SleepPage";
import { AnalyticsPage } from "./views/AnalyticsPage";
import { RiskAssessmentPage } from "./views/RiskAssessmentPage";
import { WearablesPage } from "./views/WearablesPage";
import { WokwiMonitorPage } from "./views/WokwiMonitorPage";
import { WeeklyReportPage } from "./views/WeeklyReportPage";
import { CoachDashboardPage } from "./views/CoachDashboardPage";
import { HealthcarePage } from "./views/HealthcarePage";
import { PrivacyPage } from "./views/PrivacyPage";
import { SettingsPage } from "./views/SettingsPage";
import { NotificationsPage } from "./views/NotificationsPage";
import { AdminHealthPage } from "./views/AdminHealthPage";
import { MLWorkbenchPage } from "./views/MLWorkbenchPage";

const WS_URL = (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") ? "ws://localhost:3002" : `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}`;

function getLocalDateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function normalizeSensorReading(data = {}, timestamp = new Date().toISOString()) {
  const motion = Number(data.motionIndex ?? data.motion) || 0;
  const riskLevel = Number(data.riskLevel) || 0;
  const buzzerSilenced = Boolean(data.buzzerSilenced);
  return {
    ...data,
    temperature: Number(data.temperature) || 0,
    accelerationX: Number(data.accelerationX) || 0,
    accelerationY: Number(data.accelerationY) || 0,
    accelerationZ: Number(data.accelerationZ) || 0,
    motion,
    motionIndex: motion,
    riskLevel,
    riskName: data.riskName || "STABLE",
    message: data.message || "Active monitoring",
    buzzerSilenced,
    buzzerActive: Boolean(data.buzzerActive ?? (riskLevel >= 2 && !buzzerSilenced)),
    timestamp,
  };
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.warn("FuelGuard View Boundary caught error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          className="dash-card error-boundary-card"
          style={{ padding: "32px", textAlign: "center", margin: "24px auto", maxWidth: "600px" }}
        >
          <h3 style={{ color: "var(--neon-coral)", marginBottom: "12px" }}>
            View Temporarily Interrupted
          </h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: "20px" }}>
            {this.state.error?.message || "An unexpected error occurred rendering this view."}
          </p>
          <button
            className="primary-button"
            onClick={() => this.setState({ hasError: false, error: null })}
          >
            Reload View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const initialSensorData = {
  temperature: 22,
  accelerationX: 0,
  accelerationY: 0,
  accelerationZ: 9.81,
  motion: 0,
  motionIndex: 0,
  riskLevel: 0,
  riskName: "STABLE",
  message: "Normal operation",
  buzzerSilenced: false,
  buzzerActive: false,
};

export function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    const stored = getStoredUser();
    return (
      stored || {
        id: "demo-athlete-alex",
        name: "Alex Carter [DEMO ATHLETE]",
        email: "alex@fuelguard.ai",
        role: "athlete",
        sport: "Track & Football",
        consentGranted: true,
      }
    );
  });

  const [currentView, setCurrentView] = useState("dashboard");
  const [preferences, setPreferences] = useState(() => loadLocalPreferences());
  const [theme, setTheme] = useState(() => loadLocalPreferences().theme || "dark"); // 'dark' | 'contrast' | 'light'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [visualToast, setVisualToast] = useState(null);
  const [serverWaking, setServerWaking] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeColdStart(setServerWaking);
    api.getHealth().catch(() => {});
    return unsubscribe;
  }, []);

  // Modals & Drawers
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [fuelMateOpen, setFuelMateOpen] = useState(false);

  // Application Data States
  const [checkIns, setCheckIns] = useState([]);
  const [latestRisk, setLatestRisk] = useState(null);
  const [baseline, setBaseline] = useState(null);
  const [riskHistory, setRiskHistory] = useState([]);
  const [emergencyData, setEmergencyData] = useState(null);

  // Hardware / Wokwi IoT Sensor Stream States
  const [sensorData, setSensorData] = useState(initialSensorData);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [wsError, setWsError] = useState("");
  const [sensorHistory, setSensorHistory] = useState([]);
  const [sensorAlerts, setSensorAlerts] = useState([]);

  const socketRef = useRef(null);
  const preferencesRef = useRef(preferences);

  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  // Unlock browser audio on first user gesture so critical voice alerts can play
  useEffect(() => {
    const onFirstGesture = () => unlockAudioPlayback();
    window.addEventListener("pointerdown", onFirstGesture, { once: true });
    window.addEventListener("keydown", onFirstGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
  }, []);

  // Connect & maintain WebSocket
  const connectWebSocket = useCallback(() => {
    if (socketRef.current) {
      const old = socketRef.current;
      socketRef.current = null;
      try {
        old.close();
      } catch { }
    }

    setConnecting(true);
    setWsError("");

    let socket;
    try {
      socket = new WebSocket(WS_URL);
      socketRef.current = socket;
    } catch (err) {
      setConnected(false);
      setConnecting(false);
      setWsError("Unable to establish WebSocket connection on port 3002.");
      return;
    }

    socket.onopen = () => {
      if (socketRef.current !== socket) return;
      setConnected(true);
      setConnecting(false);
      setWsError("");
    };

    socket.onmessage = (event) => {
      if (socketRef.current !== socket) return;
      try {
        const data = JSON.parse(event.data);
        const now = new Date();
        const reading = normalizeSensorReading(data, now.toISOString());

        setSensorData(reading);
        setConnected(true);
        setConnecting(false);
        setLastUpdated(now);

        setSensorHistory((prev) => {
          const updated = [...prev, reading];
          return updated.slice(-100);
        });

        // Log hardware risk alerts and dispatch non-critical alerts (critical alerts
        // are spoken in full detail by monitorAndSpeakCriticalStatus to avoid double playback)
        if (reading.riskLevel >= 2) {
          setSensorAlerts((prev) => {
            const newAlert = {
              id: Date.now(),
              riskLevel: reading.riskLevel,
              riskName: reading.riskName,
              message: reading.message,
              time: now.toLocaleTimeString(),
            };
            return [newAlert, ...prev].slice(0, 50);
          });

          const isCriticalIoT =
            reading.riskLevel >= 3 ||
            String(reading.riskName || "").toUpperCase().includes("CRITICAL");

          if (!isCriticalIoT) {
            dispatchVoiceOrVisualAlert({
              eventKey: `sensor-${reading.riskLevel}-${Math.floor(Date.now() / 60000)}`,
              category: "deviceAlerts",
              title: `Sensor Alert: ${reading.riskName}`,
              message: reading.message || "Elevated sensor reading detected.",
              isUrgent: false,
              preferences: preferencesRef.current || loadLocalPreferences(),
              onVisualAlert: (alertObj) => setVisualToast(alertObj),
            });
          }
        }
      } catch (err) {
        console.warn("Sensor parse error:", err);
      }
    };

    socket.onerror = () => {
      if (socketRef.current !== socket) return;
      setConnected(false);
      setConnecting(false);
      setWsError("Sensor bridge offline. Ensure server is running on port 3002.");
    };

    socket.onclose = () => {
      if (socketRef.current !== socket) return;
      setConnected(false);
      setConnecting(false);
    };
  }, []);

  useEffect(() => {
    connectWebSocket();
    fetch("/api/history")
      .then((r) => {
        if (!r.ok) {
          throw new Error(`HTTP ${r.status}`);
        }
        return r.json();
      })
      .then((data) => {
        if (data.history && data.history.length > 0) {
          const normalizedHistory = data.history.map((item) =>
            normalizeSensorReading(item, item.timestamp || new Date().toISOString())
          );
          setSensorHistory(normalizedHistory);
          const last = normalizedHistory[normalizedHistory.length - 1];
          if (last) {
            setSensorData(last);
            setLastUpdated(new Date());
          }
        }
      })
      .catch((err) => {
        console.warn("Unable to preload sensor history:", err.message);
      });
    return () => {
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [connectWebSocket]);

  // Load user data on startup
  const loadUserData = useCallback(async () => {
    try {
      const [checkInRes, riskRes, baseRes, riskHistRes] = await Promise.all([
        api.getCheckIns({ limit: 14 }).catch(() => ({})),
        api.getLatestRisk().catch(() => ({})),
        api.getBaseline(7).catch(() => ({})),
        api.getRiskHistory(14).catch(() => ({})),
      ]);

      if (checkInRes.success && checkInRes.checkIns) {
        setCheckIns(checkInRes.checkIns);
      }
      if (riskRes.success && riskRes.assessment) {
        setLatestRisk(riskRes.assessment);
        if (riskRes.assessment.isEmergency) {
          setEmergencyData(riskRes.assessment);
        }
      }
      if (baseRes.success && baseRes.baseline) {
        setBaseline(baseRes.baseline);
      }
      if (riskHistRes.success && riskHistRes.history) {
        setRiskHistory(riskHistRes.history);
      }
    } catch (err) {
      console.warn("Failed to load user state:", err);
    }
  }, []);

  // Detailed critical voice & visual alerts (works even when Voice modal is closed)
  useEffect(() => {
    monitorAndSpeakCriticalStatus({
      sensorData,
      latestRisk,
      latestCheckIn: checkIns[0] || null,
      preferences,
      onVisualAlert: (alertObj) => setVisualToast(alertObj),
    });
  }, [
    sensorData?.riskLevel,
    sensorData?.riskName,
    sensorData?.temperature,
    sensorData?.motionIndex,
    sensorData?.buzzerActive,
    latestRisk?.score,
    latestRisk?.band,
    checkIns[0]?.sleepHours,
    checkIns[0]?.fatigue,
    preferences?.preferredLanguage,
    preferences?.criticalVoiceAlertsEnabled,
  ]);

  // Non-critical elevated risk & fatigue proactive alerts
  useEffect(() => {
    if (!latestRisk) return;
    const isCriticalRisk =
      String(latestRisk.band || "").toUpperCase() === "RED" ||
      Number(latestRisk.score) >= 80;
    if (isCriticalRisk) return; // Handled by monitorAndSpeakCriticalStatus above

    const isElevated = latestRisk.band === "ORANGE" || latestRisk.score >= 50;
    const latestCi = checkIns[0];
    const isDeclined = latestCi?.performanceChange === "declined" || latestCi?.fatigue >= 8;

    if (isElevated || isDeclined) {
      const nowStr = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const metricSummary = isElevated
        ? `Recovery Risk Score elevated to ${latestRisk.score}/100 (${latestRisk.band})`
        : `Fatigue (${latestCi?.fatigue}/10) or Declined Performance detected`;
      const actionGuidance =
        latestRisk.recommendations?.[0] ||
        "Hydrate with 500 mL electrolytes, prioritize 8+ hours of sleep, and lower training intensity today.";

      dispatchVoiceOrVisualAlert({
        eventKey: `risk-${latestRisk.id || latestRisk.score}-${latestCi?.fatigue || 0}`,
        category: "riskChanges",
        title: `Proactive Risk Alert (${nowStr})`,
        message: `${metricSummary}. Guidance: ${actionGuidance}`,
        isUrgent: false,
        preferences: preferencesRef.current || loadLocalPreferences(),
        onVisualAlert: (alertObj) => setVisualToast(alertObj),
      });
    }
  }, [latestRisk, checkIns]);

  useEffect(() => {
    const classes = [
      `theme-${theme}`,
      `text-scale-${preferences.textSize || "normal"}`,
      preferences.reducedMotion ? "reduced-motion" : "",
    ]
      .filter(Boolean)
      .join(" ");
    document.body.className = classes;
  }, [theme, preferences.textSize, preferences.reducedMotion]);

  const handleUpdatePreferences = useCallback(async (patch) => {
    setPreferences((prev) => {
      const merged = {
        ...prev,
        ...patch,
        voiceAlertCategories: {
          ...(prev.voiceAlertCategories || {}),
          ...(patch.voiceAlertCategories || {}),
        },
      };
      saveLocalPreferences(merged);
      return merged;
    });
    if (patch.theme) {
      setTheme(patch.theme);
    }
    try {
      const res = await api.updatePreferences(patch);
      if (res?.success && res.preferences) {
        setPreferences(res.preferences);
        saveLocalPreferences(res.preferences);
      }
    } catch {
      // Local preferences remain saved
    }
  }, []);

  useEffect(() => {
    if (!getStoredToken()) {
      api
        .demoSwitch("alex@fuelguard.ai", "athlete")
        .then((res) => {
          if (res.success && res.token) {
            setStoredToken(res.token);
            if (res.user) {
              setStoredUser(res.user);
              setCurrentUser(res.user);
            }
          }
        })
        .catch(() => { });
    }
    api
      .getPreferences()
      .then((res) => {
        if (res?.success && res.preferences) {
          setPreferences(res.preferences);
          saveLocalPreferences(res.preferences);
          if (res.preferences.theme) setTheme(res.preferences.theme);
        }
      })
      .catch(() => { });
    loadUserData();
  }, [loadUserData, currentUser]);

  // Handlers
  const handleCheckInSaved = (newCheckIn, newRisk) => {
    if (newCheckIn) {
      setCheckIns((prev) =>
        newCheckIn.id
          ? [newCheckIn, ...prev.filter((c) => c.id !== newCheckIn.id)]
          : [newCheckIn, ...prev]
      );
    }
    if (newRisk) {
      setLatestRisk(newRisk);
      if (newRisk.isEmergency) {
        setEmergencyData(newRisk);
      }
    }
    loadUserData();
    setCurrentView("dashboard");
  };

  // Dedicated async save handler for VoiceCheckInModal so voice check-ins persist to backend
  const handleVoiceCheckInSave = async (payload) => {
    const body = {
      date: getLocalDateKey(),
      ...payload,
    };
    const res = await api.createCheckIn(body);
    if (!res?.success) {
      throw new Error(res?.error || "Could not save voice check-in.");
    }

    const savedCheckIn = res.checkIn || res.data || null;
    const savedRisk = res.riskAssessment || res.assessment || res.risk || null;

    if (savedCheckIn) {
      setCheckIns((prev) =>
        savedCheckIn.id
          ? [savedCheckIn, ...prev.filter((c) => c.id !== savedCheckIn.id)]
          : [savedCheckIn, ...prev]
      );
    }
    if (savedRisk) {
      setLatestRisk(savedRisk);
      if (savedRisk.isEmergency) {
        setEmergencyData(savedRisk);
      }
    }

    await loadUserData();
    setVisualToast({
      id: `checkin-saved-${Date.now()}`,
      category: "checkIn",
      title: "Voice Check-In Updated",
      message: savedRisk
        ? `Saved check-in. Risk Score refreshed to ${savedRisk.score}/100 (${savedRisk.band}).`
        : "Today's check-in and dashboard metrics have been updated.",
      isUrgent: false,
      timestamp: new Date().toISOString(),
    });
    setCurrentView("dashboard");
  };

  const handleRoleSwitch = async (demoUser) => {
    try {
      const res = await api.demoSwitch(demoUser.email, demoUser.role);
      if (res.success && res.token) {
        setStoredToken(res.token);
        const resolvedUser = res.user || demoUser;
        setStoredUser(resolvedUser);
        setCurrentUser(resolvedUser);
      } else {
        setStoredUser(demoUser);
        setCurrentUser(demoUser);
      }
    } catch (err) {
      console.warn("Demo token exchange notice:", err.message);
      setStoredUser(demoUser);
      setCurrentUser(demoUser);
    }

    if (demoUser.role === "coach") {
      setCurrentView("coach");
    } else if (demoUser.role === "healthcare") {
      setCurrentView("healthcare");
    } else if (demoUser.role === "admin") {
      setCurrentView("admin");
    } else {
      setCurrentView("dashboard");
    }
  };

  const handleLogout = () => {
    setStoredToken(null);
    setStoredUser(null);
    setCurrentUser(null);
    setCurrentView("landing");
  };

  // Dynamic Navigation Items
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: Home, roles: ["athlete"] },
    { id: "checkin", label: "Daily Check-In", icon: Activity, roles: ["athlete"] },
    { id: "nutrition", label: "Nutrition & Hydration", icon: Utensils, roles: ["athlete"] },
    { id: "workouts", label: "Workout Workload", icon: Zap, roles: ["athlete"] },
    { id: "sleep", label: "Sleep & Recovery", icon: Moon, roles: ["athlete"] },
    {
      id: "analytics",
      label: "Analytics Trends",
      icon: BarChart2,
      roles: ["athlete", "coach", "healthcare"],
    },
    {
      id: "risk-assessment",
      label: "Risk Engine Rules",
      icon: Shield,
      roles: ["athlete", "coach", "healthcare"],
    },
    {
      id: "wearables",
      label: "Wearable Center",
      icon: Watch,
      roles: ["athlete", "coach", "healthcare", "admin"],
    },
    {
      id: "device",
      label: "ESP32 IoT Monitor",
      icon: Cpu,
      roles: ["athlete", "coach", "healthcare", "admin"],
    },
    {
      id: "report",
      label: "Weekly Report",
      icon: FileText,
      roles: ["athlete", "coach", "healthcare"],
    },
    { id: "coach", label: "Coach Roster", icon: Users, roles: ["coach", "admin"] },
    {
      id: "healthcare",
      label: "Clinician View",
      icon: Stethoscope,
      roles: ["healthcare", "admin"],
    },
    {
      id: "ml",
      label: "ML Demonstration",
      icon: Brain,
      roles: ["athlete", "coach", "healthcare", "admin"],
    },
    {
      id: "privacy",
      label: "Privacy & Export",
      icon: Lock,
      roles: ["athlete", "coach", "healthcare", "admin"],
    },
    {
      id: "notifications",
      label: "Alerts & Notifications",
      icon: Bell,
      roles: ["athlete", "coach", "healthcare", "admin"],
    },
    { id: "admin", label: "Service Health", icon: Activity, roles: ["admin"] },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
      roles: ["athlete", "coach", "healthcare", "admin"],
    },
  ];

  const currentRole = currentUser?.role || "athlete";
  const visibleNav = navItems.filter((item) => item.roles.includes(currentRole));

  return (
    <div
      className={`app-root theme-${theme} text-scale-${preferences.textSize || "normal"} ${preferences.reducedMotion ? "reduced-motion" : ""
        }`}
    >
      <RoleSwitcher
        currentUser={currentUser}
        onSwitchRole={handleRoleSwitch}
        currentView={currentView}
        onViewChange={(view) => setCurrentView(view)}
      />

      <EmergencyBanner
        emergencyData={emergencyData}
        onDismiss={() => setEmergencyData(null)}
      />

      {visualToast && (
        <div
          className={`alert-toast-banner ${visualToast.isUrgent ? "urgent" : ""} ${voiceModalOpen || fuelMateOpen ? "modal-open" : ""
            } ${fuelMateOpen ? "drawer-open" : ""}`}
          role="status"
        >
          <div>
            <strong>{visualToast.title}</strong>
            <p>{visualToast.message}</p>
          </div>
          <button
            type="button"
            className="icon-action-btn-3d close"
            onClick={() => {
              stopSpeaking();
              setVisualToast(null);
            }}
            aria-label="Dismiss alert"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="app-shell">
        {mobileMenuOpen && (
          <div
            className="sidebar-mobile-backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}

        <aside
          className={`sidebar ${sidebarCollapsed ? "collapsed" : ""} ${mobileMenuOpen ? "mobile-open" : ""
            }`}
        >
          <div className="sidebar-top-row">
            <div className="sidebar-brand-block" onClick={() => setCurrentView("landing")}>
              <div className="brand-icon-box">
                <Zap size={14} className="icon-gold" />
              </div>
              {!sidebarCollapsed && (
                <div>
                  <span className="brand-name">FUELGUARD AI</span>
                  <span className="brand-tagline">Detect &bull; Understand &bull; Prevent</span>
                </div>
              )}
            </div>
            <button
              className="sidebar-collapse-toggle-btn"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label="Toggle sidebar width"
            >
              {sidebarCollapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
            </button>
          </div>

          <nav className="sidebar-nav">
            {!sidebarCollapsed && <span className="nav-group-label">PLATFORM VIEWS</span>}
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  className={`nav-button ${isActive ? "active" : ""}`}
                  onClick={() => {
                    setCurrentView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <Icon size={13} />
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            <div className="user-profile-badge">
              <div className="user-avatar-initial">{currentUser?.name?.charAt(0) || "U"}</div>
              {!sidebarCollapsed && (
                <div className="user-info-text">
                  <strong>{currentUser?.name || "Guest"}</strong>
                  <small>{currentUser?.role?.toUpperCase() || "ATHLETE"}</small>
                </div>
              )}
            </div>

            <button
              className="logout-nav-btn"
              onClick={handleLogout}
              title={sidebarCollapsed ? "Sign Out" : undefined}
            >
              <LogOut size={13} />
              {!sidebarCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        <main className="main-content-viewport">
          <div className="mobile-top-bar">
            <button
              className="menu-toggle-btn"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span className="mobile-brand">FUELGUARD AI</span>
            <button className="voice-mic-mobile-btn" onClick={() => setVoiceModalOpen(true)}>
              <Mic size={18} />
            </button>
          </div>

          <div className="content-container">
            <ErrorBoundary key={currentView}>
              {currentView === "landing" && (
                <LandingPage
                  onSelectRole={(role) => {
                    const demo = DEMO_USERS.find((u) => u.role === role);
                    if (demo) handleRoleSwitch(demo);
                  }}
                  onExploreApp={(targetView) => setCurrentView(targetView)}
                />
              )}

              {currentView === "auth" && (
                <AuthPage
                  onAuthSuccess={(user) => {
                    setCurrentUser(user);
                    setCurrentView("dashboard");
                  }}
                  onCancel={() => setCurrentView("dashboard")}
                />
              )}

              {currentView === "onboarding" && (
                <OnboardingPage
                  currentUser={currentUser}
                  onCompleteOnboarding={(updated) => {
                    setCurrentUser(updated);
                    setCurrentView("dashboard");
                  }}
                />
              )}

              {currentView === "dashboard" && (
                <DashboardPage
                  currentUser={currentUser}
                  onNavigate={(v) => setCurrentView(v)}
                  onOpenVoiceCheckIn={() => setVoiceModalOpen(true)}
                  onOpenFuelMate={() => setFuelMateOpen(true)}
                  checkIns={checkIns}
                  latestRisk={latestRisk}
                  baseline={baseline}
                />
              )}

              {currentView === "checkin" && (
                <CheckInPage
                  onCheckInSaved={handleCheckInSaved}
                  onOpenVoice={() => setVoiceModalOpen(true)}
                  existingCheckIn={checkIns[0] || null}
                />
              )}

              {currentView === "nutrition" && (
                <NutritionPage
                  checkIns={checkIns}
                  onOpenFuelMate={() => setFuelMateOpen(true)}
                  onNavigate={(v) => setCurrentView(v)}
                />
              )}

              {currentView === "workouts" && (
                <WorkoutPage
                  checkIns={checkIns}
                  baseline={baseline}
                  onNavigate={(v) => setCurrentView(v)}
                />
              )}

              {currentView === "sleep" && (
                <SleepPage
                  checkIns={checkIns}
                  baseline={baseline}
                  onNavigate={(v) => setCurrentView(v)}
                />
              )}

              {currentView === "analytics" && (
                <AnalyticsPage
                  checkIns={checkIns}
                  riskHistory={riskHistory}
                  baseline={baseline}
                />
              )}

              {currentView === "risk-assessment" && (
                <RiskAssessmentPage latestRisk={latestRisk} checkIns={checkIns} />
              )}

              {currentView === "wearables" && (
                <WearablesPage onNavigate={(v) => setCurrentView(v)} />
              )}

              {(currentView === "device" || currentView === "monitor") && (
                <WokwiMonitorPage
                  sensorData={sensorData}
                  connected={connected}
                  connecting={connecting}
                  lastUpdated={lastUpdated}
                  error={wsError}
                  history={sensorHistory}
                  alerts={sensorAlerts}
                  onReconnect={connectWebSocket}
                />
              )}

              {currentView === "report" && <WeeklyReportPage currentUser={currentUser} />}

              {currentView === "coach" && <CoachDashboardPage currentUser={currentUser} />}

              {currentView === "healthcare" && <HealthcarePage currentUser={currentUser} />}

              {currentView === "privacy" && (
                <PrivacyPage currentUser={currentUser} onAccountDeleted={handleLogout} />
              )}

              {currentView === "settings" && (
                <SettingsPage
                  theme={theme}
                  onThemeChange={(newTheme) => handleUpdatePreferences({ theme: newTheme })}
                  preferences={preferences}
                  onUpdatePreferences={handleUpdatePreferences}
                />
              )}

              {currentView === "notifications" && <NotificationsPage />}

              {currentView === "admin" && <AdminHealthPage />}

              {currentView === "ml" && <MLWorkbenchPage />}
            </ErrorBoundary>
          </div>
        </main>
      </div>

      {serverWaking && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: "18px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.92)",
            border: "1px solid rgba(56, 189, 248, 0.45)",
            color: "#bae6fd",
            padding: "8px 16px",
            borderRadius: "999px",
            fontSize: "12px",
            fontWeight: 500,
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.35)",
            backdropFilter: "blur(8px)",
            pointerEvents: "none",
          }}
        >
          Waking up server...
        </div>
      )}

      <button
        className="floating-ai-orb-btn"
        onClick={() => setFuelMateOpen(true)}
        title="Chat with FuelMate AI Assistant"
        aria-label="Open FuelMate AI Assistant"
      >
        <div className="orb-halo-pulse"></div>
        <div className="orb-core-3d">
          <Bot size={22} className="orb-icon-bot" />
          <span className="orb-status-dot"></span>
        </div>
        <div className="orb-label-content">
          <span className="orb-title">FuelMate AI</span>
          <span className="orb-subtitle">AI Assistant</span>
        </div>
      </button>

      <FuelMateDrawer
        isOpen={fuelMateOpen}
        onClose={() => setFuelMateOpen(false)}
        currentContext={{ latestCheckIn: checkIns[0] || null, latestRisk, sensorData }}
        preferences={preferences}
        onUpdatePreferences={handleUpdatePreferences}
        onReminderCreated={(reminders) => handleUpdatePreferences({ reminders })}
      />

      <VoiceCheckInModal
        isOpen={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        onSaveCheckIn={handleVoiceCheckInSave}
        preferences={preferences}
        onUpdatePreferences={handleUpdatePreferences}
        onReminderCreated={(reminders) => handleUpdatePreferences({ reminders })}
        latestRisk={latestRisk}
        latestCheckIn={checkIns[0] || null}
        sensorData={sensorData}
      />
    </div>
  );
}

export default App;
