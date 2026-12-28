import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";

import { createHttpWorkerClient } from "../src/scan-orchestrator.ts";
import { createWebServer } from "../src/web-server.ts";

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

async function waitForHealth(url: string, timeoutMs = 5_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Worker is still starting up.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Worker did not become ready within ${timeoutMs}ms.`);
}

async function stopProcess(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null) return;
  const exited = new Promise<void>((resolve) => {
    child.once("exit", () => resolve());
  });
  child.kill();
  await exited;
}

test("end-to-end walking skeleton: web form -> Python worker -> controlled fixture", async (t) => {
  let fixtureHits = 0;

  const fixtureServer = createServer((req, res) => {
    fixtureHits += 1;
    if (req.url === "/ok") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end("<!doctype html><title>Fixture</title><p>Controlled test page.</p>");
      return;
    }
    if (req.url === "/benign") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end("<!doctype html><title>Public information</title><p>Opening hours and contact details.</p>");
      return;
    }
    if (req.url === "/verify-login") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end("<!doctype html><title>Verify account</title><p>Re-enter your credentials.</p>");
      return;
    }
    if (req.url === "/impersonation") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end('<html><title>Microsoft Account Sign In</title><body><form><input type="password" name="password" /><button>Sign in</button></form><script>fetch("/do-not-follow")</script></body></html>');
      return;
    }
    if (req.url === "/unsupported-brand") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end('<html><title>Contoso Account Sign In</title><body><form><input type="password" name="password" /><button>Sign in</button></form></body></html>');
      return;
    }
    if (req.url === "/oversized") {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("A".repeat(4096));
      return;
    }
    if (req.url === "/slow") {
      setTimeout(() => {
        if (!res.writableEnded) {
          res.writeHead(200, { "content-type": "text/plain" });
          res.end("too late");
        }
      }, 1500);
      return;
    }
    if (req.url === "/redirect") {
      res.writeHead(302, { location: "/ok" });
      res.end();
      return;
    }
    if (req.url === "/redirect-private") {
      res.writeHead(302, { location: "http://127.0.0.1/private" });
      res.end();
      return;
    }
    res.writeHead(404);
    res.end("missing");
  });

  const fixturePort = await listenOnFreePort(fixtureServer);
  const fixtureOrigin = `http://127.0.0.1:${fixturePort}`;

  const blockedServer = createServer((_req, res) => {
    res.writeHead(200);
    res.end("should never be reached");
  });
  const blockedPort = await listenOnFreePort(blockedServer);

  const workerPort = await allocateFreePort();
  const workerProcess = spawn(
    "python",
    [
      "worker/worker.py",
      "--host",
      "127.0.0.1",
      "--port",
      String(workerPort),
      "--timeout-seconds",
      "0.5",
      "--max-bytes",
      "1024",
      "--max-concurrency",
      "1",
      "--allow-fixture-origin",
      fixtureOrigin,
      "--threat-feed-fixture",
      "tests/fixtures/controlled-threat-feed.json",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  const webServer = createWebServer({
    workerClient: createHttpWorkerClient({
      endpoint: `http://127.0.0.1:${workerPort}/scan`,
      timeoutMs: 3_000,
    }),
  });
  const webPort = await listenOnFreePort(webServer);
  const webOrigin = `http://127.0.0.1:${webPort}`;

  t.after(async () => {
    await closeServer(webServer);
    await stopProcess(workerProcess);
    await closeServer(fixtureServer);
    await closeServer(blockedServer);
  });

  await waitForHealth(`http://127.0.0.1:${workerPort}/health`);

  // 1. Web form page renders remote-processing notice and URL input.
  const formResponse = await fetch(`${webOrigin}/`);
  assert.equal(formResponse.status, 200);
  const formHtml = await formResponse.text();
  assert.match(formHtml, /<form[^>]*action="\/scan"/);
  assert.match(formHtml, /type="url"/);
  assert.match(formHtml, /Remote processing notice/i);
  assert.match(formHtml, /never declares any website safe/i);
  assert.match(formHtml, /type="file"/);
  assert.match(formHtml, /accept="image\/png,image\/jpeg,image\/webp"/);

  // 2. Malformed URL is rejected at the web boundary without touching the fixture.
  const badFormRes = await fetch(`${webOrigin}/scan`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ url: "not-a-valid-url" }).toString(),
  });
  assert.equal(badFormRes.status, 400);
  const badFormHtml = await badFormRes.text();
  assert.match(badFormHtml, /<h1>Unknown<\/h1>/);
  assert.match(badFormHtml, /Enter a complete HTTP or HTTPS URL\./);
  assert.equal(fixtureHits, 0);

  // Screenshot payload is bounded and validated by the worker.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  const screenshotRes = await fetch(`http://127.0.0.1:${workerPort}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: `${fixtureOrigin}/benign`,
      screenshot: {
        mimeType: "image/png",
        byteLength: png.length,
        dataBase64: png.toString("base64"),
      },
    }),
  });
  assert.equal(screenshotRes.status, 200);
  const screenshotJson = (await screenshotRes.json()) as {
    evidence: string[];
  };
  assert.ok(screenshotJson.evidence.some((item) => /Screenshot/i.test(item)));

  // Malformed screenshot contents fail closed instead of being treated as valid evidence.
  const invalidScreenshotRes = await fetch(`http://127.0.0.1:${workerPort}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: `${fixtureOrigin}/benign`,
      screenshot: {
        mimeType: "image/png",
        byteLength: 11,
        dataBase64: Buffer.from("not-a-png").toString("base64"),
      },
    }),
  });
  assert.equal(invalidScreenshotRes.status, 400);
  const invalidScreenshotJson = (await invalidScreenshotRes.json()) as {
    category: string;
    evidence: string[];
  };
  assert.equal(invalidScreenshotJson.category, "Unknown");
  assert.ok(invalidScreenshotJson.evidence.some((item) => /Screenshot/i.test(item)));

  // 3. Controlled feed match flows through web -> worker -> source-attributed High risk view.
  const okFormRes = await fetch(`${webOrigin}/scan`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ url: `${fixtureOrigin}/ok` }).toString(),
  });
  assert.equal(okFormRes.status, 200);
  const okFormHtml = await okFormRes.text();
  assert.match(okFormHtml, /<h1>High risk<\/h1>/);
  assert.match(okFormHtml, /Controlled threat feed fixture/i);
  assert.match(okFormHtml, /Safe next steps/i);
  assert.equal(fixtureHits, 2);

  // 4. Credential/verify evidence is retained alongside a source-attributed High risk feed match.
  const suspiciousRes = await fetch(`${webOrigin}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: `${fixtureOrigin}/verify-login` }),
  });
  assert.equal(suspiciousRes.status, 200);
  const suspiciousJson = (await suspiciousRes.json()) as {
    category: string;
    evidence: string[];
  };
  assert.equal(suspiciousJson.category, "High risk");
  assert.ok(suspiciousJson.evidence.some((item) => /credential|verification/i.test(item)));

  // 5. Impersonation page text and form signals reach the result view.
  const pageRes = await fetch(`${webOrigin}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: `${fixtureOrigin}/impersonation` }),
  });
  assert.equal(pageRes.status, 200);
  const pageJson = (await pageRes.json()) as {
    category: string;
    evidence: string[];
  };
  assert.equal(pageJson.category, "High risk");
  assert.ok(pageJson.evidence.some((item) => /password|credential/i.test(item)));
  assert.ok(pageJson.evidence.some((item) => /sign in|brand/i.test(item)));
  assert.ok(pageJson.evidence.some((item) => /starter catalog.*Microsoft/i.test(item)));

  // Unsupported brand claims remain Unknown even when credential-form signals exist.
  const unsupportedRes = await fetch(`${webOrigin}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: `${fixtureOrigin}/unsupported-brand` }),
  });
  assert.equal(unsupportedRes.status, 200);
  const unsupportedJson = (await unsupportedRes.json()) as {
    category: string;
    evidence: string[];
  };
  assert.equal(unsupportedJson.category, "Unknown");
  assert.ok(unsupportedJson.evidence.some((item) => /unsupported|not listed|starter catalog/i.test(item)));

  // 6. Oversized fixture response is stopped and returned as Unknown.
  const oversizedRes = await fetch(`${webOrigin}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: `${fixtureOrigin}/oversized` }),
  });
  assert.equal(oversizedRes.status, 200);
  const oversizedJson = (await oversizedRes.json()) as {
    category: string;
    message: string;
  };
  assert.equal(oversizedJson.category, "Unknown");
  assert.match(oversizedJson.message, /size limit/i);

  // 5. Slow fixture response hits the worker timeout and returns Unknown.
  const slowRes = await fetch(`${webOrigin}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: `${fixtureOrigin}/slow` }),
  });
  assert.equal(slowRes.status, 200);
  const slowJson = (await slowRes.json()) as {
    category: string;
    message: string;
  };
  assert.equal(slowJson.category, "Unknown");
  assert.match(slowJson.message, /timed out/i);

  // 6. Redirect responses are not followed.
  const redirectRes = await fetch(`${webOrigin}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: `${fixtureOrigin}/redirect` }),
  });
  assert.equal(redirectRes.status, 200);
  const redirectJson = (await redirectRes.json()) as {
    category: string;
    message: string;
  };
  assert.equal(redirectJson.category, "Unknown");
  assert.match(redirectJson.message, /Redirect/i);

  // 7. Private redirect targets are re-validated and blocked.
  const privateRedirectRes = await fetch(`${webOrigin}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: `${fixtureOrigin}/redirect-private` }),
  });
  assert.equal(privateRedirectRes.status, 200);
  const privateRedirectJson = (await privateRedirectRes.json()) as {
    category: string;
    message: string;
  };
  assert.equal(privateRedirectJson.category, "Unknown");
  assert.match(privateRedirectJson.message, /private|blocked/i);

  // 8. Worker concurrency is capped and excess scans fail closed.
  const concurrentResponses = await Promise.all([
    fetch(`http://127.0.0.1:${workerPort}/scan`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: `${fixtureOrigin}/slow` }),
    }),
    fetch(`http://127.0.0.1:${workerPort}/scan`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: `${fixtureOrigin}/slow` }),
    }),
  ]);
  const statuses = concurrentResponses.map((response) => response.status);
  assert.ok(statuses.includes(429), `Expected one capped response, got ${statuses.join(",")}`);

  // 9. Non-allowlisted loopback port stays blocked even in fixture test mode.
  const blockedRes = await fetch(`${webOrigin}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: `http://127.0.0.1:${blockedPort}/secret` }),
  });
  assert.equal(blockedRes.status, 200);
  const blockedJson = (await blockedRes.json()) as {
    category: string;
    message: string;
  };
  assert.equal(blockedJson.category, "Unknown");
  assert.match(blockedJson.message, /blocked/i);
});
