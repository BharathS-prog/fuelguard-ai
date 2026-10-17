/**
 * FuelGuard AI - Machine Learning Recovery Strain Demonstration Service
 * Demonstrates a transparent, reproducible ML classification pipeline on synthetic data.
 * Compares an ML Classifier against the Baseline Rule Engine.
 * Does NOT use real private athlete records for model training.
 */

const SEED = 42;

// Pseudo-random generator for reproducibility
function pseudoRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return function () {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

let trainedModelArtifact = null;

const FEATURE_DEFINITIONS = Object.freeze([
  { name: "sleepHours", description: "Nightly sleep duration in hours", normalRange: [4, 10] },
  { name: "durationSurgePct", description: "Workout duration surge above baseline (%)", normalRange: [-50, 100] },
  { name: "skippedMeals", description: "Number of skipped meals in the day", normalRange: [0, 3] },
  { name: "postWorkoutFueling", description: "Flag: 1 if ate post-workout, 0 if skipped", normalRange: [0, 1] },
  { name: "fatigue", description: "Subjective fatigue rating (1-10)", normalRange: [1, 10] },
  { name: "soreness", description: "Subjective muscle soreness rating (1-10)", normalRange: [1, 10] },
  { name: "hydrationLiters", description: "Daily fluid intake in liters", normalRange: [1.0, 5.0] },
]);

/**
 * Generates reproducible synthetic dataset.
 * Target: 1 = Elevated Recovery Strain (Risk Band Orange/Red), 0 = Normal Adaptation (Green/Yellow)
 */
function generateSyntheticDataset(samplesCount = 600) {
  const rand = pseudoRandom(SEED);
  const dataset = [];

  for (let i = 0; i < samplesCount; i++) {
    // Generate realistic athletic features
    const sleepHours = Number((4.5 + rand() * 5.5).toFixed(1)); // 4.5 to 10 hrs
    const durationSurgePct = Number((-20 + rand() * 80).toFixed(0)); // -20% to +60%
    const skippedMeals = Math.floor(rand() * 3.2); // 0, 1, 2, 3
    const postWorkoutFueling = rand() > 0.3 ? 1 : 0;
    const fatigue = Math.floor(1 + rand() * 9.5); // 1 to 10
    const soreness = Math.floor(1 + rand() * 9.5); // 1 to 10
    const hydrationLiters = Number((1.5 + rand() * 3.0).toFixed(1)); // 1.5 to 4.5 L

    // Ground truth heuristic with realistic physiological noise
    let strainScore = 0;
    if (sleepHours < 6.0) strainScore += 2.0;
    if (durationSurgePct > 30) strainScore += 2.2;
    if (skippedMeals >= 2) strainScore += 2.5;
    if (postWorkoutFueling === 0 && durationSurgePct > 10) strainScore += 2.0;
    if (fatigue >= 7) strainScore += 2.2;
    if (soreness >= 7) strainScore += 1.8;
    if (hydrationLiters < 2.0) strainScore += 1.2;

    const noise = (rand() - 0.5) * 1.5;
    const finalScore = strainScore + noise;
    const target = finalScore >= 5.5 ? 1 : 0; // Binary classification

    dataset.push({
      features: [sleepHours, durationSurgePct, skippedMeals, postWorkoutFueling, fatigue, soreness, hydrationLiters],
      target,
    });
  }

  return dataset;
}

function sigmoid(z) {
  return 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));
}

/**
 * Trains logistic regression model and compares with baseline rule classifier.
 */
function trainModelPipeline() {
  const fullData = generateSyntheticDataset(600);

  // Train / Test split (80% train, 20% test)
  const trainSize = Math.floor(fullData.length * 0.8);
  const trainSet = fullData.slice(0, trainSize);
  const testSet = fullData.slice(trainSize);

  const numFeatures = FEATURE_DEFINITIONS.length;

  // Compute Mean and Standard Deviation for normalization
  const means = Array(numFeatures).fill(0);
  const stds = Array(numFeatures).fill(0);

  for (const item of trainSet) {
    item.features.forEach((val, j) => {
      means[j] += val;
    });
  }
  means.forEach((m, j) => (means[j] /= trainSet.length));

  for (const item of trainSet) {
    item.features.forEach((val, j) => {
      stds[j] += Math.pow(val - means[j], 2);
    });
  }
  stds.forEach((s, j) => (stds[j] = Math.sqrt(s / trainSet.length) || 1));

  function standardize(features) {
    return features.map((f, j) => (f - means[j]) / stds[j]);
  }

  // Train Logistic Regression via Gradient Descent
  const weights = Array(numFeatures).fill(0);
  let bias = 0;
  const learningRate = 0.08;
  const epochs = 120;

  for (let epoch = 0; epoch < epochs; epoch++) {
    for (const item of trainSet) {
      const normX = standardize(item.features);
      let z = bias;
      for (let j = 0; j < numFeatures; j++) {
        z += weights[j] * normX[j];
      }
      const pred = sigmoid(z);
      const error = pred - item.target;

      bias -= learningRate * error;
      for (let j = 0; j < numFeatures; j++) {
        weights[j] -= learningRate * error * normX[j];
      }
    }
  }

  // Evaluation on held-out test set
  let tp = 0;
  let tn = 0;
  let fp = 0;
  let fn = 0;

  let ruleTp = 0;
  let ruleTn = 0;
  let ruleFp = 0;
  let ruleFn = 0;

  for (const item of testSet) {
    // ML Prediction
    const normX = standardize(item.features);
    let z = bias;
    for (let j = 0; j < numFeatures; j++) {
      z += weights[j] * normX[j];
    }
    const prob = sigmoid(z);
    const mlPred = prob >= 0.5 ? 1 : 0;

    if (mlPred === 1 && item.target === 1) tp++;
    else if (mlPred === 0 && item.target === 0) tn++;
    else if (mlPred === 1 && item.target === 0) fp++;
    else if (mlPred === 0 && item.target === 1) fn++;

    // Rule Engine Baseline (sleep < 6 || skipped >= 2 || fatigue >= 7)
    const [sleep, , skipped, , fatigue] = item.features;
    const rulePred = sleep < 6 || skipped >= 2 || fatigue >= 7 ? 1 : 0;

    if (rulePred === 1 && item.target === 1) ruleTp++;
    else if (rulePred === 0 && item.target === 0) ruleTn++;
    else if (rulePred === 1 && item.target === 0) ruleFp++;
    else if (rulePred === 0 && item.target === 1) ruleFn++;
  }

  const mlAccuracy = (tp + tn) / testSet.length;
  const mlPrecision = tp / Math.max(1, tp + fp);
  const mlRecall = tp / Math.max(1, tp + fn);
  const mlF1 = (2 * mlPrecision * mlRecall) / Math.max(0.001, mlPrecision + mlRecall);

  const ruleAccuracy = (ruleTp + ruleTn) / testSet.length;
  const rulePrecision = ruleTp / Math.max(1, ruleTp + ruleFp);
  const ruleRecall = ruleTp / Math.max(1, ruleTp + ruleFn);
  const ruleF1 = (2 * rulePrecision * ruleRecall) / Math.max(0.001, rulePrecision + ruleRecall);

  // Feature weights sorted by absolute importance
  const featureImportance = FEATURE_DEFINITIONS.map((def, idx) => ({
    feature: def.name,
    description: def.description,
    weight: Number(weights[idx].toFixed(3)),
    relativeImportance: Number(Math.abs(weights[idx]).toFixed(3)),
  })).sort((a, b) => b.relativeImportance - a.relativeImportance);

  trainedModelArtifact = {
    version: "v1.0-SYNTHETIC-LOGISTIC",
    trainedAt: new Date().toISOString(),
    datasetSize: fullData.length,
    trainTestSplit: "80 / 20",
    standardization: { means, stds },
    modelParameters: { weights, bias },
    metrics: {
      mlModel: {
        accuracy: Number(mlAccuracy.toFixed(3)),
        precision: Number(mlPrecision.toFixed(3)),
        recall: Number(mlRecall.toFixed(3)),
        f1Score: Number(mlF1.toFixed(3)),
        confusionMatrix: { tp, tn, fp, fn },
      },
      baselineRuleModel: {
        accuracy: Number(ruleAccuracy.toFixed(3)),
        precision: Number(rulePrecision.toFixed(3)),
        recall: Number(ruleRecall.toFixed(3)),
        f1Score: Number(ruleF1.toFixed(3)),
        confusionMatrix: { tp: ruleTp, tn: ruleTn, fp: ruleFp, fn: ruleFn },
      },
    },
    featureImportance,
    limitations: [
      "Trained on synthetic demonstration data only.",
      "Not clinically validated for diagnostic or injury prediction purposes.",
      "Rule engine remains the primary transparent decision-support standard.",
    ],
  };

  return trainedModelArtifact;
}

/**
 * Predicts recovery strain probability for a given check-in using the trained ML demonstration model.
 */
function predictRecoveryStrain(features) {
  if (!trainedModelArtifact) {
    trainModelPipeline();
  }

  const { standardization, modelParameters } = trainedModelArtifact;
  const { means, stds } = standardization;
  const { weights, bias } = modelParameters;

  const rawFeatures = [
    Number(features.sleepHours || 7.5),
    Number(features.durationSurgePct || 0),
    Number(features.skippedMeals || 0),
    features.postWorkoutFueling === false ? 0 : 1,
    Number(features.fatigue || 3),
    Number(features.soreness || 3),
    Number(features.hydrationLiters || 2.5),
  ];

  const normX = rawFeatures.map((val, idx) => (val - means[idx]) / stds[idx]);
  let z = bias;
  for (let j = 0; j < weights.length; j++) {
    z += weights[j] * normX[j];
  }

  const probability = Number(sigmoid(z).toFixed(3));
  const classification = probability >= 0.5 ? "ELEVATED_RECOVERY_STRAIN" : "NORMAL_ADAPTATION";

  return {
    model: "FuelGuard ML Prototype Classifier (v1.0)",
    isSyntheticDemonstration: true,
    strainProbability: probability,
    classification,
    confidence: Number((Math.abs(probability - 0.5) * 2).toFixed(2)),
    disclaimer:
      "DEMO ML INFERENCE: This probability is an experimental statistical prototype on synthetic data and not a clinical diagnosis or injury forecast.",
  };
}

module.exports = {
  trainModelPipeline,
  predictRecoveryStrain,
  FEATURE_DEFINITIONS,
};
