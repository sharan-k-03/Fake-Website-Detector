import assert from "node:assert/strict";
import test from "node:test";

import { retrievePage } from "../src/worker-retrieval.ts";

test("blocks private destinations before retrieval", async () => {
  let called = false;
  const result = await retrievePage("http://127.0.0.1/private", {
    fetcher: async () => {
      called = true;
      return new Response("private");
    },
  });

  assert.equal(called, false);
  assert.equal(result.status, "Unknown");
  assert.match(result.message, /private|blocked/i);
});

test("returns a bounded successful fetch result", async () => {
  const result = await retrievePage("https://example.com/report", {
    fetcher: async () => new Response("<title>Report</title>", {
      status: 200,
      headers: { "content-type": "text/html" },
    }),
  });

  assert.equal(result.status, "Fetched");
  assert.equal(result.body, "<title>Report</title>");
});
