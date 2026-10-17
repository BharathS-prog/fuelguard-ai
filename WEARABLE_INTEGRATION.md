# FuelGuard AI &mdash; Wearable & Smartwatch Integration Specification

## 1. Integration Philosophy

Wearable and smartwatch integration in FuelGuard AI adheres to strict data integrity standards:
- **No Fabricated Live Telemetry:** Synthetic demo data is explicitly tagged as `[SIMULATED]`.
- **Documented Partner Interfaces:** Outlines real platform requirements (SDKs, permissions, credentials) rather than inventing hypothetical web Bluetooth connections.
- **Strict Normalization:** All vendor formats are mapped to an internal observation schema with unit and physiological range validation.

---

## 2. Normalized Internal Observation Format

Every wearable record ingested into the platform adheres to this schema:

| Field | Type | Required | Description | Example |
|---|---|---|---|---|
| `id` | String (UUID) | Yes | Unique observation identifier | `"c7a912d0-..."` |
| `userId` | String | Yes | Target athlete ID | `"demo-athlete-alex"` |
| `deviceOrProviderId` | String | Yes | Provider adapter identifier | `"android_health_connect"` |
| `metricType` | Enum | Yes | Standardized metric key | `"HEART_RATE"` |
| `numericValue` | Number | Yes | Numeric reading | `54.0` |
| `unit` | String | Yes | Metric unit | `"bpm"` |
| `startTimestamp` | ISO 8601 | Yes | Start of sample / event (UTC) | `"2026-10-16T08:00:00.000Z"` |
| `endTimestamp` | ISO 8601 | No | End of window (for intervals) | `"2026-10-16T08:05:00.000Z"` |
| `source` | String | Yes | Origin provider tag | `"EXTERNAL_PROVIDER"` |
| `sampleType` | Enum | Yes | `instant` / `summary` / `average` | `"summary"` |
| `dataQualityStatus` | Enum | Yes | `verified` / `simulated` / `stale` | `"verified"` |
| `syncTimestamp` | ISO 8601 | Yes | Synchronization time (UTC) | `"2026-10-16T08:06:12.000Z"` |

---

## 3. Supported Metrics & Physiological Validation Bounds

Values outside plausible physiological ranges are rejected by the normalizer:

| Metric Key | Unit | Min Value | Max Value | Normalization Rule |
|---|---|---|---|---|
| `STEPS` | `count` | 0 | 120,000 | Cumulative daily counter |
| `HEART_RATE` | `bpm` | 30 | 240 | Sampled pulse rate |
| `RESTING_HEART_RATE` | `bpm` | 32 | 120 | Morning resting baseline |
| `HEART_RATE_VARIABILITY` | `ms` | 5 | 250 | Root mean square of successive differences (rMSSD) |
| `SLEEP_DURATION` | `hours` | 0.5 | 20.0 | Total restorative sleep duration |
| `ACTIVE_CALORIES` | `kcal` | 0 | 10,000 | Net active energy expenditure |
| `SPO2` | `%` | 70 | 100 | Peripheral capillary oxygen saturation |

---

## 4. Provider Ecosystem Status & Roadmap

```
                                  +------------------------------------+
                                  |    FuelGuard Ingestion Gateway     |
                                  |  (POST /api/wearables/ingest)      |
                                  +-----------------+------------------+
                                                    |
             +-----------------------+--------------+--------------+-----------------------+
             |                       |                             |                       |
             v                       v                             v                       v
+------------------------+ +------------------------+ +------------------------+ +------------------------+
| Android Health Connect | |    Apple HealthKit     | |    Garmin Health API   | | FuelGuard Simulator    |
| (Native Android Client)| |  (Native iOS Bridge)   | |  (Cloud OAuth2 Gateway)| |  (In-Memory Testband)  |
| Status: Specified      | | Status: Specified      | | Status: Partner Creds  | | Status: OPERATIONAL    |
+------------------------+ +------------------------+ +------------------------+ +------------------------+
```

### 1. Android Health Connect
- **Package:** `androidx.health.connect.client`
- **Requirements:** Native Android companion app, Android 14+ or Health Connect app installed, runtime permission grant.
- **Current Status:** Documented adapter specification ready for companion APK integration.

### 2. Apple HealthKit
- **Framework:** `HealthKit.framework` (iOS / watchOS)
- **Requirements:** Signed iOS application with HealthKit entitlement, `NSHealthShareUsageDescription` in `Info.plist`.
- **Current Status:** Documented adapter specification ready for iOS bridge deployment.

### 3. Garmin Health API
- **Protocol:** Cloud-to-Cloud REST webhooks over TLS with OAuth2 Bearer authorization.
- **Requirements:** Garmin Health Developer enterprise license agreement.
- **Current Status:** Endpoint schema documented; awaits partner production credentials.

### 4. FuelGuard Simulated Band (Demo)
- **Status:** **Fully Operational.** Generates realistic physiological waveforms with clear `[SIMULATED]` provenance tagging for pilot demonstrations.

---

## 5. Partner Integration Checklist

For wearable hardware and platform partners planning pilot deployments:
1. [ ] Confirm supported metric mappings against the table above.
2. [ ] Verify timestamp alignment to UTC ISO 8601.
3. [ ] Configure OAuth2 callback or companion app bridge to `POST /api/wearables/ingest`.
4. [ ] Implement deduplication using `(userId, metricType, startTimestamp)`.
5. [ ] Pass data quality indicator (`verified` for genuine hardware, `simulated` for emulator feeds).
