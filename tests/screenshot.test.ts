import assert from "node:assert/strict";
import test from "node:test";

import { validateScreenshot } from "../src/screenshot.ts";

test("accepts PNG and JPEG within the size limit", () => {
  assert.equal(validateScreenshot("image/png", 1000), true);
  assert.equal(validateScreenshot("image/jpeg", 1000), true);
});

test("rejects unsupported or oversized screenshots", () => {
  assert.equal(validateScreenshot("image/svg+xml", 1000), false);
  assert.equal(validateScreenshot("image/png", 10 * 1024 * 1024), false);
});
