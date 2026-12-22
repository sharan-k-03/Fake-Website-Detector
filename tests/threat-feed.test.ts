import assert from "node:assert/strict";
import test from "node:test";

import { checkThreatFeed } from "../src/threat-feed.ts";

test("matches an exact reported hostname", () => {
  assert.deepEqual(checkThreatFeed("login.example.com", ["login.example.com"]), {
    matched: true,
    evidence: "Hostname appears in the threat feed.",
  });
});

test("does not match a substring or a subdomain silently", () => {
  assert.deepEqual(checkThreatFeed("safe-example.com", ["example.com"]), {
    matched: false,
  });
});
