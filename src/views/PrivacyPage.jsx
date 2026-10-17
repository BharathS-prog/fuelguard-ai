import React, { useState } from "react";
import { Shield, Download, Trash2, CheckCircle, AlertTriangle, FileText, Lock } from "lucide-react";
import { api } from "../api/client";

export function PrivacyPage({ currentUser, onAccountDeleted }) {
  const [downloading, setDownloading] = useState(false);
  const [purging, setPurging] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleExportData = async () => {
    setDownloading(true);
    setMessage("");
    setError("");

    try {
      const data = await api.getExportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fuelguard_personal_archive_${currentUser?.id || "athlete"}_${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setMessage("Complete personal data archive exported successfully.");
    } catch (err) {
      setError(`Export failed: ${err.message}`);
    } finally {
      setDownloading(false);
    }
  };

  const handlePurgeRecords = async () => {
    if (!window.confirm("Are you sure you want to delete all your historical check-in logs? Your account will remain active, but past entries will be erased.")) {
      return;
    }

    setPurging(true);
    setMessage("");
    setError("");

    try {
      const res = await api.deleteHealthRecords();
      if (res.success) {
        setMessage(res.message);
      }
    } catch (err) {
      setError(`Deletion failed: ${err.message}`);
    } finally {
      setPurging(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm("PERMANENT ACCOUNT ERASURE: This will permanently delete your account, authentication credentials, and all recovery records. This action cannot be undone.")) {
      return;
    }

    setDeletingAccount(true);
    setError("");

    try {
      const res = await api.deleteAccount();
      if (res.success) {
        alert("Your account and all personal records have been completely erased.");
        if (onAccountDeleted) onAccountDeleted();
      }
    } catch (err) {
      setError(`Account deletion failed: ${err.message}`);
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="privacy-view-root">
      <div className="view-header-row">
        <div>
          <h2>Privacy, Permissions & Health Data Governance</h2>
          <p className="subtext">
            Enforcing user data ownership, purpose-specific consent, and complete data portability.
          </p>
        </div>
        <div className="security-badge-pill">
          <Lock size={14} className="icon-green" />
          <span>DATA MINIMIZATION ENFORCED</span>
        </div>
      </div>

      {message && (
        <div className="auth-alert-box success">
          <CheckCircle size={16} />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="auth-alert-box error">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="privacy-cards-grid">
        {/* Right of Data Portability */}
        <div className="dash-card">
          <div className="card-header-row">
            <h4>Right to Data Portability (Export Archive)</h4>
            <span className="card-badge">JSON ARCHIVE</span>
          </div>

          <p>
            Download an exhaustive, machine-readable JSON archive containing all your personal check-ins, sleep
            architecture, training loads, risk scores, and normalized wearable telemetry.
          </p>

          <button
            className="primary-button export-btn"
            onClick={handleExportData}
            disabled={downloading}
          >
            <Download size={16} />
            {downloading ? "Preparing Archive..." : "Download Full Data Archive (JSON)"}
          </button>
        </div>

        {/* Right to Erasure / Purge */}
        <div className="dash-card danger-card">
          <div className="card-header-row">
            <h4>Right to Erasure (Purge Records)</h4>
            <span className="card-badge danger">PERMANENT</span>
          </div>

          <p>
            Delete all logged check-in entries, symptoms, and wearable telemetry while maintaining your active account.
          </p>

          <button
            className="secondary-button danger-btn"
            onClick={handlePurgeRecords}
            disabled={purging}
          >
            <Trash2 size={16} />
            {purging ? "Purging Records..." : "Purge All Health Records"}
          </button>
        </div>
      </div>

      {/* Account Deletion */}
      <div className="dash-card danger-card full-width-card">
        <div className="card-header-row">
          <h4>Permanent Account Erasure</h4>
          <span className="status-pill danger">IRREVERSIBLE</span>
        </div>

        <p>
          Permanently delete your user account, login credentials, consented relationships, and all associated personal
          health telemetry from FuelGuard AI servers.
        </p>

        <button
          className="danger-button"
          onClick={handleDeleteAccount}
          disabled={deletingAccount}
        >
          <Trash2 size={16} />
          {deletingAccount ? "Erasing Account..." : "Permanently Erase My Account"}
        </button>
      </div>

      {/* Regulatory & Compliance Declarations */}
      <div className="dash-card compliance-notice-card">
        <h4>Regulatory Compliance & Governance Scope</h4>
        <p>
          FuelGuard AI is built upon principles of purpose-specific consent, privacy by design, and strict least-privilege
          access control aligned with contemporary health data frameworks (such as India's DPDP Act and HIPAA technical
          safeguards).
        </p>
        <small className="subtle-note">
          Notice: Prototype implementation. Formal regulatory certification (e.g. CE mark, FDA clearance) requires scope-specific clinical audit.
        </small>
      </div>
    </div>
  );
}

export default PrivacyPage;
