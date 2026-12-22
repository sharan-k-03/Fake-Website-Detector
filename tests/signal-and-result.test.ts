import assert from "node:assert/strict";
import test from "node:test";

import { analyzeUrlSignals } from "../src/url-signals.ts";
import { selectRiskCategory } from "../src/result-selection.ts";

test("flags credential and brand terms in a suspicious URL", () => {
  const result = analyzeUrlSignals("https://bank-login.example.com/verify");
  assert.ok(result.suspicious);
  assert.ok(result.evidence.includes("Credential or verification path."));
});

test("threat-feed match yields High risk", () => {
  assert.equal(selectRiskCategory({ threatFeedMatch: true, suspiciousSignals: 0 }), "High risk");
});

test("weak URL signals yield Suspicious", () => {
  assert.equal(selectRiskCategory({ threatFeedMatch: false, suspiciousSignals: 1 }), "Suspicious");
});

test("insufficient evidence yields Unknown", () => {
  assert.equal(selectRiskCategory({ threatFeedMatch: false, suspiciousSignals: 0 }), "Unknown");
});
