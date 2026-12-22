import assert from "node:assert/strict";
import test from "node:test";

import { createEphemeralScan } from "../src/privacy.ts";
import { renderUnknownResult } from "../src/result-view.ts";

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
