/**
 * Automated Unit Tests for Authentication, Password Hashing, and Consent Control
 */
const { test, describe } = require("node:test");
const assert = require("node:assert");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { config } = require("../config/env");
const Storage = require("../models/storage");

describe("Authentication & RBAC - Unit Tests", () => {
  test("Password hashing produces salted non-reversible hashes", async () => {
    const rawPassword = "StrongPassword2026!";
    const hash = await bcrypt.hash(rawPassword, 10);

    assert.notStrictEqual(hash, rawPassword);
    const matches = await bcrypt.compare(rawPassword, hash);
    assert.strictEqual(matches, true);

    const wrongMatches = await bcrypt.compare("WrongPassword", hash);
    assert.strictEqual(wrongMatches, false);
  });

  test("JWT tokens encode user ID and role correctly", () => {
    const payload = { userId: "user-123", email: "athlete@test.com", role: "athlete" };
    const token = jwt.sign(payload, config.JWT_SECRET, { expiresIn: "1h" });

    const decoded = jwt.verify(token, config.JWT_SECRET);
    assert.strictEqual(decoded.userId, "user-123");
    assert.strictEqual(decoded.role, "athlete");
  });

  test("Athlete can grant and revoke consent for coaches", async () => {
    const athlete = await Storage.createUser({
      id: "athlete-consent-test",
      name: "Test Athlete",
      email: "athlete-consent@test.com",
      passwordHash: "dummy",
      role: "athlete",
    });

    const coach = await Storage.createUser({
      id: "coach-consent-test",
      name: "Test Coach",
      email: "coach-consent@test.com",
      passwordHash: "dummy",
      role: "coach",
    });

    const rel = await Storage.createRelationship({
      athleteId: athlete.id,
      professionalId: coach.id,
      professionalRole: "coach",
      status: "active",
      scopes: ["training_load"],
    });

    assert.strictEqual(rel.status, "active");

    const updated = await Storage.updateRelationship(rel.id, { status: "revoked" });
    assert.strictEqual(updated.status, "revoked");

    const activeList = await Storage.getRelationshipsForProfessional(coach.id);
    assert.ok(!activeList.some((r) => r.id === rel.id), "Revoked relationship must not be in active roster");
  });
});
