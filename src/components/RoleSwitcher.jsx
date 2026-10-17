import React from "react";
import { UserCheck, Activity, Award, Stethoscope, Shield, Cpu } from "lucide-react";

export const DEMO_USERS = [
  {
    role: "athlete",
    name: "Alex Carter",
    email: "alex@fuelguard.ai",
    title: "Track & Football Athlete",
    icon: Activity,
    color: "#10b981",
  },
  {
    role: "coach",
    name: "Coach Sarah Jenkins",
    email: "coach.sarah@fuelguard.ai",
    title: "High Performance Coach",
    icon: Award,
    color: "#3b82f6",
  },
  {
    role: "healthcare",
    name: "Dr. Marcus Vance",
    email: "dr.vance@fuelguard.ai",
    title: "Sports Nutritionist & Clinician",
    icon: Stethoscope,
    color: "#8b5cf6",
  },
  {
    role: "admin",
    name: "System Admin",
    email: "admin@fuelguard.ai",
    title: "Platform Administrator",
    icon: Shield,
    color: "#f59e0b",
  },
];

export function RoleSwitcher({ currentUser, onSwitchRole, currentView, onViewChange }) {
  return (
    <div className="demo-header-banner">
      <div className="demo-banner-left">
        <span className="demo-tag">DEMO PROTOTYPE</span>
        <span className="demo-desc">
          Decision-support & wearable integration system for sports technology partners
        </span>
      </div>

      <div className="role-switcher-container">
        <span className="switcher-label">View Persona:</span>
        <div className="role-buttons-group">
          {DEMO_USERS.map((demo) => {
            const Icon = demo.icon;
            const isActive = currentUser?.email === demo.email;
            return (
              <button
                key={demo.role}
                className={`role-pill-btn ${isActive ? "active" : ""}`}
                onClick={() => onSwitchRole(demo)}
                title={`Switch to ${demo.name} (${demo.title})`}
              >
                <Icon size={14} style={{ color: demo.color }} />
                <span>{demo.name.split(" ")[0]} ({demo.role})</span>
              </button>
            );
          })}

          <button
            className={`role-pill-btn iot-pill ${currentView === "device" || currentView === "monitor" ? "active" : ""}`}
            onClick={() => onViewChange("device")}
            title="Switch directly to ESP32 / Wokwi Hardware Sensor Demo"
          >
            <Cpu size={14} style={{ color: "#ec4899" }} />
            <span>ESP32 / Wokwi IoT</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default RoleSwitcher;
