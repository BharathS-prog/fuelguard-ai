# FuelGuard AI
## Enterprise-Grade Sports Health, Recovery Intelligence & Wearable Integration Platform

> **Tagline:** Detect. Understand. Prevent.  
> **Positioning:** Sports wellness and athletic decision-support prototype—not a medical device or diagnostic clinical replacement.

---

## 1. Executive Overview

**FuelGuard AI** is a privacy-first sports technology and wearable integration platform bridging daily fueling cadence, training load management, sleep architecture, and physiological telemetry into explainable decision support.

Designed for collaboration with:
- **Athletes and Active Individuals:** Daily check-ins (manual & voice-assisted), meal regularity tracking, personal baseline tracking, and instant recovery explanations.
- **Coaches and Sports Academies:** Team workload balance, adherence tracking, and attributed training adjustment logging.
- **Sports Dietitians & Healthcare Clinicians:** Longitudinal energy availability oversight, data provenance audit, and attributed clinical observations.
- **Wearable Technology Partners:** Normalized telemetry ingestion (Health Connect, HealthKit, Wear OS, Garmin, Simulated Band) with explicit data quality statuses.
- **IoT & Laboratory Sensor Teams:** Preserved backward-compatible ESP32 and Wokwi hardware safety monitor (isolated from athlete biological health data).

---

## 2. Platform Architecture & Separation of Concerns

```
                                +-----------------------------+
                                |      FuelGuard AI UI        |
                                | (React 19 + Vite Frontend)  |
                                +--------------+--------------+
                                               |
                     +-------------------------+-------------------------+
                     |                                                   |
                     v (HTTP REST / JWT)                                 v (WebSocket ws://localhost:3001)
     +--------------------------------+                  +--------------------------------+
     |   Athlete & Health Platform    |                  |  ESP32 / Wokwi IoT Safety Node |
     |  (Recovery Intelligence Suite) |                  | (Isolated Hardware Laboratory) |
     +--------------------------------+                  +--------------------------------+
     | - Auth & Role-Based Access     |                  | - Temperature Sensor (DS18B20) |
     | - Explainable Risk Engine (v1) |                  | - 3-Axis Accel / IMU (MPU6050) |
     | - Personal Moving Baseline     |                  | - Motion Index & Buzzer Mute   |
     | - FuelMate Conversational AI   |                  | - SSD1306 Virtual OLED Screen  |
     | - Wearable Data Normalizer     |                  | - Backward-Compatible Endpoints|
     | - Weekly Report PDF Generator  |                  | - Python Bridge (Port 4000)    |
     +--------------------------------+                  +--------------------------------+
                     |                                                   |
                     +-------------------------+-------------------------+
                                               |
                                +--------------v--------------+
                                |      Persistence Engine     |
                                |  (MongoDB Atlas / In-Memory |
                                |    Dev Store Fallback)      |
                                +-----------------------------+
```

---

## 3. Quick Start Guide (Windows Powershell)

### Prerequisites
- Node.js v18+ (tested on Node v22)
- Python 3.10+ (for Wokwi serial bridge)
- Modern Web Browser (Chrome / Edge recommended for Web Speech recognition)

### Service Ports Summary
| Service | Port | Description |
|---|---|---|
| Frontend (Vite) | `http://localhost:5173` | React 19 Executive UI |
| Backend Server | `http://localhost:3001` | Express API & WebSocket Telemetry Server |
| Wokwi IoT Bridge | `rfc2217://localhost:4000` | Python Serial RFC2217 Bridge to ESP32 |

---

### Step 1: Environment Configuration
Copy `.env.example` to `.env` in both root and `server/`:
```powershell
Copy-Item .env.example .env
Copy-Item server/.env.example server/.env
```

### Step 2: Start the Backend Server
```powershell
cd server
npm install
npm start
```
*Note: If no `MONGODB_URI` is configured, FuelGuard AI boots into high-performance In-Memory Dev Mode so all services, WebSocket telemetry, and demo accounts function immediately with zero external dependencies.*

### Step 3: Start the Frontend Application
In a second terminal:
```powershell
npm install
npm run dev
```
Open **http://localhost:5173** in your browser.

---

## 4. Pre-Seeded Demonstration Personas

FuelGuard AI features a one-click persona switcher in the top banner:

| Persona | Name | Email | Password | Primary Workflow |
|---|---|---|---|---|
| **Athlete** | Alex Carter | `alex@fuelguard.ai` | `Password123!` | Daily check-in, voice check-in, FuelMate AI, sleep & workouts |
| **Coach** | Coach Sarah Jenkins | `coach.sarah@fuelguard.ai` | `Password123!` | Consented athlete roster, team workload, attributed coaching notes |
| **Clinician** | Dr. Marcus Vance | `dr.vance@fuelguard.ai` | `Password123!` | Longitudinal health trends, provenance audit, clinical observations |
| **Admin** | System Admin | `admin@fuelguard.ai` | `Password123!` | System telemetry, memory usage, database status, audit trail |
| **IoT Demo** | ESP32 Wokwi Node | *Direct view* | N/A | Live WebSocket telemetry, motion & temperature charts, OLED screen |

---

## 5. Verification & Automated Tests

Run the comprehensive automated unit and compatibility test suite:
```powershell
cd server
npm test
```
**Test Results: 28 passed, 0 failed across 6 test suites:**
- `riskEngine.test.js` (11 tests: all 8 scoring rules, boundary bounding, non-overlapping bands, missing data indicators)
- `emergencySafety.test.js` (3 tests: acute red-flag overrides, 112 dispatch banner, non-urgent distinction)
- `authAndRBAC.test.js` (3 tests: salted bcrypt hashing, JWT token creation, athlete-coach consent grants/revocations)
- `wearableNormalizer.test.js` (4 tests: range validation, metric constraints, simulated data tagging)
- `wokwiSensorCompat.test.js` (2 tests: exact sensor telemetry schema and riskLevel preservation)
- `voiceParser.test.js` (4 tests: natural language extraction, hydration in glasses/liters, RPE, illness/injury flags, Tanglish phrasing)

### ESP32 / Wokwi Serial Telemetry Bridge
Run the Python serial bridge to relay real-time telemetry from Wokwi or hardware:
```powershell
# With live Wokwi simulation running in diagram.json (RFC2217 port 4000):
python wokwi/serial_bridge.py

# Standalone simulation mode (no hardware or Wokwi tab required):
python wokwi/serial_bridge.py --simulate
```
*Tip: You can also use the interactive **⚡ Telemetry Generator toolbar** directly on the ESP32 IoT Monitor page in the web app to inject test states (🟢 Safe Baseline, 🟡 Warning, 🔴 Critical Hazard) and toggle live WebSocket pulsing without touching the terminal.*

---

## 6. Visual Design System & Spatial Architecture

The platform features a modern **3D spatial cyber-athletics aesthetic**:
- **Palette**: Deep void canvas (`#040914`), obsidian surfaces (`#0a1324`), elevated cyber cards (`#0e1b33`) accented by Cyber Emerald (`#00f5a0`), Electric Cyan (`#00d2ff`), Safety Amber (`#ffb703`), and Crimson Critical (`#ff3366`).
- **3D Depth & Specular Lighting**: Realistic depth with `--shadow-3d-card`, `--shadow-3d-raised`, top inset specular edges (`1px solid rgba(255, 255, 255, 0.08)`), and subtle ambient glow rings.
- **Dynamic Floating FuelMate AI Orb**: 3D floating orb in the bottom-right corner with concentric pulsing neon halos (`pulseOrbHalo`), hover physics, and full keyboard accessibility.
- **Holographic 3D Risk Gauge**: Precision SVG dial with dual-stop neon radial gradient, metallic tick markers, and elevated pedestal ring.
- **Generous Free-Space Alignment**: Desktop and tablet layouts feature structured 32px/48px container padding and clean grid separation to eliminate visual clutter.

---

## 7. Project Documentation Index

- [ARCHITECTURE.md](file:///c:/Users/Bharath/fuelguard-ai/ARCHITECTURE.md) &mdash; Detailed system design, data flows, and state management.
- [API_DOCUMENTATION.md](file:///c:/Users/Bharath/fuelguard-ai/API_DOCUMENTATION.md) &mdash; Complete REST API contracts, schemas, and WebSocket protocols.
- [SECURITY_AND_PRIVACY.md](file:///c:/Users/Bharath/fuelguard-ai/SECURITY_AND_PRIVACY.md) &mdash; Data minimization, consent controls, DPDP/HIPAA technical safeguards.
- [WEARABLE_INTEGRATION.md](file:///c:/Users/Bharath/fuelguard-ai/WEARABLE_INTEGRATION.md) &mdash; Normalized telemetry format, partner adapters, and simulation guidelines.
- [TESTING.md](file:///c:/Users/Bharath/fuelguard-ai/TESTING.md) &mdash; Test coverage breakdown and execution instructions.
- [DEPLOYMENT.md](file:///c:/Users/Bharath/fuelguard-ai/DEPLOYMENT.md) &mdash; Production deployment instructions and environment configuration.

---

## 7. Legal & Clinical Disclaimer

FuelGuard AI is a wellness decision-support and educational prototype. It is **NOT** a medical device, clinical diagnostic tool, or replacement for qualified healthcare. The system does not diagnose or screen for RED-S, eating disorders, anemia, hormonal disorders, or cardiac conditions. If you experience chest pain, fainting, or acute shortness of breath, immediately contact emergency medical services (112 / 911).
