import React, { useState } from "react";
import { Lock, Mail, User, Shield, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { api, setStoredToken, setStoredUser } from "../api/client";
import { DEMO_USERS } from "../components/RoleSwitcher";

export function AuthPage({ onAuthSuccess, onCancel }) {
  const [tab, setTab] = useState("login"); // 'login' | 'register' | 'recover'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("athlete");
  const [sport, setSport] = useState("Track & Field");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    setLoading(true);

    try {
      if (tab === "login") {
        const res = await api.login(email, password);
        if (res.success && res.token) {
          setStoredToken(res.token);
          setStoredUser(res.user);
          onAuthSuccess(res.user);
        }
      } else if (tab === "register") {
        const res = await api.register({
          email,
          password,
          name,
          role,
          sport,
        });
        if (res.success && res.token) {
          setStoredToken(res.token);
          setStoredUser(res.user);
          onAuthSuccess(res.user);
        }
      } else if (tab === "recover") {
        await apiRequest("/auth/recover", { method: "POST", body: { email } });
        setSuccessMessage("Password reset instructions have been initiated if the account exists.");
      }
    } catch (err) {
      setError(err.message || "Authentication failed. Please verify your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = async (demoUser) => {
    setEmail(demoUser.email);
    setPassword("Password123!");
    setLoading(true);
    setError("");

    try {
      const res = await api.login(demoUser.email, "Password123!");
      if (res.success && res.token) {
        setStoredToken(res.token);
        setStoredUser(res.user);
        onAuthSuccess(res.user);
      }
    } catch {
      // Local fallback for quick demo testing
      const mockUser = {
        id: `demo-${demoUser.role}`,
        name: demoUser.name,
        email: demoUser.email,
        role: demoUser.role,
        sport: "Sports Health",
        consentGranted: true,
      };
      setStoredUser(mockUser);
      onAuthSuccess(mockUser);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-root">
      <div className="auth-card-container">
        <div className="auth-card-header text-center">
          <h2>FuelGuard AI Access Portal</h2>
          <p>Secure, role-based authentication and consent governance</p>
        </div>

        <div className="auth-tabs-row">
          <button
            className={`auth-tab-btn ${tab === "login" ? "active" : ""}`}
            onClick={() => {
              setTab("login");
              setError("");
            }}
          >
            Sign In
          </button>
          <button
            className={`auth-tab-btn ${tab === "register" ? "active" : ""}`}
            onClick={() => {
              setTab("register");
              setError("");
            }}
          >
            Create Account
          </button>
          <button
            className={`auth-tab-btn ${tab === "recover" ? "active" : ""}`}
            onClick={() => {
              setTab("recover");
              setError("");
            }}
          >
            Reset Access
          </button>
        </div>

        {error && (
          <div className="auth-alert-box error">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {successMessage && (
          <div className="auth-alert-box success">
            <CheckCircle2 size={16} />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {tab === "register" && (
            <>
              <div className="form-field-group">
                <label>Full Name</label>
                <div className="input-with-icon">
                  <User size={16} />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Alex Carter"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-field-group">
                <label>Primary Role</label>
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="athlete">Athlete / Active Individual</option>
                  <option value="coach">Coach / Sports Academy Director</option>
                  <option value="healthcare">Healthcare Professional / Sports Dietitian</option>
                  <option value="admin">Platform Administrator</option>
                </select>
              </div>

              <div className="form-field-group">
                <label>Sport or Focus Area</label>
                <input
                  type="text"
                  placeholder="e.g. Football, Running, Swimming"
                  value={sport}
                  onChange={(e) => setSport(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="form-field-group">
            <label>Email Address</label>
            <div className="input-with-icon">
              <Mail size={16} />
              <input
                type="email"
                required
                placeholder="name@organization.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {tab !== "recover" && (
            <div className="form-field-group">
              <label>Password (min 8 characters)</label>
              <div className="input-with-icon">
                <Lock size={16} />
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
          )}

          <button type="submit" className="primary-button auth-submit-btn" disabled={loading}>
            {loading ? "Verifying..." : tab === "login" ? "Sign In to Dashboard" : tab === "register" ? "Complete Registration" : "Send Reset Instructions"}
          </button>
        </form>

        {/* Quick Demo Stakeholder Launchers */}
        <div className="quick-demo-logins-section">
          <div className="divider-label">
            <span>OR INSTANT DEMO SIGN-IN</span>
          </div>

          <div className="demo-credentials-grid">
            {DEMO_USERS.map((u) => {
              const Icon = u.icon;
              return (
                <button
                  key={u.role}
                  className="quick-demo-card-btn"
                  onClick={() => handleQuickDemoLogin(u)}
                  disabled={loading}
                  type="button"
                >
                  <div className="quick-demo-icon" style={{ color: u.color }}>
                    <Icon size={16} />
                  </div>
                  <div className="quick-demo-info">
                    <strong>{u.name}</strong>
                    <small>{u.title}</small>
                  </div>
                  <ArrowRight size={14} className="arrow-subtle" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;
