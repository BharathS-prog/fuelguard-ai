import React from "react";
import {
  Activity,
  Shield,
  Watch,
  HeartPulse,
  Brain,
  Zap,
  ArrowRight,
  CheckCircle,
  FileText,
  Users,
  Cpu,
} from "lucide-react";

export function LandingPage({ onSelectRole, onExploreApp }) {
  return (
    <div className="landing-page-root">
      {/* Hero Section */}
      <section className="landing-hero">
        <div className="landing-hero-badge">
          <Zap size={14} className="icon-gold" />
          <span>ENTERPRISE SPORTS HEALTH & RECOVERY INTELLIGENCE</span>
        </div>

        <h1 className="landing-hero-title">
          Detect. Understand. <span className="highlight-gradient">Prevent.</span>
        </h1>

        <p className="landing-hero-subtitle">
          FuelGuard AI is a privacy-first sports health and wearable integration platform bridging daily fueling
          regularity, training workload, sleep architecture, and physiological telemetry into explainable decision
          support for active individuals, coaches, and sports nutritionists.
        </p>

        <div className="landing-hero-ctas">
          <button className="primary-button hero-cta-btn" onClick={() => onExploreApp("dashboard")}>
            Explore Athlete Experience <ArrowRight size={16} />
          </button>
          <button className="secondary-button" onClick={() => onExploreApp("device")}>
            <Cpu size={16} /> View ESP32 / Wokwi IoT Monitor
          </button>
        </div>

        <div className="landing-non-diagnostic-badge">
          <Shield size={14} />
          <span>
            Non-Diagnostic Prototype: Engineered as a sports wellness decision-support platform, not a medical device.
          </span>
        </div>
      </section>

      {/* Stakeholder Value Cards */}
      <section className="landing-stakeholders">
        <div className="section-header text-center">
          <h2>Engineered for High-Performance Stakeholders</h2>
          <p>Role-specific workflows designed for collaboration without sacrificing privacy</p>
        </div>

        <div className="stakeholder-grid">
          <div className="stakeholder-card">
            <div className="card-icon-wrap green">
              <Activity size={24} />
            </div>
            <h3>Athletes & Active People</h3>
            <p>
              Unified daily check-ins (manual & voice-assisted), meal regularity tracking, sleep-fatigue trends, and
              instant explainable recovery assessments.
            </p>
            <button className="text-link-btn" onClick={() => onSelectRole("athlete")}>
              Launch Athlete Persona &rarr;
            </button>
          </div>

          <div className="stakeholder-card">
            <div className="card-icon-wrap blue">
              <Users size={24} />
            </div>
            <h3>Coaches & Academies</h3>
            <p>
              Monitor consented athlete workload versus recovery scores, track team adherence, and log attributed
              training adjustments in real time.
            </p>
            <button className="text-link-btn" onClick={() => onSelectRole("coach")}>
              Launch Coach Persona &rarr;
            </button>
          </div>

          <div className="stakeholder-card">
            <div className="card-icon-wrap purple">
              <HeartPulse size={24} />
            </div>
            <h3>Sports Dietitians & Clinicians</h3>
            <p>
              Review longitudinal energy availability trends, verify data provenance and completeness, and author
              authorized clinical guidance.
            </p>
            <button className="text-link-btn" onClick={() => onSelectRole("healthcare")}>
              Launch Clinician Persona &rarr;
            </button>
          </div>

          <div className="stakeholder-card">
            <div className="card-icon-wrap gold">
              <Watch size={24} />
            </div>
            <h3>Wearable & Smartwatch Partners</h3>
            <p>
              Modular provider adapter architecture (Health Connect, HealthKit, Wear OS, Garmin, Simulated Band) with
              strict data normalization and provenance tagging.
            </p>
            <button className="text-link-btn" onClick={() => onExploreApp("wearables")}>
              Inspect Wearable Center &rarr;
            </button>
          </div>
        </div>
      </section>

      {/* Architecture Highlights */}
      <section className="landing-architecture-section">
        <div className="architecture-card-main">
          <div className="arch-text-col">
            <div className="arch-badge">PLATFORM ARCHITECTURE</div>
            <h2>Transparent Rule Engine & Grounded AI Intelligence</h2>
            <p>
              Unlike opaque black-box wellness apps, FuelGuard AI prioritizes mathematically bounded, explainable rule
              engine heuristics (0-100) before layering conversational intelligence and machine learning benchmarks.
            </p>

            <ul className="arch-feature-list">
              <li>
                <CheckCircle size={18} className="icon-green" />
                <span>
                  <strong>Strict Domain Separation:</strong> Athlete health and nutritional recovery intelligence is
                  strictly segregated from the ESP32 physical sensor safety demonstrator.
                </span>
              </li>
              <li>
                <CheckCircle size={18} className="icon-green" />
                <span>
                  <strong>Emergency Safety Precedence:</strong> Acute red-flag symptoms (chest pain, syncope, dyspnea)
                  immediately override standard scoring with local emergency dispatch guidance (112 / 911).
                </span>
              </li>
              <li>
                <CheckCircle size={18} className="icon-green" />
                <span>
                  <strong>Personal Moving Baseline:</strong> Evaluates training surges and sleep deficits against the
                  athlete's authentic 7-14 day moving history, flagging insufficient data transparently.
                </span>
              </li>
              <li>
                <CheckCircle size={18} className="icon-green" />
                <span>
                  <strong>FuelMate AI Assistant:</strong> Generative sports science guidance with server-side secret
                  isolation and deterministic fallback when offline.
                </span>
              </li>
            </ul>
          </div>

          <div className="arch-diagram-col">
            <div className="pipeline-flow-diagram">
              <div className="flow-node">
                <strong>01. Daily Ingestion</strong>
                <small>Manual Log / Speech Recognition / Wearables</small>
              </div>
              <div className="flow-connector">&#8595;</div>
              <div className="flow-node highlight">
                <strong>02. Normalization & Safety Gateway</strong>
                <small>Unit Validation / Red-Flag Emergency Triage</small>
              </div>
              <div className="flow-connector">&#8595;</div>
              <div className="flow-node">
                <strong>03. Explainable Risk Engine</strong>
                <small>8 Transparent Factor Weights (0-100 Bounded)</small>
              </div>
              <div className="flow-connector">&#8595;</div>
              <div className="flow-node">
                <strong>04. Multimodal Output</strong>
                <small>Dashboard / FuelMate AI / Coach & Clinician Reviews</small>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default LandingPage;
