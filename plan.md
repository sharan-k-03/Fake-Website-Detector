# Fake Website Detector — MVP Plan

## Goal

Build a working, invite-only web app that helps people assess a suspicious website before trusting it. A user submits one URL and may attach a screenshot. The detector focuses on phishing and brand impersonation, provides evidence and safe next steps, and does not claim that any site is safe.

The first release is a private pilot for the owner and a small invited tester group. It is not a public security service.

## Product decisions

- **Audience:** Everyday people checking a link.
- **Coverage:** English-language analysis, globally accessible; phishing and brand impersonation only.
- **Inputs:** One URL per scan, with an optional screenshot. Require the URL even when a screenshot is attached.
- **Detection:** Combine reputable public threat reports with explainable URL and page signals. Inspect the submitted site using a limited, isolated fetch. Analyze screenshots with non-generative OCR/signals.
- **Brand coverage:** Maintain a documented starter catalog. Make its coverage visible; use `Unknown` if the claimed brand is unsupported or evidence is insufficient.
- **Results:** `High risk`, `Suspicious`, `No strong indicators found`, or `Unknown`. Show evidence and safe next steps. Never label a site “safe.”
- **Error tradeoff:** Prefer avoiding false alarms; use `Unknown` rather than overstating weak evidence.
- **Privacy:** Clearly disclose remote processing. Use URLs and screenshots only for the current scan, then discard them. Do not retain scan history or accept URL-bearing feedback reports. Keep only privacy-safe aggregate counts.
- **Access:** No detector-specific accounts. Protect the hosted pilot with an invite-only access gate.
- **Dependencies:** Start with public/open threat feeds after checking their terms and coverage. No paid intelligence dependency or generative AI in the MVP.
- **Technology:** No existing project stack or user constraint was identified. Use the simplest stack that meets the isolation and access requirements.

## Recommended architecture

1. **Web app:** TypeScript and Next.js for the URL submission flow, consent/privacy notices, results, and scan orchestration.
2. **Analysis worker:** A separately deployed Python service/container for threat-feed checks, controlled page retrieval, HTML signals, and screenshot OCR. Keep it isolated from the web app and give it tightly restricted network access.
3. **Threat feeds:** Implement replaceable feed adapters. Select specific public feeds only after verifying freshness, permitted use, coverage, and attribution requirements.
4. **Signals:** Combine feed matches with explainable indicators such as domain/URL characteristics, redirects, page text/form signals, screenshot OCR, and comparison against the supported brand catalog. Record which signals contributed to a result.
5. **Storage:** Do not persist submitted URLs, page contents, screenshots, or per-scan results. If pilot metrics are needed, store aggregate counts by date and result category only, with no user or URL identifiers.
6. **Access and hosting:** Deploy behind a hosting-platform or identity-provider invite gate. Ensure the gate covers both the web interface and scan endpoints. Choose a provider only after confirming it supports the worker's isolation and outbound-network restrictions.

## Scan and privacy safeguards

- Accept only HTTP and HTTPS URLs; reject unsupported schemes and malformed input.
- Run all live retrieval in the isolated worker. Restrict destinations to public web endpoints, re-check each redirect, and block access to private, loopback, link-local, and cloud-metadata networks.
- Do not execute page scripts, submit forms, use cookies, or follow links beyond the submitted URL and its redirects.
- Apply strict time, redirect, response-size, and concurrency limits. Fail closed to `Unknown` when a safe scan cannot be completed.
- Accept only common raster screenshot formats (PNG, JPEG, or WebP); enforce a size limit and validate file contents rather than trusting the filename.
- Keep scan payloads in memory or temporary storage only. Remove temporary files after every success or failure.
- Redact URL paths and query strings from application, proxy, and error logs. Avoid request-body capture and third-party analytics that collect scan data.
- Explain before submission that the URL and optional screenshot are sent to the service for analysis. Do not promise that all malicious sites will be detected.

## User flow

1. The user enters a URL and optionally attaches a screenshot.
2. The app presents a concise remote-processing notice and starts the scan after submission.
3. The worker checks feeds and signals within fixed limits, returning a risk category, evidence, and safe next steps.
4. The app displays the result without a “safe” verdict. On scan errors or insufficient evidence, it displays `Unknown` and explains why.
5. The app discards the URL, screenshot, and scan details; only permitted aggregate counts remain.

## Milestones

### 1. Foundation and source review

- Create the TypeScript web app and Python worker projects.
- Define the scan request/response contract and the risk-result vocabulary.
- Review candidate public threat feeds for terms, freshness, and English/global coverage.
- Define the initial brand-catalog curation and update process.
- Select hosting that supports invite-only access and worker egress controls.

**Exit criteria:** The projects run locally; source and brand-catalog policies are documented; no scan payload is persisted by default.

### 2. Safe scan pipeline

- Implement URL validation and the isolated, bounded page fetch.
- Add feed adapters and explainable URL/page signals.
- Add screenshot validation and OCR processing.
- Return `Unknown` for fetch failures, unsupported brands, and insufficient evidence.
- Add log redaction and cleanup on both successful and failed scans.

**Exit criteria:** A scan returns structured evidence and a result; fetch restrictions, timeouts, redirects, upload limits, and cleanup are covered by tests.

### 3. User experience

- Build the single-URL form, optional screenshot upload, processing notice, and result view.
- Show evidence and practical next steps for each result category.
- Make catalog, language, and detection limitations visible.
- Keep the app accountless and omit history, URL-bearing reports, and public sharing.

**Exit criteria:** A tester can complete a scan and understand the result without being told that a site is safe.

### 4. Private pilot and validation

- Deploy behind an invite-only access gate and verify that scan endpoints are protected too.
- Test with a labeled set of known phishing/impersonation examples and benign sites using safe fixtures or controlled environments.
- Measure false alarms and missed detections; tune thresholds conservatively and document limitations.
- Verify that logs, temporary files, analytics, and error handling do not retain scan payloads.
- Gather tester feedback without collecting submitted URLs or screenshots.

**Exit criteria:** The pilot meets agreed false-positive expectations, privacy checks pass, and the known limitations are documented before any public-launch decision.

## Validation checklist

- Unit tests for URL parsing, feed matching, signal aggregation, label selection, and unsupported-brand handling.
- Integration tests for valid scans, redirects, blocked destinations, network failures, oversized responses, invalid screenshots, and OCR failures.
- Privacy tests confirming that submitted URLs, screenshots, response bodies, and per-scan results do not appear in persistent storage or logs.
- Evaluation against separate benign and known-malicious datasets; report false-positive and false-negative rates rather than a single accuracy score.
- Manual usability and accessibility review of the submission flow, notices, evidence, and `Unknown` state.

## Out of scope for the MVP

- Browser extension, mobile app, batch scanning, or automatic blocking.
- Misinformation/content-truth evaluation.
- Generative AI or paid threat-intelligence APIs.
- User accounts, scan history, public feedback reports, or a public anonymous launch.
- A claim of comprehensive brand or language coverage.
