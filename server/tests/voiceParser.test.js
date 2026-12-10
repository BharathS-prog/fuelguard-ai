const test = require("node:test");
const assert = require("node:assert");
const { parseVoiceTranscript } = require("../services/voiceParser");

test("Voice Natural Language Parser - Unit Tests", async (t) => {
  await t.test("Extracts multi-parameter spoken training report", () => {
    const transcript = "I slept 5 hours, skipped breakfast, trained football for 90 minutes, and my fatigue is 8";
    const result = parseVoiceTranscript(transcript);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.extracted.sleepHours, 5);
    assert.deepStrictEqual(result.extracted.skippedMeals, ["Breakfast"]);
    assert.strictEqual(result.extracted.activityType, "Football");
    assert.strictEqual(result.extracted.workoutDuration, 90);
    assert.strictEqual(result.extracted.fatigue, 8);
    assert.strictEqual(result.requiresReview, true);
  });

  await t.test("Extracts RPE and hydration in glasses", () => {
    const transcript = "workout was 45 mins running, effort was 8, drank 4 glasses of water, recovery shake after";
    const result = parseVoiceTranscript(transcript);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.extracted.workoutDuration, 45);
    assert.strictEqual(result.extracted.activityType, "Running");
    assert.strictEqual(result.extracted.perceivedIntensity, 8);
    assert.strictEqual(result.extracted.hydrationLiters, 1.0); // 4 * 0.25L = 1.0L
    assert.strictEqual(result.extracted.postWorkoutFueling, true);
  });

  await t.test("Extracts illness and injury flags", () => {
    const transcript = "feeling sick with fever, no training today, sleep 9 hours";
    const result = parseVoiceTranscript(transcript);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.extracted.hasIllnessOrInjury, true);
    assert.strictEqual(result.extracted.sleepHours, 9);
  });

  await t.test("Extracts colloquial / Tanglish phrasings", () => {
    const transcript = "kalai saapidala, thookam 6 hours, nalla tired";
    const result = parseVoiceTranscript(transcript);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.extracted.sleepHours, 6);
    assert.deepStrictEqual(result.extracted.skippedMeals, ["Breakfast"]);
    assert.strictEqual(result.extracted.fatigue, 8);
  });

  await t.test("Extracts natural phrasing with modifiers ('slept only five hours')", () => {
    const transcript = "I slept only five hours yesterday and I have football practice today";
    const result = parseVoiceTranscript(transcript);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.extracted.sleepHours, 5);
    assert.strictEqual(result.extracted.activityType, "Football");
  });
});
