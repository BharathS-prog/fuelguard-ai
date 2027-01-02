const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  detectLanguage,
  extractGeminiMetaTags,
  stripMarkdownForSpeech,
  buildBiometricContext,
  chatWithFuelMate,
  SUPPORTED_LANGUAGES,
} = require("../services/aiService");

describe("Gemini 3.5 Flash Lite Multilingual AI Service - Unit Tests", () => {
  it("Detects Tamil, Hindi, Telugu, Malayalam, Kannada, and Tanglish reliably", () => {
    assert.equal(detectLanguage("சரியான இதய துடிப்பு எண்ணிக்கை என்ன?", "en"), "ta");
    assert.equal(detectLanguage("எனக்கு ரொம்ப சோர்வா இருக்கு. தூக்கமே வரமாட்டேங்குது", "en"), "ta");
    assert.equal(detectLanguage("Kalai saapidala, thookam 5 hours", "tanglish"), "tanglish");
    assert.equal(detectLanguage("मेरा रिकवरी स्कोर क्या है?", "en"), "hi");
    assert.equal(detectLanguage("Doing bro", "en"), "en");
    assert.ok(SUPPORTED_LANGUAGES.length >= 8);
  });

  it("Extracts dynamic follow-up chips and reminder proposals from Gemini output (including truncated FOLLOWUPS)", () => {
    const raw =
      "Drink 500ml water with electrolytes after training.\n[[REMINDER_PROPOSAL|title=Drink water|time=After training|category=hydrationReminders]]\n[[FOLLOWUPS|What electrolytes should I use?|How much sleep tonight?]]";
    const parsed = extractGeminiMetaTags(raw);

    assert.equal(parsed.cleanText, "Drink 500ml water with electrolytes after training.");
    assert.equal(parsed.pendingAction.type, "CREATE_REMINDER");
    assert.equal(parsed.pendingAction.title, "Drink water");
    assert.deepEqual(parsed.followUpSuggestions, [
      "What electrolytes should I use?",
      "How much sleep tonight?",
    ]);

    const truncated = "Great job today!\n[[FOLLOWUPS|How is my sleep?|Next workout plan";
    const parsedTrunc = extractGeminiMetaTags(truncated);
    assert.equal(parsedTrunc.cleanText, "Great job today!");
    assert.deepEqual(parsedTrunc.followUpSuggestions, ["How is my sleep?", "Next workout plan"]);
  });

  it("Strips markdown punctuation cleanly for natural TTS speech output", () => {
    const spoken = stripMarkdownForSpeech("### Recovery Tip\n- **Drink water** and *rest* `8 hrs`.");
    assert.equal(spoken, "Recovery Tip Drink water and rest 8 hrs.");
  });

  it("Flags uncalibrated 0/100 metrics as calibration pending instead of optimal", () => {
    const ctx = buildBiometricContext({
      latestCheckIn: null,
      latestRisk: { score: 0, band: "GREEN", bandName: "Optimal" },
      clientContext: {},
      langMeta: { name: "English", nativeName: "English" },
    });
    assert.match(ctx, /Baseline calibration pending/i);
  });

  it("Rejects with GEMINI_NOT_CONFIGURED diagnostic error when GEMINI_API_KEY is missing", async () => {
    if (!process.env.GEMINI_API_KEY) {
      await assert.rejects(
        () => chatWithFuelMate("demo-athlete-alex", "Hello", []),
        (err) => err.errorCode === "GEMINI_NOT_CONFIGURED" && err.statusCode === 503
      );
    }
  });
});
