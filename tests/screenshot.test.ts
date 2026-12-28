import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import test from "node:test";

import { validateScreenshot } from "../src/screenshot.ts";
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

test("accepts PNG and JPEG within the size limit", () => {
  assert.equal(validateScreenshot("image/png", 1000), true);
  assert.equal(validateScreenshot("image/png", 5 * 1024 * 1024), true);
  assert.equal(validateScreenshot("image/jpeg", 1000), true);
});

test("rejects unsupported or oversized screenshots", () => {
  assert.equal(validateScreenshot("image/svg+xml", 1000), false);
  assert.equal(validateScreenshot("image/png", 5 * 1024 * 1024 + 1), false);
  assert.equal(validateScreenshot("image/png", 10 * 1024 * 1024), false);
});

test("multipart submission rejects an unsupported screenshot before the worker is called", async (t) => {
  let workerCalls = 0;
  const webServer = createWebServer({
    workerClient: async () => {
      workerCalls += 1;
      return {
        category: "Unknown",
        message: "Unexpected worker call.",
        evidence: [],
        nextSteps: [],
      };
    },
  });
  const port = await listenOnFreePort(webServer);
  t.after(async () => {
    await closeServer(webServer);
  });

  const form = new FormData();
  form.set("url", "https://example.com");
  form.set("screenshot", new Blob(["not-an-image"], { type: "image/svg+xml" }), "page.svg");

  const response = await fetch(`http://127.0.0.1:${port}/scan`, {
    method: "POST",
    body: form,
  });

  assert.equal(response.status, 400);
  assert.equal(workerCalls, 0);
  const html = await response.text();
  assert.match(html, /Unsupported screenshot type/);
});

test("multipart submission sends a valid screenshot ephemerally to the worker", async (t) => {
  let receivedScreenshot: unknown;
  const webServer = createWebServer({
    workerClient: async (url, screenshot) => {
      assert.equal(url, "https://example.com");
      receivedScreenshot = screenshot;
      return {
        category: "Unknown",
        message: "Screenshot received.",
        evidence: ["Screenshot was validated."],
        nextSteps: ["Review the site carefully."],
      };
    },
  });
  const port = await listenOnFreePort(webServer);
  t.after(async () => {
    await closeServer(webServer);
  });

  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  const form = new FormData();
  form.set("url", "https://example.com");
  form.set("screenshot", new Blob([png], { type: "image/png" }), "page.png");

  const response = await fetch(`http://127.0.0.1:${port}/scan`, {
    method: "POST",
    body: form,
  });

  assert.equal(response.status, 200);
  assert.deepEqual(receivedScreenshot, {
    mimeType: "image/png",
    byteLength: png.length,
    dataBase64: png.toString("base64"),
  });
});

test("multipart submission accepts a screenshot at the 5 MiB limit", async (t) => {
  let receivedScreenshot: unknown;
  const webServer = createWebServer({
    workerClient: async (_url, screenshot) => {
      receivedScreenshot = screenshot;
      return {
        category: "Unknown",
        message: "Screenshot received.",
        evidence: [],
        nextSteps: [],
      };
    },
  });
  const port = await listenOnFreePort(webServer);
  t.after(async () => {
    await closeServer(webServer);
  });

  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(5 * 1024 * 1024 - 8),
  ]);
  const form = new FormData();
  form.set("url", "https://example.com");
  form.set("screenshot", new Blob([png], { type: "image/png" }), "page.png");

  const response = await fetch(`http://127.0.0.1:${port}/scan`, {
    method: "POST",
    body: form,
  });

  assert.equal(response.status, 200);
  assert.equal((receivedScreenshot as { byteLength: number }).byteLength, png.length);
});

test("multipart submission without a selected screenshot reaches the worker", async (t) => {
  let workerCalls = 0;
  let receivedScreenshot: unknown = "unset";
  const webServer = createWebServer({
    workerClient: async (url, screenshot) => {
      workerCalls += 1;
      assert.equal(url, "https://example.com");
      receivedScreenshot = screenshot;
      return {
        category: "No strong indicators found",
        message: "No strong indicators were found.",
        evidence: ["Bounded retrieval completed."],
        nextSteps: ["Stay cautious."],
      };
    },
  });
  const port = await listenOnFreePort(webServer);
  t.after(async () => {
    await closeServer(webServer);
  });

  const form = new FormData();
  form.set("url", "https://example.com");
  form.set("screenshot", new Blob([], { type: "application/octet-stream" }), "");

  const response = await fetch(`http://127.0.0.1:${port}/scan`, {
    method: "POST",
    body: form,
  });

  assert.equal(response.status, 200);
  assert.equal(workerCalls, 1);
  assert.equal(receivedScreenshot, undefined);
  const html = await response.text();
  assert.match(html, /<h1>No strong indicators found<\/h1>/);
});

test("multipart submission still rejects a named empty screenshot file", async (t) => {
  let workerCalls = 0;
  const webServer = createWebServer({
    workerClient: async () => {
      workerCalls += 1;
      return {
        category: "Unknown",
        message: "Should not run.",
        evidence: [],
        nextSteps: [],
      };
    },
  });
  const port = await listenOnFreePort(webServer);
  t.after(async () => {
    await closeServer(webServer);
  });

  const form = new FormData();
  form.set("url", "https://example.com");
  form.set("screenshot", new Blob([], { type: "image/png" }), "empty.png");

  const response = await fetch(`http://127.0.0.1:${port}/scan`, {
    method: "POST",
    body: form,
  });

  assert.equal(response.status, 400);
  assert.equal(workerCalls, 0);
});

test("multipart submission preserves mixed-case browser boundaries", async (t) => {
  let receivedUrl: string | undefined;
  const webServer = createWebServer({
    workerClient: async (url) => {
      receivedUrl = url;
      return {
        category: "No strong indicators found",
        message: "OK",
        evidence: ["Bounded retrieval completed."],
        nextSteps: [],
      };
    },
  });
  const port = await listenOnFreePort(webServer);
  t.after(async () => {
    await closeServer(webServer);
  });

  const boundary = "----WebKitFormBoundary7MA4YWxkTrZu0gW";
  const body =
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="url"\r\n\r\n` +
    `https://chatgpt.com\r\n` +
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="screenshot"; filename=""\r\n` +
    `Content-Type: application/octet-stream\r\n\r\n\r\n` +
    `--${boundary}--\r\n`;

  const response = await fetch(`http://127.0.0.1:${port}/scan`, {
    method: "POST",
    headers: {
      "content-type": `multipart/form-data; boundary=${boundary}`,
    },
    body,
  });

  assert.equal(response.status, 200);
  assert.equal(receivedUrl, "https://chatgpt.com");
});
