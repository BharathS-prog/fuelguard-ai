# FuelGuard AI &mdash; REST & WebSocket API Documentation

**Base HTTP Endpoint:** `http://localhost:3001`  
**WebSocket Endpoint:** `ws://localhost:3001`  
**Authentication Scheme:** Bearer JWT in `Authorization` header (`Authorization: Bearer <token>`)

---

## 1. Authentication & User Governance (`/api/auth`)

### POST `/api/auth/register`
Creates an athlete, coach, healthcare, or admin account.
- **Request Body:**
  ```json
  {
    "name": "Alex Carter",
    "email": "alex@fuelguard.ai",
    "password": "Password123!",
    "role": "athlete | coach | healthcare | admin",
    "sport": "Track & Field"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "token": "eyJhbGciOi...",
    "user": { "id": "...", "name": "...", "email": "...", "role": "athlete" }
  }
  ```

### POST `/api/auth/login`
Authenticates user credentials and issues a signed JWT token.
- **Request Body:** `{ "email": "...", "password": "..." }`
- **Response (200 OK):** `{ "success": true, "token": "...", "user": { ... } }`

### GET `/api/auth/me`
Retrieves authenticated user profile.
- **Headers:** `Authorization: Bearer <token>`
- **Response (200 OK):** `{ "success": true, "user": { ... } }`

### POST `/api/auth/consent`
Updates granular privacy consent scopes.
- **Request Body:**
  ```json
  {
    "consentGranted": true,
    "scopes": ["training_load", "recovery_trends", "wearable_telemetry"]
  }
  ```

---

## 2. Daily Check-Ins & Fueling (`/api/checkins`)

### POST `/api/checkins`
Records a daily check-in and immediately calculates an explainable risk assessment.
- **Request Body:**
  ```json
  {
    "date": "2026-10-16",
    "activityType": "Football Scrimmage",
    "workoutDuration": 75,
    "perceivedIntensity": 8,
    "skippedMeals": ["Breakfast"],
    "mealRegularity": "irregular",
    "postWorkoutFueling": true,
    "hydrationLiters": 2.8,
    "sleepHours": 5.8,
    "sleepQuality": 7,
    "fatigue": 7,
    "soreness": 6,
    "symptoms": ["heavy legs"],
    "performanceChange": "declined"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "checkIn": { "id": "...", "workload": 600, ... },
    "riskAssessment": {
      "score": 45,
      "band": "ORANGE",
      "bandName": "Moderate Under-recovery Risk",
      "contributingFactors": [ ... ],
      "recommendations": [ ... ]
    }
  }
  ```

### GET `/api/checkins`
Lists user's historical check-ins with pagination and date filtering.
- **Query Parameters:** `limit=30`, `startDate=2026-10-01`, `endDate=2026-10-16`

### GET `/api/checkins/baseline`
Returns the athlete's 7-14 day rolling personal baseline and anomaly detection flags.
- **Query Parameters:** `days=7`

---

## 3. Explainable Risk Engine (`/api/risk`)

### GET `/api/risk/latest`
Returns user's most recent risk assessment with full factor breakdown.

### GET `/api/risk/history`
Returns chronological risk scores and band transitions.

### POST `/api/risk/evaluate`
Previews rule engine scoring on an arbitrary payload without persisting.

### GET `/api/risk/bands`
Returns documented risk band thresholds (Green 0-24, Yellow 25-44, Orange 45-64, Red 65-100).

---

## 4. Wearable & Smartwatch Integration (`/api/wearables`)

### GET `/api/wearables/devices`
Lists user's connected and simulated devices.

### POST `/api/wearables/simulate`
Triggers simulated wearable telemetry ingestion (clearly labelled with `[SIMULATED]` provenance).
- **Request Body:** `{ "days": 7 }`

### GET `/api/wearables/observations`
Queries normalized telemetry observations.
- **Query Parameters:** `metricType=HEART_RATE`, `limit=50`

### POST `/api/wearables/ingest`
Ingests raw partner telemetry through the physiological normalizer and range validator.

---

## 5. FuelMate Conversational AI (`/api/ai`)

### POST `/api/ai/chat`
Conversational endpoint grounded in user's authorized check-in logs.
- **Request Body:** `{ "message": "What should I eat post-workout?", "history": [] }`
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "response": {
      "text": "...",
      "provider": "Google Gemini 1.5 | FuelMate Deterministic Engine",
      "isEmergency": false,
      "timestamp": "..."
    }
  }
  ```

---

## 6. Voice Assistant NLP (`/api/voice`)

### POST `/api/voice/parse`
Parses spoken transcripts into structured check-in parameters.
- **Request Body:** `{ "transcript": "I slept 5 hours, skipped breakfast, trained football for 90 minutes, fatigue 8" }`
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "result": {
      "extracted": { "sleepHours": 5, "skippedMeals": ["Breakfast"], "workoutDuration": 90, "activityType": "Football", "fatigue": 8 },
      "requiresReview": true,
      "spokenSummary": "..."
    }
  }
  ```

---

## 7. Professional Workflows (`/api/professional`)

### GET `/api/professional/roster`
Returns consented athletes for logged-in coach or clinician.

### GET `/api/professional/athletes/:athleteId/summary`
Returns consented longitudinal health overview.

### POST `/api/professional/athletes/:athleteId/notes`
Logs an attributed professional observation note.

### POST `/api/professional/consent-grant`
Athlete grants explicit data sharing consent to a professional.

### POST `/api/professional/consent-revoke`
Athlete immediately revokes sharing access.

---

## 8. Reports & Privacy (`/api/reports` & `/api/privacy`)

### GET `/api/reports/weekly`
Compiles 7-day comprehensive summary with completion rate, volume, and recovery trends.

### GET `/api/privacy/export`
Exports complete personal health archive as downloadable JSON.

### DELETE `/api/privacy/records`
Purges all check-in and wearable records while maintaining user account.

### DELETE `/api/privacy/account`
Permanently erases user account and all associated telemetry.

---

## 9. Machine Learning Workbench (`/api/ml`)

### POST `/api/ml/train`
Executes reproducible training pipeline on synthetic athletic dataset (80/20 split, seed 42).

### GET `/api/ml/status`
Returns model artifact, feature weights, confusion matrix, and rule engine comparison.

### POST `/api/ml/predict`
Calculates recovery strain probability for given athletic features.

---

## 10. Backward-Compatible ESP32 / Wokwi IoT Sensor Routes

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Root server status, mode, latestData, historyCount |
| `GET` | `/api/data` | Returns `latestData` sensor object |
| `GET` | `/api/wokwi/status` | Returns `latestData` sensor object |
| `GET` | `/api/history?limit=100` | Returns recent sensor readings array |
| `GET` | `/api/events?limit=100` | Returns recent hardware risk-level transition events |
| `POST` | `/api/wokwi/data` | Ingests sensor JSON from Python bridge & broadcasts via WebSocket |

---

## 11. WebSocket Telemetry Protocol (`ws://localhost:3001`)

- **On Connection:** Server immediately transmits latest sensor telemetry JSON:
  ```json
  {
    "temperature": 22.0,
    "accelerationX": 0.0,
    "accelerationY": 0.0,
    "accelerationZ": 9.81,
    "motion": 0.0,
    "riskLevel": 0,
    "riskName": "STABLE",
    "message": "Normal operation",
    "buzzerSilenced": false,
    "timestamp": "2026-10-16T12:00:00.000Z"
  }
  ```
- **Broadcast:** Whenever `POST /api/wokwi/data` is called, the updated reading is dispatched to all active dashboard WebSocket clients in real time.
