import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { evaluateScanFixtures, type EvaluationCase } from "../src/evaluation.ts";

test("separate fixture sets report conservative false-positive and false-negative rates", () => {
  const benignCases = JSON.parse(
    readFileSync("tests/fixtures/evaluation-benign.json", "utf8"),
  ) as EvaluationCase[];
  const maliciousCases = JSON.parse(
    readFileSync("tests/fixtures/evaluation-malicious.json", "utf8"),
  ) as EvaluationCase[];
  const result = evaluateScanFixtures(benignCases, maliciousCases);

  assert.equal(result.benignCount, 2);
  assert.equal(result.falsePositiveCount, 0);
  assert.equal(result.falsePositiveRate, 0);
  assert.equal(result.maliciousCount, 2);
  assert.equal(result.falseNegativeCount, 0);
  assert.equal(result.falseNegativeRate, 0);
});
