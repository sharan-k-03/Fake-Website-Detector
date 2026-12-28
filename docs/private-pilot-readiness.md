# Private pilot readiness

This package is suitable for a small invite-only pilot only. It is not a public-launch package and makes no completeness or safety claims.

## Explicit pilot gate

The owner must:

1. Create an explicit tester list and assign one rotation secret for the web and worker.
2. Deploy the web app and worker as separate services.
3. Keep the worker private and apply hosting egress restrictions.
4. Disable public access, analytics, scan history, URL-bearing reports, and screenshot storage.
5. Run `npm test`, `npm run typecheck`, and `npm run check:pilot`.
6. Complete the hosted privacy and unauthorized-access checks in `docs/private-pilot-deployment.md`.

`npm run check:pilot` blocks a pilot run when the starter benign fixtures exceed the 0% false-positive limit. It reports missed detections separately and does not claim that the fixture set proves real-world coverage.

## Tester feedback

Use the privacy-safe `/feedback` boundary. Feedback accepts short text only, discards it after acceptance, and rejects:

- HTTP or HTTPS URLs
- `www.` references
- URL, screenshot, image, or file fields
- Requests over 16 KiB

Do not invite feedback reports that paste or attach submitted URLs or screenshots.

## Known limitations

- English-language coverage only.
- Brand coverage is limited to Google, Microsoft, and Apple.
- Screenshots are format-validated, not OCR-processed.
- Page scripts are not executed.
- Retrieval and evidence limits can return `Unknown`.
- `No strong indicators found` and `Unknown` never certify a website safe.
- Missed detections and false alarms must be monitored with separate labeled fixtures.
