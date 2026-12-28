import assert from "node:assert/strict";
import test from "node:test";

import { createEphemeralScan } from "../src/privacy.ts";
import {
  createHttpWorkerClient,
  createScanOrchestrator,
} from "../src/scan-orchestrator.ts";

test("cleans up temporary scan payload after a successful worker scan", async () => {
  const innerStore = createEphemeralScan();
  let storeRef = innerStore;
  let cleanupCalls = 0;

  const orchestrator = createScanOrchestrator({
    createStore: () => {
      storeRef = {
        ...innerStore,
        async cleanup() {
          cleanupCalls += 1;
          await innerStore.cleanup();
        },
      };
      return storeRef;
    },
    workerClient: async () => ({
      category: "Unknown",
      message: "Insufficient evidence.",
      evidence: ["Bounded fetch completed."],
      nextSteps: ["Do not enter credentials."],
    }),
  });

  const result = await orchestrator("https://example.com/path?secret=1");
  assert.equal(result.status, 200);
  assert.equal(result.outcome.category, "Unknown");
  assert.equal(cleanupCalls, 1);
  assert.equal(storeRef?.readPayload(), null);
});

test("cleans up temporary scan payload and fails closed when worker throws", async () => {
  const innerStore = createEphemeralScan();
  let storeRef = innerStore;
  let cleanupCalls = 0;

  const orchestrator = createScanOrchestrator({
    createStore: () => {
      storeRef = {
        ...innerStore,
        async cleanup() {
          cleanupCalls += 1;
          await innerStore.cleanup();
        },
      };
      return storeRef;
    },
    workerClient: async () => {
      throw new Error("internal stack trace with https://example.com/secret");
    },
  });

  const result = await orchestrator("https://example.com/secret");
  assert.equal(result.status, 200);
  assert.equal(result.outcome.category, "Unknown");
  assert.doesNotMatch(result.outcome.message, /stack trace|secret/i);
  assert.equal(cleanupCalls, 1);
  assert.equal(storeRef?.readPayload(), null);
});

test("cleans up temporary scan payload even when URL validation fails", async () => {
  let cleanupCalls = 0;

  const orchestrator = createScanOrchestrator({
    createStore: () => {
      const inner = createEphemeralScan();
      return {
        ...inner,
        async cleanup() {
          cleanupCalls += 1;
          await inner.cleanup();
        },
      };
    },
  });

  const result = await orchestrator("ftp://example.com");
  assert.equal(result.status, 400);
  assert.equal(result.outcome.category, "Unknown");
  assert.equal(cleanupCalls, 1);
});

test("HTTP worker client fails closed on malformed worker JSON", async () => {
  const client = createHttpWorkerClient({
    endpoint: "http://127.0.0.1:9999/scan",
    fetcher: async () => new Response("not-json", { status: 200 }),
  });

  const outcome = await client("https://example.com");
  assert.equal(outcome.category, "Unknown");
  assert.match(outcome.message, /unreadable/i);
});
