import assert from "node:assert/strict";
import test from "node:test";

import { createEphemeralScan } from "../src/privacy.ts";
import { renderScanOutcome, renderUnknownResult } from "../src/result-view.ts";
import { renderSubmissionPage } from "../src/web-server.ts";

test("clears temporary URL and screenshot data after success or failure", async () => {
  const scan = createEphemeralScan();
  scan.setPayload({ url: "https://example.com", screenshot: "temporary" });
  await scan.cleanup();

  assert.deepEqual(scan.readPayload(), null);
});

test("Unknown result view explains uncertainty and safe next steps", () => {
  const view = renderUnknownResult("A safe scan could not be completed.");

  assert.match(view, /Unknown/);
  assert.match(view, /A safe scan could not be completed/);
  assert.match(view, /Do not enter credentials/);
});

test("escapes untrusted HTML in result views", () => {
  const unknownHtml = renderUnknownResult('<script>alert("xss")</script>');
  assert.doesNotMatch(unknownHtml, /<script>/);
  assert.match(unknownHtml, /&lt;script&gt;/);

  const outcomeHtml = renderScanOutcome({
    category: "Unknown",
    message: "<img src=x onerror=alert(1)>",
    evidence: ["<b>bad</b>"],
    nextSteps: ['Check "https://example.com" carefully.'],
  });
  assert.doesNotMatch(outcomeHtml, /<img |<b>/);
  assert.match(outcomeHtml, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(outcomeHtml, /&lt;b&gt;bad&lt;\/b&gt;/);
  assert.match(outcomeHtml, /never certifies a website as safe/i);
});

test("submission page exposes processing state and complete pilot limitations accessibly", () => {
  const view = renderSubmissionPage();

  assert.match(view, /<label for="url-input">/);
  assert.match(view, /<label for="screenshot-input">/);
  assert.match(view, /role="status"/);
  assert.match(view, /Checking this URL/);
  assert.match(view, /disabled = true|disabled=true/i);
  assert.match(view, /English-language/i);
  assert.match(view, /does not execute page scripts/i);
  assert.match(view, /does not OCR/i);
  assert.match(view, /Never declares a website safe/i);
});
