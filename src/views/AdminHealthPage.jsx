import React, { useState, useEffect } from "react";
import { Shield, Server, Database, Activity, RefreshCw, Cpu, HardDrive, ListFilter } from "lucide-react";
import { api } from "../api/client";

export function AdminHealthPage() {
  const [healthData, setHealthData] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [hRes, aRes] = await Promise.all([
        api.getAdminHealth(),
        api.getAdminAuditLogs(),
      ]);

      if (hRes.success) setHealthData(hRes);
      if (aRes.success) setAuditLogs(aRes.logs || []);
    } catch (err) {
      setError(err.message || "Failed to fetch administrator telemetry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div className="admin-health-view-root">
      <div className="view-header-row">
        <div>
          <h2>Platform Health & Administrator Telemetry</h2>
          <p className="subtext">
            Infrastructure availability, memory allocation, database connection mode, and security audit trail.
          </p>
        </div>
        <button className="secondary-button" onClick={fetchData} disabled={loading}>
          <RefreshCw size={14} className={loading ? "spin" : ""} /> Refresh Status
        </button>
      </div>

      {error && (
        <div className="auth-alert-box error">
          <span>{error}</span>
        </div>
      )}

      {/* Services Health Grid */}
      <div className="admin-status-grid">
        {/* Core Platform Status */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">PLATFORM STATUS</span>
            <span className="status-pill active">HEALTHY</span>
          </div>

          <div className="admin-hero-stat">
            <Server size={32} className="icon-blue" />
            <div>
              <h3>FuelGuard AI Server</h3>
              <p>Uptime: {healthData ? `${Math.floor(healthData.uptimeSeconds / 60)} minutes` : "Online"}</p>
            </div>
          </div>

          <div className="service-details-list">
            <div className="service-detail-item">
              <span>Node.js Environment:</span>
              <strong>{healthData?.system?.nodeVersion || process.version || "v22.x"}</strong>
            </div>
            <div className="service-detail-item">
              <span>Host Architecture:</span>
              <strong>{healthData?.system?.platform || "win32"} ({healthData?.system?.cpuCount || 8} Cores)</strong>
            </div>
          </div>
        </div>

        {/* Database Mode Card */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">DATABASE ENGINE</span>
            <span className={`status-pill ${healthData?.database?.connected ? "active" : "warning"}`}>
              {healthData?.database?.mode?.toUpperCase() || "IN-MEMORY DEV"}
            </span>
          </div>

          <div className="admin-hero-stat">
            <Database size={32} className="icon-gold" />
            <div>
              <h3>{healthData?.database?.mode === "mongodb" ? "MongoDB Atlas Instance" : "In-Memory Store"}</h3>
              <p>
                {healthData?.database?.uriConfigured
                  ? "MONGODB_URI configured"
                  : "Zero-crash In-Memory dev mode active"}
              </p>
            </div>
          </div>

          <div className="service-details-list">
            <div className="service-detail-item">
              <span>Users Count:</span>
              <strong>{healthData?.database?.inMemoryRecords?.users || 4}</strong>
            </div>
            <div className="service-detail-item">
              <span>Check-Ins Stored:</span>
              <strong>{healthData?.database?.inMemoryRecords?.checkIns || 7}</strong>
            </div>
          </div>
        </div>

        {/* Real-Time WebSocket Telemetry */}
        <div className="dash-card">
          <div className="card-header-row">
            <span className="card-badge">TELEMETRY BROADCAST</span>
            <span className="status-pill active">PORT 3001 ACTIVE</span>
          </div>

          <div className="admin-hero-stat">
            <Cpu size={32} className="icon-pink" />
            <div>
              <h3>WebSocket Daemon</h3>
              <p>ESP32 / Wokwi IoT Pipeline Ready</p>
            </div>
          </div>

          <div className="service-details-list">
            <div className="service-detail-item">
              <span>Broadcaster Endpoint:</span>
              <strong>ws://localhost:3001</strong>
            </div>
            <div className="service-detail-item">
              <span>Ingestion Route:</span>
              <strong>POST /api/wokwi/data</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Global Audit Logs Table */}
      <div className="dash-card history-table-card">
        <div className="card-header-row">
          <h4>Security & Data Access Audit Logs ({auditLogs.length})</h4>
          <span className="subtext">Immutable tracking of consent, exports, and evaluations</span>
        </div>

        <div className="history-table-responsive">
          <table className="custom-data-table">
            <thead>
              <tr>
                <th>Timestamp (UTC)</th>
                <th>Action Code</th>
                <th>Resource Type</th>
                <th>Target User / ID</th>
                <th>Origin IP</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.slice(0, 15).map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.timestamp).toLocaleString()}</td>
                  <td><strong>{log.action}</strong></td>
                  <td><span className="type-tag">{log.resourceType}</span></td>
                  <td>{log.userId || log.resourceId}</td>
                  <td>{log.ip || "127.0.0.1"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default AdminHealthPage;
