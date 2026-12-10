import React, { useState, useEffect } from "react";
import { Watch, RefreshCw, Smartphone, CheckCircle, AlertTriangle, ShieldCheck, Cpu, ArrowUpRight } from "lucide-react";
import { api } from "../api/client";

export function WearablesPage({ onNavigate }) {
  const [devices, setDevices] = useState([]);
  const [observations, setObservations] = useState([]);
  const [providers, setProviders] = useState({});
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");

  const fetchData = async () => {
    setLoading(true);
    try {
      const [devRes, obsRes, provRes] = await Promise.all([
        api.getWearableDevices(),
        api.getWearableObservations({ limit: 40 }),
        api.getWearableProviders(),
      ]);

      if (devRes.success) setDevices(devRes.devices || []);
      if (obsRes.success) setObservations(obsRes.observations || []);
      if (provRes.success) setProviders(provRes.providers || {});
    } catch (err) {
      console.warn("Failed to fetch wearable telemetry:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleTriggerSimulatedSync = async () => {
    setSyncing(true);
    setMessage("");
    try {
      const res = await api.triggerSimulation(7);
      if (res.success) {
        setMessage(res.message);
        fetchData();
      }
    } catch (err) {
      setMessage(`Simulation sync error: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="wearables-view-root">
      <div className="view-header-row">
        <div>
          <h2>Wearable & Smartwatch Integration Center</h2>
          <p className="subtext">
            Modular provider adapters, normalized observation schema, and telemetry provenance governance.
          </p>
        </div>
        <button
          className="primary-button"
          onClick={handleTriggerSimulatedSync}
          disabled={syncing}
        >
          <RefreshCw size={16} className={syncing ? "spin" : ""} />
          {syncing ? "Synchronizing Telemetry..." : "Trigger Simulated Sync (7 Days)"}
        </button>
      </div>

      {message && (
        <div className="auth-alert-box success">
          <CheckCircle size={16} />
          <span>{message}</span>
        </div>
      )}

      {/* Connected Devices Grid */}
      <div className="wearable-devices-grid">
        <div className="dash-card device-item-card active-device">
          <div className="card-header-row">
            <span className="card-badge">ACTIVE DEMONSTRATOR</span>
            <span className="provenance-tag simulated">[SIMULATED PROVENANCE]</span>
          </div>

          <div className="device-hero-row">
            <Watch size={36} className="icon-gold" />
            <div>
              <h3>FuelGuard Simulated Band</h3>
              <p>Firmware v1.4.2-SIM &bull; Battery 94%</p>
            </div>
          </div>

          <p className="device-desc">
            Generates realistic physiological time-series (Steps, Resting HR, HRV rMSSD, Sleep Stages, SpO2) without
            fabricating fake paired Bluetooth hardware.
          </p>

          <div className="device-status-footer">
            <span className="status-indicator-dot online"></span>
            <span>Status: Ready & Synchronized</span>
          </div>
        </div>

        {/* ESP32 Hardware Demonstration Card */}
        <div className="dash-card device-item-card hardware-device">
          <div className="card-header-row">
            <span className="card-badge">HARDWARE DEMONSTRATOR</span>
            <span className="provenance-tag iot">[ESP32 / WOKWI IOT]</span>
          </div>

          <div className="device-hero-row">
            <Cpu size={36} className="icon-pink" />
            <div>
              <h3>ESP32 Physical Safety Node</h3>
              <p>Port 3002 &bull; Serial Bridge &bull; OLED Display</p>
            </div>
          </div>

          <p className="device-desc">
            Isolated laboratory sensor channel measuring temperature and 3-axis motion. Kept strictly separate from
            biological health records.
          </p>

          <div className="device-status-footer">
            <button className="text-link-subtle" onClick={() => onNavigate("device")}>
              Open Live IoT Monitor &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* Provider Adapter Specifications & Platform Roadmap */}
      <div className="dash-card">
        <div className="card-header-row">
          <h4>Partner Integration Pathways & Architecture Status</h4>
          <span className="subtext">Documented capability interfaces for enterprise partners</span>
        </div>

        <div className="provider-adapters-table-wrap">
          <table className="custom-data-table">
            <thead>
              <tr>
                <th>Provider Ecosystem</th>
                <th>Integration Pathway</th>
                <th>Supported Metrics</th>
                <th>Current Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Android Health Connect</strong></td>
                <td>Native Android SDK (androidx.health.connect)</td>
                <td>Steps, Heart Rate, Resting HR, Sleep</td>
                <td>
                  <span className="status-pill pending">ADAPTER SPECIFIED (Pending Partner APK)</span>
                </td>
              </tr>
              <tr>
                <td><strong>Apple HealthKit</strong></td>
                <td>iOS HealthKit Framework & Apple Watch bridge</td>
                <td>Steps, Heart Rate, HRV, Sleep Duration</td>
                <td>
                  <span className="status-pill pending">ADAPTER SPECIFIED (Pending iOS Bridge)</span>
                </td>
              </tr>
              <tr>
                <td><strong>Wear OS</strong></td>
                <td>Direct Sensor Service / Health Services API</td>
                <td>Real-Time Exercise HR, Calories, Active Mins</td>
                <td>
                  <span className="status-pill pending">ADAPTER SPECIFIED (Pending Pairing)</span>
                </td>
              </tr>
              <tr>
                <td><strong>Garmin Health API</strong></td>
                <td>Cloud REST OAuth2 Enterprise Gateway</td>
                <td>Daily Summary, SpO2, HRV Status</td>
                <td>
                  <span className="status-pill pending">PENDING ENTERPRISE CREDENTIALS</span>
                </td>
              </tr>
              <tr>
                <td><strong>FuelGuard Simulated Band</strong></td>
                <td>Internal In-Memory Simulation Suite</td>
                <td>All 7 Normalized Biomarkers</td>
                <td>
                  <span className="status-pill active">OPERATIONAL (TEST DEMO)</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Normalized Observation Stream */}
      <div className="dash-card history-table-card">
        <div className="card-header-row">
          <h4>Normalized Internal Observation Records ({observations.length})</h4>
          <small>Validated against physiological ranges [min, max] with timestamp normalization</small>
        </div>

        <div className="history-table-responsive">
          <table className="custom-data-table">
            <thead>
              <tr>
                <th>Metric Type</th>
                <th>Value & Unit</th>
                <th>Timestamp (UTC)</th>
                <th>Source Provider</th>
                <th>Quality Status</th>
              </tr>
            </thead>
            <tbody>
              {observations.slice(0, 15).map((obs) => (
                <tr key={obs.id}>
                  <td><strong>{obs.metricType}</strong></td>
                  <td>{obs.numericValue} {obs.unit}</td>
                  <td>{new Date(obs.startTimestamp).toLocaleString()}</td>
                  <td>{obs.source}</td>
                  <td>
                    <span className={`status-pill ${obs.dataQualityStatus === "verified" ? "active" : "simulated"}`}>
                      {obs.dataQualityStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default WearablesPage;
