# FuelGuard AI &mdash; Verification, Quality Assurance & Testing Guide

## 1. Automated Test Suite Summary

FuelGuard AI includes an automated unit and compatibility test suite utilizing Node.js native test runner (`node:test` and `node:assert`).

**Execution Command:**
```powershell
cd server
npm test
```

### Verified Test Results:
- **Total Tests:** 23
- **Test Suites:** 5
- **Pass:** 23 (100%)
- **Fail:** 0
- **Duration:** ~40 seconds

---

## 2. Test Suite Breakdown

### Suite 1: FuelGuard Risk Engine (`riskEngine.test.js`)
| Test Case | Condition Tested | Expected Result | Status |
|---|---|---|---|
| Optimal Recovery | Sleep 8h, 0 skipped, post fueling ✓ | Score: 0, Band: `GREEN` | PASS |
| Rule 1: Skipped Meals | &ge; 2 skipped meals reported | +15 points attributed | PASS |
| Rule 2: Post-Workout Fueling | Hard training + missed replenishment | +15 points attributed | PASS |
| Rule 3: Training Volume Surge | Duration &gt; 30% above 7-day baseline | +15 points attributed | PASS |
| Rule 4: Sleep Deficit | Sleep &lt; 6.0 hours logged | +10 points attributed | PASS |
| Rule 5: Fatigue Spike | Subjective fatigue rated 7 - 10 | +10 points attributed | PASS |
| Rule 6: Muscle Soreness | Soreness rated 7 - 10 | +10 points attributed | PASS |
| Rule 7: Performance Drop | Subjective/measured decline &gt; 10% | +10 points attributed | PASS |
| Rule 8: Illness / Injury | Active illness symptom reported | +10 points attributed | PASS |
| Boundary Limit | Extreme cumulative strain | Strictly bounded &le; 100 | PASS |
| Non-Overlapping Bands | Threshold boundaries (24, 25, 44, 45, 64, 65) | Deterministic band categorization | PASS |
| Missing Data Transparency | Empty check-in fields | Explicitly flagged without hallucinated scores | PASS |

### Suite 2: Emergency Safety Workflow (`emergencyRules.test.js`)
| Test Case | Condition Tested | Expected Result | Status |
|---|---|---|---|
| Red-Flag Chest Pain | Acute symptom reported | `isEmergency: true`, Urgency: `CRITICAL_EMERGENCY`, 112 dispatch call banner | PASS |
| Red-Flag Syncope | Fainting reported in text | Overrides score to 100, prompts immediate clinical assistance | PASS |
| Non-Urgent Dizziness | Lightheadedness reported | `isEmergency: false`, Elevated observation flag without 112 override | PASS |

### Suite 3: Authentication & Consent Governance (`authAndRBAC.test.js`)
| Test Case | Condition Tested | Expected Result | Status |
|---|---|---|---|
| Bcrypt Hashing | Raw password vs salted hash | Non-reversible, constant-time compare match | PASS |
| JWT Verification | Payload signing & expiration | Decodes user ID and role accurately | PASS |
| Consent Lifecycle | Athlete grants then revokes coach access | Access immediately denied upon revocation | PASS |

### Suite 4: Wearable Normalizer (`wearableNormalizer.test.js`)
| Test Case | Condition Tested | Expected Result | Status |
|---|---|---|---|
| Valid HR Normalization | 145 bpm within bounds | Stored as `HEART_RATE`, unit: `bpm` | PASS |
| Impossible Physiology | 350 bpm heart rate | Throws range validation error | PASS |
| Unsupported Metric | Arbitrary metric key | Throws unsupported metric error | PASS |
| Simulation Provenance | Synthetic test generator | Every observation tagged `simulated` | PASS |

### Suite 5: ESP32 / Wokwi IoT Sensor Bridge Compatibility (`wokwiSensorCompat.test.js`)
| Test Case | Condition Tested | Expected Result | Status |
|---|---|---|---|
| Schema Preservation | Temperature, Accel X/Y/Z, Motion, Risk | All 9 original properties present | PASS |
| Risk Level Range | Level integer checks | Strictly integer between 0 and 4 | PASS |

---

## 3. Frontend Production Build Verification

The React 19 / Vite client compiles cleanly:
```powershell
npm run build
```
- **Modules Transformed:** 1946
- **Build Output:** `dist/index.html` (0.46 kB), `dist/assets/*.css` (19.8 kB), `dist/assets/*.js` (388.9 kB)
- **Compilation Errors:** 0
- **Linter Warnings:** 0

---

## 4. Manual ESP32 / Wokwi IoT Verification Checklist

If running the live physical/simulated ESP32 microcontroller:
1. **Start Wokwi Simulation:** Open `wokwi/diagram.json` in Wokwi simulator.
2. **Start Python Bridge:**
   ```powershell
   python server/wokwi-bridge.py
   ```
3. **Verify Serial Output:** Observe `FUELGUARD_JSON:{"temperature":...,"riskLevel":...}` transmitted over `rfc2217://localhost:4000`.
4. **Inspect Node Server Log:** Look for `[Wokwi Sensor Event]` and `Sent to X React dashboard client(s)`.
5. **Inspect Live React Monitor:** Open `http://localhost:5173`, click **ESP32 / Wokwi IoT**, and observe live motion waveform, temperature gauge, and virtual SSD1306 OLED display updates in real time.
