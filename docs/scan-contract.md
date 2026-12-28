# Scan Request & Outcome Contract

This document defines the HTTP contract between the TypeScript web app and the separately running Python analysis worker for a **Scan** and its **Scan Outcome** (per [GLOSSARY.md](../GLOSSARY.md)).

## Endpoints

### `GET /health`
Returns worker readiness without touching external networks.

**Response (`200 OK`):**
```json
{ "status": "ok" }
```

### `POST /scan`
Runs a single bounded **Scan** for one HTTP or HTTPS URL.

**Request headers:** `Content-Type: application/json`

**Request body:**
```json
{
  "url": "https://example.com/page"
}
```

- Only `http:` and `https:` URLs with a non-empty hostname are accepted.
- Submitted URL paths and query strings are **never** logged or persisted.
- Payloads live in memory only and are discarded after success or failure.

**Response body (`ScanOutcome`):**
```json
{
  "category": "High risk" | "Suspicious" | "No strong indicators found" | "Unknown",
  "message": "Plain-language summary of the outcome.",
  "evidence": ["Short explainable evidence item."],
  "nextSteps": ["Practical safe next step."]
}
```

**Status codes:**
| Status | Meaning |
| :--- | :--- |
| `200 OK` | Bounded **Scan** finished (in Ticket 01, returns `Unknown` with fetch/insufficient-evidence details; never claims a site is safe). |
| `400 Bad Request` | Malformed JSON, missing `url`, or invalid/unsupported URL scheme. Returns `Unknown`. |
| `405 Method Not Allowed` | Unsupported HTTP method. |
| `413 Payload Too Large` | Worker JSON request body exceeds 7 MiB. The web app accepts multipart scan bodies up to 6 MiB. |
| `429 Too Many Requests` | Worker concurrency limit reached; retry later. |
| `500 Internal Server Error` | Unexpected worker error. Returns `Unknown` without stack traces or submitted URL details. |

## Safety Defaults

- Redirects are **not** followed (`3xx` returns `Unknown`).
- Redirect targets are re-validated for scheme, hostname, literal IPs, and DNS resolution before follow-up is rejected.
- Concurrent scans are capped with `--max-concurrency` (16 by default); excess requests fail closed with `429`.
- Private, loopback, link-local, unspecified, multicast, reserved, and cloud-metadata destinations are blocked **before** connecting (both literal IPs and DNS-resolved addresses).
- Local end-to-end tests may explicitly opt in to a controlled fixture origin via `--allow-fixture-origin <scheme://host:port>` on the worker process; all other private/loopback targets remain blocked.
- Strict timeout (`5s` default) and streaming response-size limit (`1 MiB` default) abort reads before buffering oversized bodies.
- Completed retrievals with credential, verification, account, embedded-username, or literal-IP URL evidence return `Suspicious` with explainable evidence.
- Completed retrievals with no URL risk evidence return `No strong indicators found`; never use “safe” as a verdict.
- Failed retrieval, insufficient evidence, or conflicting evidence returns `Unknown`.
- Replaceable threat-feed fixtures support exact hostname matches, source attribution, optional detail URLs, and `freshUntil` expiry.
- Missing, invalid, stale, or no-match feed coverage is conservative; absence is not evidence that a site is safe.
- Bounded HTML text and form signals are analyzed without executing scripts or submitting forms.
- Page scripts and styles are excluded from text analysis; no follow-on page links are fetched.
- Multipart web submissions may include one optional PNG, JPEG, or WebP screenshot up to 5 MiB; the web request limit is 6 MiB to allow multipart framing.
- The worker JSON request limit is 7 MiB to allow base64 encoding and metadata for a 5 MiB screenshot.
- The worker validates screenshot base64 data, declared size, MIME type, and file signature; malformed or unsupported screenshots fail closed.
- Valid screenshot format evidence is ephemeral and is discarded with the scan payload.
- Screenshot OCR is not enabled by this slice; supported screenshot signals are limited to bounded format validation.
- The starter catalog visibly covers Google, Microsoft, and Apple.
- Supported brand names or official seeded domains add catalog evidence but do not determine the category alone.
- Unsupported brand claims fail closed to `Unknown`; absent catalog matches are not evidence that a site is safe.
- Weak or conflicting page evidence returns `Unknown`; combined brand/sign-in or credential-form evidence may return `Suspicious` or `High risk`.
- Logs never include URL paths, query strings, request bodies, or response bodies.
- `GET /` and `POST /scan` on the web app require `Authorization: Bearer <PILOT_INVITE_TOKEN>` or `X-Pilot-Invite: <PILOT_INVITE_TOKEN>` when `PILOT_INVITE_TOKEN` is configured.
- `POST /scan` on the worker requires the same bearer or header when `WORKER_INVITE_TOKEN` or `PILOT_INVITE_TOKEN` is configured.
- Public health endpoints remain unauthenticated readiness checks and return no submitted payload data.
