import assert from "node:assert/strict";
import test from "node:test";

import { validateUrl } from "../src/validate-url.ts";

test("accepts HTTP and HTTPS URLs", () => {
  assert.deepEqual(validateUrl("https://example.com/report?q=1"), {
    valid: true,
    url: "https://example.com/report?q=1",
  });
  assert.deepEqual(validateUrl("http://example.com"), {
    valid: true,
    url: "http://example.com",
  });
});

test("rejects malformed and unsupported URLs", () => {
  for (const input of ["", "example.com", "ftp://example.com", "javascript:alert(1)", "https://"]) {
    assert.deepEqual(validateUrl(input), {
      valid: false,
      error: "Enter a complete HTTP or HTTPS URL.",
    });
  }
});
