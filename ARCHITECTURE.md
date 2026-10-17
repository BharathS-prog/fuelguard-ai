# FuelGuard AI &mdash; System Architecture & Technical Specification

## 1. Architectural Philosophy

FuelGuard AI is designed with three core architectural pillars:
1. **Explainable Decision Support over Black Boxes:** All athlete recovery scoring is computed via a transparent, deterministic rule-based engine (0-100) before layering conversational AI or machine learning benchmarks.
2. **Strict Domain Segregation:** Biological athlete health records are strictly separated from IoT/hardware demonstrator channels (ESP32/Wokwi).
3. **Emergency Precedence:** Acute clinical red-flag symptoms bypass routine athletic scoring and trigger urgent dispatch guidance immediately.

---

## 2. Multi-Tier System Architecture

```
+-------------------------------------------------------------------------------+
|                             CLIENT TIER (React 19)                            |
|                                                                               |
|  [Athlete Dashboard]  [Daily Check-In]  [Voice Modal]  [FuelMate AI Drawer]   |
|  [Coach Roster]  [Clinician Review]  [Wearable Center] [ESP32 Wokwi Monitor]  |
+---------------------------------------+---------------------------------------+
                                        |
                 +----------------------+----------------------+
                 | (REST JSON API)                             | (WebSocket ws://:3001)
                 v                                             v
+---------------------------------------+   +-----------------------------------+
|          API & MIDDLEWARE TIER        |   |       HARDWARE TELEMETRY TIER     |
|                                       |   |                                   |
| - Helmet & CORS Security              |   | - WebSocket Server (Port 3001)    |
| - Express Rate Limiters               |   | - Wokwi Serial Bridge (Port 4000) |
| - JWT Auth & Role-Based Access        |   | - Real-Time Accel / Temp Stream   |
| - Ownership & Consent Gatekeeper      |   | - SSD1306 Virtual OLED Driver     |
+-------------------+-------------------+   +-----------------+-----------------+
                    |                                         |
                    v                                         v
+---------------------------------------+   +-----------------------------------+
|         BUSINESS LOGIC SERVICES       |   |      IOT BUFFER & TRANSITION      |
|                                       |   |                                   |
| - Explainable Risk Engine (v1.0.0)    |   | - History Buffer (Max 100)        |
| - Emergency Safety Rule Evaluator     |   | - Risk Event Transistor (L0-L4)   |
| - Moving Baseline Engine (7-14 Days)  |   | - Buzzer Silencing State Tracker  |
| - Wearable Observation Normalizer     |   +-----------------------------------+
| - FuelMate AI (Gemini + Deterministic)|
| - Voice Transcript NL Parser          |
| - Weekly Report & PDF Generator       |
| - Synthetic ML Model Workbench        |
+-------------------+-------------------+
                    |
                    v
+-------------------------------------------------------------------------------+
|                            STORAGE & PERSISTENCE TIER                         |
|                                                                               |
|   Primary: MongoDB Atlas (Mongoose with Schemas, Indexes & Validation)        |
|   Fallback: In-Memory Dev Store (Zero-Crash Thread-Safe Collections)          |
+-------------------------------------------------------------------------------+
```

---

## 3. Strict Domain Segregation

| Dimension | Domain A: Athlete Recovery Intelligence | Domain B: ESP32 / Wokwi IoT Demonstrator |
|---|---|---|
| **Subject** | Living human athlete / active individual | ESP32 micro-controller & simulated sensors |
| **Telemetry** | Meals, hydration, sleep hours, subjective fatigue | DS18B20 ambient temp, MPU6050 3-axis accel |
| **Risk Metrics** | FuelGuard Recovery Score (0 - 100, Bounded) | Hardware Safety Risk Level (0 to 4) |
| **Protocol** | Authenticated REST JSON (`Bearer <JWT>`) | Plaintext JSON over WebSocket & HTTP POST |
| **Health Impact** | Nutrition & recovery decision support | Laboratory demonstration / equipment safety |
| **Cross-Contamination** | **STRICTLY FORBIDDEN:** Temperature and motion readings are NEVER used to infer athlete fatigue or calorie burn. |

---

## 4. FuelGuard Explainable Risk Engine (v1.0.0)

The core risk engine operates on transparent, non-diagnostic heuristics with strict bounds [0, 100]:

```
Total Risk Score = MIN(100, MAX(0, SUM(Triggered Rules)))
```

### Demonstration Rules & Penalties:
1. **Two or more skipped meals:** `+15 pts` (Inadequate carbohydrate/glycogen availability)
2. **No post-workout food after hard training (RPE >= 7 or dur >= 75 min):** `+15 pts` (Impaired muscle protein synthesis window)
3. **Training duration >30% above 7-day personal baseline:** `+15 pts` (Acute volume surge)
4. **Sleep duration below 6.0 hours:** `+10 pts` (Restricts slow-wave physical recovery)
5. **Subjective fatigue rated 7 - 10:** `+10 pts` (Central nervous system exhaustion)
6. **Muscle soreness rated 7 - 10:** `+10 pts` (Extensive localized tissue micro-trauma)
7. **Performance decline >10% vs baseline:** `+10 pts` (Inability to sustain expected outputs)
8. **Repeated illness or injury reported:** `+10 pts` (Compounded energetic & immune strain)

### Configurable Non-Overlapping Bands:
- **GREEN (0 - 24):** Optimal Recovery & Fueling Balance
- **YELLOW (25 - 44):** Mild Recovery Strain / Fueling Irregularity
- **ORANGE (45 - 64):** Moderate Under-recovery / Relative Energy Strain
- **RED (65 - 100):** High Fatigue & Fueling Deficit Risk

---

## 5. Emergency Safety Workflow

```
Athlete Logs Symptoms (Check-In / Voice / Text)
                     |
                     v
   [Scan for Acute Red-Flag Symptoms]
   - Chest pain or tightness
   - Unexplained fainting / syncope
   - Severe shortness of breath (dyspnea)
   - Acute confusion or disorientation
   - Heat stroke symptoms
                     |
        +------------+------------+
        |                         |
   (YES: Red Flag)           (NO: Standard)
        |                         |
        v                         v
+------------------------+  +------------------------+
| PRIORITY OVERRIDE      |  | Standard Risk Engine   |
| - Score Set to 100 RED |  | - Compute 8 rules      |
| - Prominent Banner     |  | - Output band & advice |
| - 112 / 911 Call CTA   |  +------------------------+
| - Halt all exercise    |
| - Do NOT substitute    |
|   food/water for care  |
+------------------------+
```

---

## 6. Wearable Data Normalization Pipeline

Raw telemetry from diverse partners (Android Health Connect, Apple HealthKit, Garmin, Simulator) is converted into a unified schema:
```json
{
  "id": "uuid-v4",
  "userId": "athlete-id",
  "deviceOrProviderId": "simulated_wearable_suite",
  "metricType": "HEART_RATE | STEPS | RESTING_HEART_RATE | HEART_RATE_VARIABILITY | SLEEP_DURATION | ACTIVE_CALORIES | SPO2",
  "numericValue": 54.0,
  "unit": "bpm | count | ms | hours | kcal | %",
  "startTimestamp": "2026-10-16T08:00:00.000Z",
  "endTimestamp": "2026-10-16T08:00:00.000Z",
  "source": "SIMULATED | EXTERNAL_PROVIDER",
  "sampleType": "instant | summary | average",
  "dataQualityStatus": "verified | simulated | stale",
  "syncTimestamp": "2026-10-16T08:05:00.000Z"
}
```

Physiological range filters reject corrupt values (e.g. HR outside `[30, 240]` bpm or SpO2 outside `[70, 100]`%).
