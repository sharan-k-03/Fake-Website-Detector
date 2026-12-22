import assert from "node:assert/strict";
import test from "node:test";

import { createScanHandler } from "../src/scan-api.ts";

test("returns Unknown for malformed URLs at the scan API boundary", async () => {
  const handler = createScanHandler();
  const response = await handler({
    url: "example.com",
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.category, "Unknown");
  assert.match(response.body.message, /complete HTTP or HTTPS URL/i);
});

test("accepts a valid URL and returns the documented scan response shape", async () => {
  const handler = createScanHandler();
  const response = await handler({
    url: "https://example.com/report",
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.category, "Unknown");
  assert.ok(Array.isArray(response.body.evidence));
  assert.ok(Array.isArray(response.body.nextSteps));
});
