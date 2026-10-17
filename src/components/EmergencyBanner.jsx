import React from "react";
import { AlertTriangle, PhoneCall, ShieldAlert, X } from "lucide-react";

export function EmergencyBanner({ emergencyData, onDismiss }) {
  if (!emergencyData || !emergencyData.isEmergency) return null;

  const alert = emergencyData.emergencyAlert?.actionBanner || emergencyData.actionBanner || {
    title: "URGENT MEDICAL ATTENTION RECOMMENDED",
    message: "Potentially acute symptoms reported. Please seek immediate professional medical attention.",
    instructions: [
      "Contact local emergency dispatch (112 / 911) or proceed to the nearest emergency medical department.",
      "Cease all athletic training and exertion immediately.",
      "Do NOT substitute food, water, or sports supplements for clinical assessment.",
    ],
  };

  const emergencyNumber = emergencyData.emergencyNumber || "112";

  return (
    <div className="emergency-banner-root" role="alert" aria-live="assertive">
      <div className="emergency-banner-content">
        <div className="emergency-icon-container">
          <ShieldAlert className="emergency-pulse-icon" size={28} />
        </div>

        <div className="emergency-text-body">
          <div className="emergency-header">
            <h4>{alert.title}</h4>
            <span className="emergency-badge">PRIORITY CLINICAL OVERRIDE</span>
          </div>

          <p className="emergency-summary">{alert.message}</p>

          {alert.instructions && alert.instructions.length > 0 && (
            <ul className="emergency-instructions-list">
              {alert.instructions.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ul>
          )}

          <div className="emergency-actions">
            <a href={`tel:${emergencyNumber}`} className="emergency-call-btn">
              <PhoneCall size={16} />
              Call Emergency Dispatch ({emergencyNumber})
            </a>
            <span className="emergency-disclaimer-text">
              FuelGuard AI is a wellness decision-support prototype, NOT an emergency response system.
            </span>
          </div>
        </div>

        {onDismiss && (
          <button
            className="emergency-dismiss-btn"
            onClick={onDismiss}
            title="Acknowledge and dismiss banner"
            aria-label="Dismiss alert"
          >
            <X size={18} />
          </button>
        )}
      </div>
    </div>
  );
}

export default EmergencyBanner;
