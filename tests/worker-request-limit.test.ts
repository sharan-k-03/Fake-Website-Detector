import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, type AddressInfo } from "node:net";
import test from "node:test";

function findFreePort(): Promise<number> {
  const server = createServer();
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address() as AddressInfo | null;
      if (!address) {
        reject(new Error("Could not reserve a port for the worker test."));
        return;
      }
      const port = address.port;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

async function waitForWorker(
  healthUrl: string,
  worker: ReturnType<typeof spawn>,
): Promise<void> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (worker.exitCode !== null) {
      throw new Error(`Worker exited before becoming ready with code ${worker.exitCode}.`);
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

test("worker accepts the base64 request body for a 5 MiB screenshot", async (t) => {
  const port = await findFreePort();
  const worker = spawn(
    process.env.PYTHON ?? "python",
    ["worker/worker.py", "--host", "127.0.0.1", "--port", String(port)],
    { stdio: "ignore" },
  );
  t.after(() => {
    worker.kill();
  });

  const endpoint = `http://127.0.0.1:${port}`;
  await waitForWorker(`${endpoint}/health`, worker);

  const screenshotBytes = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(5 * 1024 * 1024 - 8),
  ]);
  const response = await fetch(`${endpoint}/scan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: "not-a-url",
      screenshot: {
        mimeType: "image/png",
        byteLength: screenshotBytes.length,
        dataBase64: screenshotBytes.toString("base64"),
      },
    }),
  });
  const result = await response.json() as { message?: string };

  assert.equal(response.status, 400);
  assert.match(result.message ?? "", /complete HTTP or HTTPS URL/i);
});
