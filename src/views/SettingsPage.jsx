import React, { useState } from "react";
import { Settings, Sun, Moon, Eye, Bell, Globe, CheckCircle } from "lucide-react";

export function SettingsPage({ theme, onThemeChange }) {
  const [unitSystem, setUnitSystem] = useState("metric");
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="settings-view-root">
      <div className="view-header-row">
        <div>
          <h2>Settings & Accessibility</h2>
          <p className="subtext">
            Interface appearance, high-contrast accessibility tokens, measurement units, and notification preferences.
          </p>
        </div>
      </div>

      {saved && (
        <div className="auth-alert-box success">
          <CheckCircle size={16} />
          <span>Settings saved successfully.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="settings-cards-grid">
        {/* Appearance & Themes */}
        <div className="dash-card">
          <h4>Visual Theme & Contrast</h4>
          <p className="subtext">Select an interface theme optimized for your lighting environment.</p>

          <div className="theme-options-grid">
            <button
              type="button"
              className={`theme-card-option ${theme === "dark" ? "selected" : ""}`}
              onClick={() => onThemeChange("dark")}
            >
              <Moon size={24} className="icon-blue" />
              <strong>Sleek Dark Mode</strong>
              <small>Default high-tech aesthetic (#07111f)</small>
            </button>

            <button
              type="button"
              className={`theme-card-option ${theme === "contrast" ? "selected" : ""}`}
              onClick={() => onThemeChange("contrast")}
            >
              <Eye size={24} className="icon-gold" />
              <strong>High Contrast Mode</strong>
              <small>Accessible black & high-contrast outlines</small>
            </button>

            <button
              type="button"
              className={`theme-card-option ${theme === "light" ? "selected" : ""}`}
              onClick={() => onThemeChange("light")}
            >
              <Sun size={24} className="icon-gold" />
              <strong>Clean Light Mode</strong>
              <small>High daylight visibility theme</small>
            </button>
          </div>
        </div>

        {/* Measurement Units */}
        <div className="dash-card">
          <h4>Measurement System</h4>
          <p className="subtext">Choose preferred units for hydration, temperature, and training.</p>

          <div className="form-field-group">
            <label>Units of Measurement</label>
            <div className="radio-pills-row">
              <button
                type="button"
                className={`pill-toggle ${unitSystem === "metric" ? "selected" : ""}`}
                onClick={() => setUnitSystem("metric")}
              >
                Metric (Liters, °C, km)
              </button>
              <button
                type="button"
                className={`pill-toggle ${unitSystem === "imperial" ? "selected" : ""}`}
                onClick={() => setUnitSystem("imperial")}
              >
                Imperial (Ounces, °F, mi)
              </button>
            </div>
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="dash-card">
          <h4>Alerts & Reminders</h4>
          <p className="subtext">Configure in-app notification cadence and quiet hours.</p>

          <div className="toggle-setting-row">
            <div>
              <strong>Daily Check-In Reminders</strong>
              <small>Evening notification to complete recovery check-in</small>
            </div>
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
            />
          </div>

          <div className="toggle-setting-row">
            <div>
              <strong>Restorative Quiet Hours (10 PM &mdash; 7 AM)</strong>
              <small>Silence non-urgent wellness notifications during sleep</small>
            </div>
            <input
              type="checkbox"
              checked={quietHoursEnabled}
              onChange={(e) => setQuietHoursEnabled(e.target.checked)}
            />
          </div>
        </div>

        <div className="settings-footer-row">
          <button type="submit" className="primary-button">
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
}

export default SettingsPage;
