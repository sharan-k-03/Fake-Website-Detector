import { readFileSync } from "node:fs";

import { evaluateScanFixtures, type EvaluationCase } from "./evaluation.ts";

const benignCases = JSON.parse(
  readFileSync("tests/fixtures/evaluation-benign.json", "utf8"),
) as EvaluationCase[];
const maliciousCases = JSON.parse(
  readFileSync("tests/fixtures/evaluation-malicious.json", "utf8"),
) as EvaluationCase[];

const evaluation = evaluateScanFixtures(benignCases, maliciousCases);
const falsePositiveLimit = 0;

if (evaluation.falsePositiveRate > falsePositiveLimit) {
  throw new Error(
    `Pilot blocked: false-positive rate ${(evaluation.falsePositiveRate * 100).toFixed(1)}% exceeds 0%.`,
  );
}

console.log(
  [
    "Private pilot readiness: evaluation gate passed",
    `Benign fixtures: ${evaluation.benignCount}`,
    `False positives: ${evaluation.falsePositiveCount} (${(evaluation.falsePositiveRate * 100).toFixed(1)}%)`,
    `Malicious fixtures: ${evaluation.maliciousCount}`,
    `Missed detections: ${evaluation.falseNegativeCount} (${(evaluation.falseNegativeRate * 100).toFixed(1)}%)`,
  ].join("\n"),
);
