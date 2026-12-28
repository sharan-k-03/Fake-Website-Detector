import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";

type ScanOutcome = {
  category: string;
  message: string;
  evidence: string[];
};

function listenOnFreePort(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address() as AddressInfo | null;
      if (!address) {
        reject(new Error("Server did not bind to a TCP port."));
        return;
      }
      resolve(address.port);
    });
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function allocateFreePort(): Promise<number> {
  const probe = createServer();
  const port = await listenOnFreePort(probe);
  await closeServer(probe);
  return port;
}

async function stopWorker(worker: ChildProcess): Promise<void> {
  if (worker.exitCode !== null || worker.signalCode !== null) return;

  await new Promise<void>((resolve) => {
    worker.once("exit", () => resolve());
    if (!worker.kill()) resolve();
  });
}

async function waitForWorker(
  healthUrl: string,
  worker: ChildProcess,
): Promise<void> {
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    if (worker.exitCode !== null || worker.signalCode !== null) {
      throw new Error("Worker exited before becoming ready.");
    }
    try {
      const response = await fetch(healthUrl);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error("Worker did not become ready.");
}

async function startWorker(
  port: number,
  fixtureOrigin: string,
  threatFeedFixture: string,
): Promise<{ endpoint: string; process: ChildProcess }> {
  const worker = spawn(
    process.env.PYTHON ?? "python",
    [
      "worker/worker.py",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--allow-fixture-origin",
      fixtureOrigin,
      "--threat-feed-fixture",
      threatFeedFixture,
    ],
    {
      stdio: "ignore",
      env: {
        ...process.env,
        PILOT_INVITE_TOKEN: "",
        WORKER_INVITE_TOKEN: "",
      },
    },
  );
  const endpoint = `http://127.0.0.1:${port}`;

  try {
    await waitForWorker(`${endpoint}/health`, worker);
  } catch (error) {
    await stopWorker(worker);
    throw error;
  }

  return { endpoint, process: worker };
}

async function scan(endpoint: string, url: string): Promise<{
  status: number;
  outcome: ScanOutcome;
}> {
  const response = await fetch(`${endpoint}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  });
  return {
    status: response.status,
    outcome: await response.json() as ScanOutcome,
  };
}

test("worker POST /scan preserves exact-host, stale-feed, and destination-blocking behavior", async (t) => {
  let fixtureHits = 0;
  const fixtureServer = createServer((request, response) => {
    fixtureHits += 1;
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end("<!doctype html><title>Public information</title><p>Opening hours and contact details.</p>");
  });
  const fixturePort = await listenOnFreePort(fixtureServer);
  const fixtureOrigin = `http://127.0.0.1:${fixturePort}`;

  t.after(async () => {
    await closeServer(fixtureServer);
  });

  const substringPort = await allocateFreePort();
  const substringWorker = await startWorker(
    substringPort,
    fixtureOrigin,
    "tests/fixtures/controlled-threat-feed-substring.json",
  );
  t.after(() => stopWorker(substringWorker.process));

  const substringResult = await scan(
    substringWorker.endpoint,
    `${fixtureOrigin}/verify`,
  );
  assert.equal(substringResult.status, 200);
  assert.equal(substringResult.outcome.category, "Suspicious");
  assert.ok(substringResult.outcome.evidence.some((item) => /verification terms/i.test(item)));
  assert.ok(!substringResult.outcome.evidence.some((item) => /threat feed/i.test(item)));

  const blockedUrls = [
    "http://[::1]/private",
    "http://[::ffff:127.0.0.1]/private",
    "http://169.254.169.254/latest/meta-data/",
    "http://0.0.0.0/",
    "http://metadata.google.internal/",
    "http://sub.localhost/",
  ];
  for (const url of blockedUrls) {
    const result = await scan(substringWorker.endpoint, url);
    assert.equal(result.status, 200, url);
    assert.equal(result.outcome.category, "Unknown", url);
    assert.ok(
      result.outcome.evidence.some((item) => /blocked before connecting/i.test(item)),
      url,
    );
  }
  assert.equal(fixtureHits, 1);

  const stalePort = await allocateFreePort();
  const staleWorker = await startWorker(
    stalePort,
    fixtureOrigin,
    "tests/fixtures/controlled-threat-feed-stale.json",
  );
  t.after(() => stopWorker(staleWorker.process));

  const staleResult = await scan(staleWorker.endpoint, `${fixtureOrigin}/benign`);
  assert.equal(staleResult.status, 200);
  assert.equal(staleResult.outcome.category, "No strong indicators found");
  assert.ok(!staleResult.outcome.evidence.some((item) => /stale threat feed/i.test(item)));
  assert.equal(fixtureHits, 2);
});
