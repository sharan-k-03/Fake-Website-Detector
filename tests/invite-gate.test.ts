import assert from "node:assert/strict";
import test from "node:test";
import type { AddressInfo } from "node:net";

import { createWebServer } from "../src/web-server.ts";

test("invitee can enter the code in a browser and continue with a secure session cookie", async () => {
  const server = createWebServer({
    inviteToken: "pilot-secret",
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;

  try {
    const invitePage = await fetch(`http://127.0.0.1:${address.port}/`);
    assert.equal(invitePage.status, 401);
    assert.match(await invitePage.text(), /name="token"/);

    const exchange = await fetch(`http://127.0.0.1:${address.port}/invite`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: "pilot-secret" }),
      redirect: "manual",
    });
    assert.equal(exchange.status, 303);
    assert.equal(exchange.headers.get("location"), "/");
    const setCookie = exchange.headers.get("set-cookie") ?? "";
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /Secure/i);
    assert.match(setCookie, /SameSite=Strict/i);

    const cookie = setCookie.split(";", 1)[0];
    assert.ok(cookie);
    const authorizedPage = await fetch(`http://127.0.0.1:${address.port}/`, {
      headers: { cookie },
    });
    assert.equal(authorizedPage.status, 200);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test("invalid invite code does not establish a browser session", async () => {
  const server = createWebServer({ inviteToken: "pilot-secret" });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/invite`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: "wrong-secret" }),
    });
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("set-cookie"), null);
    assert.match(await response.text(), /name="token"/);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test("web invite gate rejects unauthorized interface and scan requests", async () => {
  const server = createWebServer({
    inviteToken: "pilot-secret",
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;

  try {
    const unauthorizedPage = await fetch(`http://127.0.0.1:${address.port}/`);
    assert.equal(unauthorizedPage.status, 401);
    assert.equal(unauthorizedPage.headers.get("cache-control"), "no-store");

    const unauthorizedScan = await fetch(`http://127.0.0.1:${address.port}/scan`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "https://example.com" }),
    });
    assert.equal(unauthorizedScan.status, 401);

    const authorizedPage = await fetch(`http://127.0.0.1:${address.port}/`, {
      headers: { authorization: "Bearer pilot-secret" },
    });
    assert.equal(authorizedPage.status, 200);

    const health = await fetch(`http://127.0.0.1:${address.port}/health`);
    assert.equal(health.status, 200);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test("web responses include browser security headers", async () => {
  const server = createWebServer({ inviteToken: "pilot-secret" });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/`, {
      headers: { authorization: "Bearer pilot-secret" },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.match(response.headers.get("content-security-policy") ?? "", /default-src 'none'/);
    assert.match(response.headers.get("referrer-policy") ?? "", /no-referrer/);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test("privacy-safe feedback rejects URLs and screenshot fields", async () => {
  const server = createWebServer({ inviteToken: "pilot-secret" });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;

  try {
    const authorizedHeaders = {
      authorization: "Bearer pilot-secret",
      "content-type": "application/json",
    };

    const safeFeedback = await fetch(`http://127.0.0.1:${address.port}/feedback`, {
      method: "POST",
      headers: authorizedHeaders,
      body: JSON.stringify({ message: "The Unknown state and next steps were clear." }),
    });
    assert.equal(safeFeedback.status, 202);

    const urlFeedback = await fetch(`http://127.0.0.1:${address.port}/feedback`, {
      method: "POST",
      headers: authorizedHeaders,
      body: JSON.stringify({ message: "This result concerned https://example.com/report?q=1" }),
    });
    assert.equal(urlFeedback.status, 400);

    const screenshotFeedback = await fetch(`http://127.0.0.1:${address.port}/feedback`, {
      method: "POST",
      headers: authorizedHeaders,
      body: JSON.stringify({ screenshot: "data:image/png;base64,AAAA" }),
    });
    assert.equal(screenshotFeedback.status, 400);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
