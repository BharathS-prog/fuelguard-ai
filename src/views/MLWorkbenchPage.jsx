import React, { useState, useEffect } from "react";
import { Brain, Play, CheckCircle, AlertTriangle, ShieldCheck, BarChart2, Sparkles } from "lucide-react";
import { api } from "../api/client";

export function MLWorkbenchPage() {
  const [modelData, setModelData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [training, setTraining] = useState(false);
  const [testFeatures, setTestFeatures] = useState({
    sleepHours: 5.5,
    durationSurgePct: 40,
    skippedMeals: 2,
    postWorkoutFueling: false,
    fatigue: 8,
    soreness: 7,
    hydrationLiters: 2.0,
  });
  const [prediction, setPrediction] = useState(null);
  const [predicting, setPredicting] = useState(false);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await api.getMLStatus();
      if (res.success && res.model) {
        setModelData(res.model);
      }
    } catch (err) {
      console.warn("Failed to fetch ML status:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleTrain = async () => {
    setTraining(true);
    try {
      const res = await api.trainMLModel();
      if (res.success && res.model) {
        setModelData(res.model);
      }
    } catch (err) {
      alert(`Training error: ${err.message}`);
    } finally {
      setTraining(false);
    }
  };

  const handlePredict = async () => {
    setPredicting(true);
    try {
      const res = await api.predictML(testFeatures);
      if (res.success && res.prediction) {
        setPrediction(res.prediction);
      }
    } catch (err) {
      alert(`Prediction error: ${err.message}`);
    } finally {
      setPredicting(false);
    }
  };

  return (
    <div className="ml-workbench-view-root">
      <div className="view-header-row">
        <div>
          <h2>Machine Learning Demonstration & Comparison Workbench</h2>
          <p className="subtext">
            Reproducible statistical classification pipeline trained on synthetic athletic data (Seed: 42 &bull; 80/20 Train/Test).
          </p>
        </div>
        <button
          className="primary-button"
          onClick={handleTrain}
          disabled={training}
        >
          <Play size={16} />
          {training ? "Retraining Model..." : "Train ML Model Pipeline"}
        </button>
      </div>

      <div className="ml-synthetic-disclaimer-banner">
        <ShieldCheck size={18} className="icon-gold" />
        <span>
          <strong>REPRODUCIBLE SYNTHETIC DEMONSTRATION:</strong> In accordance with health privacy ethics, this model is
          trained on generated synthetic data—never on private user records. The rule engine remains the primary
          transparent standard.
        </span>
      </div>

      {/* Model Performance Comparison Cards */}
      {modelData?.metrics && (
        <div className="ml-metrics-comparison-grid">
          {/* ML Classifier Metrics */}
          <div className="dash-card">
            <div className="card-header-row">
              <span className="card-badge">CANDIDATE MODEL</span>
              <span className="status-pill active">LOGISTIC CLASSIFIER</span>
            </div>

            <div className="big-metric-stat">
              <span className="metric-label">Test Set F1-Score</span>
              <strong className="metric-val">{(modelData.metrics.mlModel.f1Score * 100).toFixed(1)}%</strong>
            </div>

            <div className="metrics-sub-breakdown">
              <div><span>Accuracy:</span> <strong>{(modelData.metrics.mlModel.accuracy * 100).toFixed(1)}%</strong></div>
              <div><span>Precision:</span> <strong>{(modelData.metrics.mlModel.precision * 100).toFixed(1)}%</strong></div>
              <div><span>Recall:</span> <strong>{(modelData.metrics.mlModel.recall * 100).toFixed(1)}%</strong></div>
            </div>

            <div className="confusion-matrix-box">
              <small>Confusion Matrix (Held-Out Test Set 20%):</small>
              <div className="cm-grid">
                <div>TP: {modelData.metrics.mlModel.confusionMatrix.tp}</div>
                <div>FP: {modelData.metrics.mlModel.confusionMatrix.fp}</div>
                <div>FN: {modelData.metrics.mlModel.confusionMatrix.fn}</div>
                <div>TN: {modelData.metrics.mlModel.confusionMatrix.tn}</div>
              </div>
            </div>
          </div>

          {/* Heuristic Rule Engine Comparison */}
          <div className="dash-card">
            <div className="card-header-row">
              <span className="card-badge">BASELINE BENCHMARK</span>
              <span className="status-pill active">RULE ENGINE</span>
            </div>

            <div className="big-metric-stat">
              <span className="metric-label">Test Set F1-Score</span>
              <strong className="metric-val">{(modelData.metrics.baselineRuleModel.f1Score * 100).toFixed(1)}%</strong>
            </div>

            <div className="metrics-sub-breakdown">
              <div><span>Accuracy:</span> <strong>{(modelData.metrics.baselineRuleModel.accuracy * 100).toFixed(1)}%</strong></div>
              <div><span>Precision:</span> <strong>{(modelData.metrics.baselineRuleModel.precision * 100).toFixed(1)}%</strong></div>
              <div><span>Recall:</span> <strong>{(modelData.metrics.baselineRuleModel.recall * 100).toFixed(1)}%</strong></div>
            </div>

            <div className="confusion-matrix-box">
              <small>Baseline Confusion Matrix:</small>
              <div className="cm-grid">
                <div>TP: {modelData.metrics.baselineRuleModel.confusionMatrix.tp}</div>
                <div>FP: {modelData.metrics.baselineRuleModel.confusionMatrix.fp}</div>
                <div>FN: {modelData.metrics.baselineRuleModel.confusionMatrix.fn}</div>
                <div>TN: {modelData.metrics.baselineRuleModel.confusionMatrix.tn}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Feature Importance Ranking */}
      {modelData?.featureImportance && (
        <div className="dash-card">
          <h4>Learned Feature Importance & Weights</h4>
          <p className="subtext">Normalized relative weights assigned by gradient descent training</p>

          <div className="feature-importance-bars-list">
            {modelData.featureImportance.map((f, idx) => (
              <div key={idx} className="feature-weight-row">
                <div className="feature-name-col">
                  <strong>{f.feature}</strong>
                  <small>{f.description}</small>
                </div>
                <div className="feature-bar-col">
                  <div
                    className="feature-weight-fill"
                    style={{ width: `${Math.min(100, f.relativeImportance * 35)}%` }}
                  />
                </div>
                <div className="feature-weight-val">
                  {f.weight >= 0 ? `+${f.weight}` : f.weight}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live Inference Sandbox */}
      <div className="dash-card">
        <div className="card-header-row">
          <h4>Live Inference Sandbox (Interactive Predictor)</h4>
          <button className="primary-button small-btn" onClick={handlePredict} disabled={predicting}>
            <Sparkles size={14} /> {predicting ? "Computing..." : "Run ML Inference"}
          </button>
        </div>

        <div className="inference-controls-grid">
          <div className="control-item">
            <label>Sleep: {testFeatures.sleepHours} hrs</label>
            <input
              type="range"
              min="4"
              max="10"
              step="0.5"
              value={testFeatures.sleepHours}
              onChange={(e) => setTestFeatures({ ...testFeatures, sleepHours: Number(e.target.value) })}
            />
          </div>

          <div className="control-item">
            <label>Duration Surge: {testFeatures.durationSurgePct}%</label>
            <input
              type="range"
              min="-20"
              max="80"
              step="5"
              value={testFeatures.durationSurgePct}
              onChange={(e) => setTestFeatures({ ...testFeatures, durationSurgePct: Number(e.target.value) })}
            />
          </div>

          <div className="control-item">
            <label>Skipped Meals: {testFeatures.skippedMeals}</label>
            <input
              type="range"
              min="0"
              max="3"
              step="1"
              value={testFeatures.skippedMeals}
              onChange={(e) => setTestFeatures({ ...testFeatures, skippedMeals: Number(e.target.value) })}
            />
          </div>

          <div className="control-item">
            <label>Fatigue Rating: {testFeatures.fatigue}/10</label>
            <input
              type="range"
              min="1"
              max="10"
              step="1"
              value={testFeatures.fatigue}
              onChange={(e) => setTestFeatures({ ...testFeatures, fatigue: Number(e.target.value) })}
            />
          </div>
        </div>

        {prediction && (
          <div className="prediction-result-box">
            <div className="pred-hero">
              <span className="pred-label">Recovery Strain Probability:</span>
              <strong className="pred-prob">{Math.round(prediction.strainProbability * 100)}%</strong>
              <span className={`pred-classification ${prediction.classification === "ELEVATED_RECOVERY_STRAIN" ? "danger" : "good"}`}>
                {prediction.classification}
              </span>
            </div>
            <p className="pred-disclaimer">{prediction.disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default MLWorkbenchPage;
