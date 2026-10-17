# FuelGuard AI &mdash; Security, Privacy & Health Data Governance

## 1. Core Principles

FuelGuard AI is architected as a privacy-by-design prototype with strict technical safeguards for handling personal, athletic, and physiological telemetry:

1. **Data Minimization:** Only fields directly relevant to athletic fueling and recovery decision support are collected.
2. **Explicit, Granular Consent:** Data sharing with coaches or sports dietitians requires opt-in athlete authorization with defined scopes and revocability.
3. **Least Privilege Authorization:** Roles alone do not grant access to user records; server-side resource ownership or active consent is enforced on every endpoint.
4. **Zero Client-Side Secret Leakage:** All API keys (e.g., Gemini, JWT secrets) are stored exclusively in server environment variables.
5. **No Medical Device Claims:** Technical security does not substitute for clinical regulatory certification.

---

## 2. Technical Security Controls

### Authentication & Password Security
- Passwords are encrypted using **bcrypt** with 10 salt rounds before persistence. Plaintext passwords are never stored or logged.
- Session tokens are issued as cryptographically signed **JSON Web Tokens (JWT)** with 7-day expiration.
- Brute-force protection is enforced on authentication routes (`POST /api/auth/*`) via `express-rate-limit` (20 attempts per 15 minutes).

### HTTP Security Headers & Cross-Origin Controls
- **Helmet Middleware:** Enforces modern HTTP security headers including XSS filters, frameguard, and DNS prefetch controls.
- **CORS Protection:** Configured with whitelist controls (`CORS_ORIGIN`) preventing unauthorized origin script access.
- **Payload Limits:** Strict 2MB body limit on JSON parsing preventing Denial-of-Service through memory exhaustion.

### Data Ownership & Consent Enforcement
Server-side middleware (`requireOwnershipOrConsent`) validates every read and write:
```javascript
// Verification order:
1. Is the authenticated user the owner of this record? -> ALLOW
2. Is the user an administrator? -> ALLOW
3. Is the user a Coach or Clinician with an ACTIVE consented relationship? -> ALLOW with audit log
4. Otherwise -> DENY (HTTP 403 Forbidden)
```

---

## 3. Privacy Rights & Data Portability

### Right to Portability (Data Export)
- Athletes can download their complete record archive at any time via `GET /api/privacy/export`.
- The output is formatted as clean, structured JSON containing all check-ins, sleep architecture, training loads, risk scores, and wearable telemetry.

### Right to Erasure (Purge & Account Deletion)
- **Purge Health Records:** `DELETE /api/privacy/records` removes all check-in entries and wearable telemetry while maintaining user login credentials.
- **Permanent Account Erasure:** `DELETE /api/privacy/account` cascades across all collections, wiping authentication credentials, relationships, notes, and telemetry.

### Security Audit Trail
- High-impact events (`ACCOUNT_REGISTERED`, `USER_LOGIN`, `CONSENT_GRANTED`, `CONSENT_REVOKED`, `PROFESSIONAL_RECORD_REVIEW`, `DATA_EXPORT_REQUESTED`) are written to an immutable audit collection with timestamps, user IDs, and origin IPs.

---

## 4. Regulatory Governance Declarations

### Compliance Statement
- **India DPDP Act (Digital Personal Data Protection Act, 2023):** Technical implementation aligns with provisions for verifiable consent, data principal withdrawal rights, and specified purpose limitation.
- **HIPAA Technical Safeguards (45 CFR § 164.312):** Features role-based access control, transmission security, audit logging, and automated session invalidation.
- **Non-Diagnostic Disclaimer:** FuelGuard AI is an athletic decision-support tool. Implementing these security controls does **NOT** constitute medical device certification (e.g., FDA 510(k), EU MDR, or CDSCO approval). Any medical deployment requires formal clinical validation and institutional ethics board review.
