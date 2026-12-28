import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { pathToFileURL } from "node:url";
import { timingSafeEqual } from "node:crypto";

import { renderScanOutcome, type ScanOutcome } from "./result-view.ts";
import { createScanHandler } from "./scan-api.ts";
import { validateScreenshot } from "./screenshot.ts";
import { APP_STYLES } from "./ui-styles.ts";
import {
  createHttpWorkerClient,
  type ScanOrchestratorOptions,
} from "./scan-orchestrator.ts";

const MAX_FEEDBACK_BODY_BYTES = 16 * 1024;
const MAX_SCAN_BODY_BYTES = 6 * 1024 * 1024;
const INVITE_COOKIE_NAME = "pilot_invite";

export type WebServerOptions = ScanOrchestratorOptions & {
  inviteToken?: string;
};

function matchesInviteToken(supplied: string, expected: string): boolean {
  const suppliedBuffer = Buffer.from(supplied);
  const expectedBuffer = Buffer.from(expected);
  return suppliedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(suppliedBuffer, expectedBuffer);
}

function getInviteCookie(request: IncomingMessage): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (typeof cookieHeader !== "string") return undefined;

  for (const cookie of cookieHeader.split(";")) {
    const [name, ...valueParts] = cookie.trim().split("=");
    if (name !== INVITE_COOKIE_NAME || valueParts.length === 0) continue;
    try {
      return decodeURIComponent(valueParts.join("="));
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function isAuthorizedInvite(request: IncomingMessage, inviteToken: string | undefined): boolean {
  if (!inviteToken) return true;

  const authorization = request.headers.authorization;
  if (typeof authorization === "string" && authorization.toLowerCase().startsWith("bearer ")) {
    if (matchesInviteToken(authorization.slice(7).trim(), inviteToken)) return true;
  }

  const inviteHeader = request.headers["x-pilot-invite"];
  if (typeof inviteHeader === "string" && matchesInviteToken(inviteHeader, inviteToken)) return true;
  const cookie = getInviteCookie(request);
  return cookie !== undefined && matchesInviteToken(cookie, inviteToken);
}

const SHIELD_ICON =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>';

const INFO_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';

function renderInvitePage(showError = false): string {
  const errorBanner = showError
    ? '<p class="error-msg invite-error" role="alert">That invite code was not recognized. Check the code and try again.</p>'
    : "";

  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    "<title>Private pilot invite · Fake Website Detector</title>",
    `<style>${APP_STYLES}</style>`,
    "</head>",
    "<body>",
    '<main class="page-narrow">',
    '<div class="card">',
    '<div class="card-header">',
    `<span class="brand-mark">${SHIELD_ICON}</span>`,
    "<div>",
    '<h1 class="card-title">Private pilot invite</h1>',
    '<p class="card-subtitle">Fake Website Detector</p>',
    "</div>",
    "</div>",
    '<p class="card-subtitle" style="margin-bottom:16px">Enter the invite code you received from the pilot owner to access the link checker.</p>',
    errorBanner,
    '<form method="post" action="/invite">',
    '<div class="field">',
    '<label for="invite-token">Invite code</label>',
    '<input id="invite-token" name="token" type="password" autocomplete="current-password" placeholder="Enter your invite code" required />',
    "</div>",
    '<button class="btn btn-primary" type="submit">Continue</button>',
    "</form>",
    '<p class="invite-footer">Invite-only pilot · No accounts · No scan history stored</p>',
    "</div>",
    "</main>",
    "</body>",
    "</html>",
  ].join("\n");
}

function parsePrivacySafeFeedback(
  contentType: string,
  body: Buffer,
): { ok: true } | { ok: false; message: string } {
  let parsed: unknown;
  if (contentType.includes("application/json")) {
    try {
      parsed = JSON.parse(body.toString("utf8"));
    } catch {
      return { ok: false, message: "Feedback must be valid JSON." };
    }
  } else if (contentType.includes("application/x-www-form-urlencoded")) {
    const params = new URLSearchParams(body.toString("utf8"));
    parsed = { message: params.get("message") };
  } else {
    return { ok: false, message: "Feedback must use JSON or form encoding." };
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, message: "Feedback must contain only privacy-safe text." };
  }

  const keys = Object.keys(parsed);
  if (keys.length !== 1 || keys[0] !== "message") {
    return { ok: false, message: "Feedback cannot include URLs, screenshots, or other fields." };
  }

  const message = (parsed as { message?: unknown }).message;
  if (typeof message !== "string" || message.trim().length === 0 || message.length > 2_000) {
    return { ok: false, message: "Feedback text must be between 1 and 2000 characters." };
  }

  if (
    /https?:\/\/|www\./i.test(message) ||
    /(?:^|[/?&])(?:url|screenshot|image|file)=/i.test(message)
  ) {
    return { ok: false, message: "Remove URLs and image or screenshot references before submitting feedback." };
  }

  return { ok: true };
}

export function renderSubmissionPage(outcome?: ScanOutcome): string {
  const resultSection = outcome ? renderScanOutcome(outcome) : "";

  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    "<title>Fake Website Detector (Pilot)</title>",
    `<style>${APP_STYLES}</style>`,
    "</head>",
    "<body>",
    '<main class="page">',
    '<header class="topbar">',
    '<a class="brand" href="/">',
    `<span class="brand-mark">${SHIELD_ICON}</span>`,
    "<span>Fake Website Detector</span>",
    "</a>",
    '<span class="pill pill-accent">Private Pilot</span>',
    "</header>",
    '<section class="hero">',
    "<h1>Check a suspicious website link</h1>",
    "<p>Check one suspicious HTTP or HTTPS link for phishing and brand-impersonation indicators. This pilot never declares any website safe.</p>",
    "</section>",
    resultSection,
    '<section class="card" aria-labelledby="scan-heading">',
    '<h2 id="scan-heading" class="card-title">Submit a link to inspect</h2>',
    '<p class="card-subtitle" style="margin-bottom:18px">Paste the full URL starting with http:// or https://. Screenshots are optional.</p>',
    '<form id="scan-form" method="post" action="/scan" enctype="multipart/form-data">',
    '<div class="field">',
    '<label for="url-input">Website URL</label>',
    '<input id="url-input" name="url" type="url" required placeholder="https://example.com" />',
    "</div>",
    '<div class="field">',
    '<label for="screenshot-input">Screenshot <span class="optional-tag">(optional)</span></label>',
    '<div class="file-drop">',
    '<input id="screenshot-input" name="screenshot" type="file" accept="image/png,image/jpeg,image/webp" />',
    '<span id="file-hint" class="file-hint">PNG, JPEG, or WebP · max 5 MiB</span>',
    "</div>",
    "</div>",
    '<p id="privacy-notice" class="notice">',
    INFO_ICON,
    "<span><strong>Remote processing notice:</strong> the submitted URL is sent to an isolated analysis worker for this one-time scan and discarded immediately afterward.</span>",
    "</p>",
    '<button id="submit-button" class="btn btn-primary" type="submit">Check URL</button>',
    '<p id="processing-status" class="status-msg" role="status" aria-live="polite"></p>',
    '<p id="form-error" class="error-msg" role="alert" aria-live="polite"></p>',
    "</form>",
    "</section>",
    '<section class="card-subtle" aria-labelledby="limits-heading">',
    '<h2 id="limits-heading" class="card-title" style="margin-bottom:12px">Coverage &amp; detection limitations</h2>',
    '<div class="meta-grid">',
    '<div class="meta-item">',
    "<h3>Starter brand coverage</h3>",
    '<div class="brand-pills">',
    '<span class="pill">Google</span>',
    '<span class="pill">Microsoft</span>',
    '<span class="pill">Apple</span>',
    "</div>",
    "<p>Coverage is incomplete; unsupported brands return Unknown.</p>",
    "</div>",
    '<div class="meta-item">',
    "<h3>Detection limitations</h3>",
    "<p>English-language analysis and no claim of comprehensive brand coverage. The worker does not execute page scripts and does not OCR screenshots. Never declares a website safe.</p>",
    "</div>",
    "</div>",
    "</section>",
    '<section class="card-subtle" aria-labelledby="feedback-heading">',
    '<h2 id="feedback-heading" class="card-title">Private pilot feedback</h2>',
    '<p class="card-subtitle" style="margin-bottom:14px">Share usability feedback only. Do not include submitted URLs, screenshots, or image links.</p>',
    '<form id="feedback-form" method="post" action="/feedback">',
    '<div class="field">',
    '<label for="feedback-message">Feedback</label>',
    '<textarea id="feedback-message" name="message" maxlength="2000" placeholder="What was clear or confusing about the result?" required></textarea>',
    "</div>",
    '<button class="btn btn-secondary" type="submit">Send privacy-safe feedback</button>',
    '<p id="feedback-status" class="invite-footer" style="text-align:left;margin-top:10px" role="status" aria-live="polite"></p>',
    "</form>",
    "</section>",
    '<p class="footer-note">One-time analysis · No accounts · No scan history retained</p>',
    "</main>",
    "<script>",
    'const form = document.getElementById("scan-form");',
    'const input = document.getElementById("url-input");',
    'const screenshotInput = document.getElementById("screenshot-input");',
    'const fileHint = document.getElementById("file-hint");',
    'const errorEl = document.getElementById("form-error");',
    'const statusEl = document.getElementById("processing-status");',
    'const submitButton = document.getElementById("submit-button");',
    'screenshotInput?.addEventListener("change", () => {',
    "  if (!fileHint || !screenshotInput) return;",
    "  const file = screenshotInput.files && screenshotInput.files[0];",
    '  fileHint.textContent = file ? `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)` : "PNG, JPEG, or WebP · max 5 MiB";',
    "});",
    'form?.addEventListener("submit", (event) => {',
    "  if (!input || !errorEl) return;",
    "  const raw = input.value.trim();",
    "  try {",
    "    const parsed = new URL(raw);",
    '    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname) {',
    '      throw new Error("Unsupported protocol");',
    "    }",
    '    errorEl.textContent = "";',
    "  } catch {",
    "    event.preventDefault();",
    '    errorEl.textContent = "Enter a complete HTTP or HTTPS URL.";',
    '    if (statusEl) statusEl.textContent = "";',
    "    return;",
    "  }",
    '  if (statusEl) statusEl.textContent = "Checking this URL. Please wait.";',
    "  if (submitButton) submitButton.disabled = true;",
    "});",
    'window.addEventListener("pageshow", () => {',
    "  if (submitButton) submitButton.disabled = false;",
    '  if (statusEl) statusEl.textContent = "";',
    "});",
    'const feedbackForm = document.getElementById("feedback-form");',
    'const feedbackInput = document.getElementById("feedback-message");',
    'const feedbackStatus = document.getElementById("feedback-status");',
    'feedbackForm?.addEventListener("submit", async (event) => {',
    "  if (!feedbackInput || !feedbackStatus) return;",
    "  event.preventDefault();",
    '  feedbackStatus.textContent = "Sending feedback...";',
    "  try {",
    '    const res = await fetch("/feedback", {',
    '      method: "POST",',
    '      headers: { "content-type": "application/json" },',
    "      body: JSON.stringify({ message: feedbackInput.value }),",
    "    });",
    "    if (res.ok) {",
    '      feedbackInput.value = "";',
    '      feedbackStatus.textContent = "Thanks — your privacy-safe feedback was accepted.";',
    "    } else {",
    "      const data = await res.json().catch(() => ({}));",
    '      feedbackStatus.textContent = data.error || "Feedback could not be submitted.";',
    "    }",
    "  } catch {",
    '    feedbackStatus.textContent = "Feedback could not be submitted right now.";',
    "  }",
    "});",
    "</script>",
    "</body>",
    "</html>",
  ].join("\n");
}

function sendText(
  response: ServerResponse,
  status: number,
  contentType: string,
  body: string,
): void {
  const buffer = Buffer.from(body, "utf8");
  response.writeHead(status, {
    "content-type": contentType,
    "content-length": String(buffer.byteLength),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    "referrer-policy": "no-referrer",
    "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "strict-transport-security": "max-age=31536000; includeSubDomains",
  });
  response.end(buffer);
}

async function readBoundedRequestBody(
  request: IncomingMessage,
  maxBytes: number,
): Promise<{ exceeded: true } | { exceeded: false; text: string; buffer: Buffer }> {
  const declared = request.headers["content-length"];
  if (typeof declared === "string") {
    const parsedLength = Number(declared);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      return { exceeded: true };
    }
  }

  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.byteLength;
    if (total > maxBytes) {
      return { exceeded: true };
    }
    chunks.push(buffer);
  }

  return {
    exceeded: false,
    text: Buffer.concat(chunks, total).toString("utf8"),
    buffer: Buffer.concat(chunks, total),
  };
}

type MultipartScreenshot = {
  mimeType: string;
  byteLength: number;
  filename: string;
  dataBase64: string;
};

function parseMultipartSubmission(
  contentType: string,
  body: Buffer,
): { url: unknown; screenshot?: MultipartScreenshot } {
  const boundaryMatch =
    contentType.match(/boundary=(?:\"([^\"]+)\"|([^;]+))/i);
  if (!boundaryMatch) return { url: undefined };

  const boundary = boundaryMatch[1] ?? boundaryMatch[2]?.trim();
  if (!boundary) return { url: undefined };

  const delimiter = Buffer.from(`--${boundary}`);
  let url: unknown;
  let screenshot: MultipartScreenshot | undefined;
  let offset = 0;

  while (offset < body.length) {
    const delimiterIndex = body.indexOf(delimiter, offset);
    if (delimiterIndex === -1) break;

    const partStart = delimiterIndex + delimiter.length;
    if (body[partStart] === 45 && body[partStart + 1] === 45) {
      break;
    }
    const contentStart = body[partStart] === 13 && body[partStart + 1] === 10
      ? partStart + 2
      : partStart;

    const nextDelimiter = body.indexOf(delimiter, contentStart);
    if (nextDelimiter === -1) break;

    let partEnd = nextDelimiter;
    if (body[partEnd - 2] === 13 && body[partEnd - 1] === 10) {
      partEnd -= 2;
    }

    const part = body.subarray(contentStart, partEnd);
    const headerEnd = part.indexOf("\r\n\r\n");
    if (headerEnd === -1) {
      offset = nextDelimiter;
      continue;
    }

    const headers = part.subarray(0, headerEnd).toString("latin1");
    const content = part.subarray(headerEnd + 4);
    const nameMatch = headers.match(/(?:^|[\r\n])Content-Disposition:[^\r\n]*[;\s]name="([^"]+)"/i);
    const name = nameMatch?.[1];

    if (name === "url") {
      url = content.toString("utf8").trim();
    } else if (name === "screenshot") {
      const filenameMatch = headers.match(/[;\s]filename="([^"]*)"/i);
      const typeMatch = headers.match(/(?:^|[\r\n])Content-Type:\s*([^\r\n;]+)/i);
      const filename = filenameMatch?.[1] ?? "";
      // Browsers send an empty file part (filename="" and 0 bytes) when no screenshot is selected.
      if (filename !== "" || content.byteLength > 0) {
        screenshot = {
          filename,
          mimeType: typeMatch?.[1]?.trim().toLowerCase() ?? "application/octet-stream",
          byteLength: content.byteLength,
          dataBase64: content.toString("base64"),
        };
      }
    }

    offset = nextDelimiter;
  }

  return screenshot ? { url, screenshot } : { url };
}

function parseSubmittedUrl(
  contentType: string,
  rawBody: string,
): { ok: true; url: unknown } | { ok: false } {
  if (contentType.includes("application/json")) {
    try {
      const parsed: unknown = JSON.parse(rawBody);
      if (typeof parsed !== "object" || parsed === null) {
        return { ok: false };
      }
      return {
        ok: true,
        url: "url" in parsed ? (parsed as { url: unknown }).url : undefined,
      };
    } catch {
      return { ok: false };
    }
  }

  if (contentType.includes("application/x-www-form-urlencoded")) {
    const params = new URLSearchParams(rawBody);
    return { ok: true, url: params.get("url") ?? "" };
  }

  return { ok: false };
}

export function createWebServer(options: WebServerOptions = {}) {
  const inviteToken =
    options.inviteToken ??
    process.env.PILOT_INVITE_TOKEN ??
    process.env.INVITE_TOKEN ??
    undefined;
  const handleScan = createScanHandler(options);

  return createServer(async (request, response) => {
    const method = request.method ?? "GET";
    const pathname = (request.url ?? "/").split("?", 1)[0] ?? "/";

    if (method === "POST" && pathname === "/invite") {
      if (!inviteToken) {
        sendText(
          response,
          503,
          "text/plain; charset=utf-8",
          "Invite access is not configured.",
        );
        return;
      }

      const bodyResult = await readBoundedRequestBody(request, MAX_FEEDBACK_BODY_BYTES);
      if (bodyResult.exceeded) {
        sendText(response, 413, "text/plain; charset=utf-8", "Invite request exceeded the size limit.");
        return;
      }

      const contentType = (request.headers["content-type"] ?? "").toLowerCase();
      const params = contentType.includes("application/x-www-form-urlencoded")
        ? new URLSearchParams(bodyResult.text)
        : new URLSearchParams();
      const suppliedToken = params.get("token");
      if (suppliedToken === null || !matchesInviteToken(suppliedToken, inviteToken)) {
        sendText(
          response,
          401,
          "text/html; charset=utf-8",
          renderInvitePage(true),
        );
        return;
      }

      response.writeHead(303, {
        location: "/",
        "set-cookie": `${INVITE_COOKIE_NAME}=${encodeURIComponent(inviteToken)}; Path=/; Max-Age=43200; HttpOnly; Secure; SameSite=Strict`,
        "cache-control": "no-store",
        "content-length": "0",
      });
      response.end();
      return;
    }

    if (pathname !== "/health" && !isAuthorizedInvite(request, inviteToken)) {
      if (method === "GET" && pathname === "/") {
        sendText(response, 401, "text/html; charset=utf-8", renderInvitePage());
        return;
      }
      sendText(
        response,
        401,
        "application/json; charset=utf-8",
        JSON.stringify({
          category: "Unknown",
          message: "This private pilot requires an invite.",
          evidence: [],
          nextSteps: ["Use an authorized invite to continue."],
        }),
      );
      return;
    }

    if (method === "GET" && pathname === "/") {
      sendText(response, 200, "text/html; charset=utf-8", renderSubmissionPage());
      return;
    }

    if (method === "GET" && pathname === "/health") {
      sendText(
        response,
        200,
        "application/json; charset=utf-8",
        JSON.stringify({ status: "ok" }),
      );
      return;
    }

    if (method === "POST" && pathname === "/feedback") {
      const bodyResult = await readBoundedRequestBody(request, MAX_FEEDBACK_BODY_BYTES);
      if (bodyResult.exceeded) {
        sendText(
          response,
          413,
          "application/json; charset=utf-8",
          JSON.stringify({ error: "Feedback exceeded the size limit." }),
        );
        return;
      }

      const contentType = (request.headers["content-type"] ?? "").toLowerCase();
      const result = parsePrivacySafeFeedback(contentType, bodyResult.buffer);
      if (!result.ok) {
        sendText(
          response,
          400,
          "application/json; charset=utf-8",
          JSON.stringify({ error: result.message }),
        );
        return;
      }

      sendText(
        response,
        202,
        "application/json; charset=utf-8",
        JSON.stringify({ accepted: true }),
      );
      return;
    }

    if (method === "POST" && pathname === "/scan") {
      const rawContentType = request.headers["content-type"] ?? "";
      const contentType = rawContentType.toLowerCase();
      const wantsJson =
        contentType.includes("application/json") ||
        (request.headers.accept ?? "").includes("application/json");

      const bodyResult = await readBoundedRequestBody(request, MAX_SCAN_BODY_BYTES);
      if (bodyResult.exceeded) {
        const outcome: ScanOutcome = {
          category: "Unknown",
          message: "Scan request exceeded the size limit.",
          evidence: [],
          nextSteps: ["Submit a single HTTP or HTTPS URL."],
        };
        if (wantsJson) {
          sendText(response, 413, "application/json; charset=utf-8", JSON.stringify(outcome));
        } else {
          sendText(response, 413, "text/html; charset=utf-8", renderSubmissionPage(outcome));
        }
        return;
      }

      const multipartSubmission = contentType.includes("multipart/form-data")
        ? parseMultipartSubmission(rawContentType, bodyResult.buffer)
        : null;

      if (
        multipartSubmission?.screenshot &&
        !validateScreenshot(
          multipartSubmission.screenshot.mimeType,
          multipartSubmission.screenshot.byteLength,
        )
      ) {
        const outcome: ScanOutcome = {
          category: "Unknown",
          message: "Unsupported screenshot type or size.",
          evidence: ["The screenshot must be a PNG, JPEG, or WebP under 5 MiB."],
          nextSteps: ["Choose a supported screenshot format and try again."],
        };
        if (wantsJson) {
          sendText(response, 400, "application/json; charset=utf-8", JSON.stringify(outcome));
        } else {
          sendText(response, 400, "text/html; charset=utf-8", renderSubmissionPage(outcome));
        }
        return;
      }

      const submitted = multipartSubmission
        ? {
            ok: true,
            url: multipartSubmission.url,
            ...(multipartSubmission.screenshot
              ? {
                  screenshot: {
                    mimeType: multipartSubmission.screenshot.mimeType,
                    byteLength: multipartSubmission.screenshot.byteLength,
                    dataBase64: multipartSubmission.screenshot.dataBase64,
                  },
                }
              : {}),
          }
        : parseSubmittedUrl(contentType, bodyResult.text);
      const scanResponse = submitted.ok
        ? await handleScan({
            url: submitted.url,
            ...("screenshot" in submitted ? { screenshot: submitted.screenshot } : {}),
          })
        : await handleScan(null);

      if (wantsJson) {
        sendText(
          response,
          scanResponse.status,
          "application/json; charset=utf-8",
          JSON.stringify(scanResponse.body),
        );
      } else {
        sendText(
          response,
          scanResponse.status,
          "text/html; charset=utf-8",
          renderSubmissionPage(scanResponse.body),
        );
      }
      return;
    }

    sendText(response, 404, "text/plain; charset=utf-8", "Not found.");
  });
}

const isMainModule =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  const host = process.env.WEB_HOST ?? "127.0.0.1";
  const port = Number(process.env.WEB_PORT ?? "3000");
  const workerEndpoint = process.env.WORKER_SCAN_URL ?? "http://127.0.0.1:8001/scan";
  const pilotInviteToken = process.env.PILOT_INVITE_TOKEN;
  const workerAuthToken = process.env.WORKER_INVITE_TOKEN;

  if (!pilotInviteToken || !workerAuthToken || pilotInviteToken !== workerAuthToken) {
    throw new Error(
      "PILOT_INVITE_TOKEN and WORKER_INVITE_TOKEN must both be configured to the same value.",
    );
  }

  const server = createWebServer({
    workerClient: createHttpWorkerClient({
      endpoint: workerEndpoint,
      ...(workerAuthToken ? { authToken: workerAuthToken } : {}),
    }),
  });

  server.listen(port, host, () => {
    console.log(`Web app listening on http://${host}:${port}`);
  });
}
