const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  detectLanguage,
  getDeterministicResponse,
  SUPPORTED_LANGUAGES,
} = require("../services/aiService");

describe("Multilingual & Conversational FuelMate AI - Unit Tests", () => {
  it("Detects Tamil script and Tanglish reliably", () => {
    assert.equal(detectLanguage("என் recovery நிலை என்ன?", "en"), "ta");
    assert.equal(detectLanguage("Kalai saapidala, thookam 5 hours", "en"), "ta");
    assert.equal(detectLanguage("Show my recovery status", "en"), "en");
    assert.equal(detectLanguage("मेरा रिकवरी स्कोर क्या है?", "en"), "hi");
  });

  it("Handles conversational sleep + training query in English and Tamil", () => {
    const enRes = getDeterministicResponse(
      "I slept only 5 hours yesterday and I have football practice today",
      {},
      "en"
    );
    assert.match(enRes.text, /5 hours/i);
    assert.match(enRes.text, /Follow-up/i);

    const taRes = getDeterministicResponse(
      "நேற்று 5 மணி நேரம் மட்டுமே தூங்கினேன், இன்று கால்பந்து பயிற்சி உள்ளது",
      {},
      "ta"
    );
    assert.equal(taRes.language, "ta");
    assert.match(taRes.text, /5 மணி நேரம்/);
  });

  it("Proposes a confirmation-gated reminder when asked to remind", () => {
    const res = getDeterministicResponse("Remind me to drink water after training", {}, "en");
    assert.ok(res.pendingAction);
    assert.equal(res.pendingAction.type, "CREATE_REMINDER");
    assert.equal(res.pendingAction.category, "hydrationReminders");
  });

  it("Triggers emergency safety escalation in both English and Tamil", () => {
    const enEmergency = getDeterministicResponse("I have chest pain during training", {}, "en");
    assert.equal(enEmergency.isEmergency, true);
    assert.match(enEmergency.text, /112/);

    const taEmergency = getDeterministicResponse("எனக்கு நெஞ்சு வலி வருகிறது", {}, "ta");
    assert.equal(taEmergency.isEmergency, true);
    assert.match(taEmergency.text, /112/);
  });

  it("Honesty check: flags unconfigured Gemini provider for non-fallback languages", () => {
    const hiRes = getDeterministicResponse("मेरा स्कोर बताओ", {}, "hi");
    assert.equal(hiRes.providerMode, "fallback");
    assert.match(hiRes.text, /GEMINI_API_KEY/);
    assert.ok(SUPPORTED_LANGUAGES.length >= 8);
  });
});
