# Slice 09 evaluation and usability

## Conservative threshold policy

The result thresholds intentionally prefer `Unknown` and `Suspicious` over a confident malicious verdict. A category is considered a false positive only when a labeled benign fixture is classified `Suspicious` or `High risk`. A known-malicious fixture is considered a false negative unless it is classified `Suspicious` or `High risk`.

`Unknown` is not an unsafe “safe” verdict and is not counted as a malicious or benign label in the result UI.

## Fixture sets

Separate fixture data is kept in:

- `tests/fixtures/evaluation-benign.json`
- `tests/fixtures/evaluation-malicious.json`

Do not merge these sets or derive one set from the other. Add more fixtures without retaining real user URLs or screenshots.

The starter measured set has no false positives and no false negatives. These small fixtures validate the harness and do not establish production accuracy.

## Usability and accessibility checklist

- The URL and screenshot fields have visible labels.
- The remote-processing notice is visible before submission.
- Submission shows `Checking this URL. Please wait.` in a live status region and disables repeat submission.
- Invalid URLs show an alert and keep repeat submission available.
- Evidence and safe next steps are visible for every result category.
- Unknown states explain uncertainty and do not certify a website safe.
- Brand coverage, incomplete language coverage, screenshot OCR limitations, and script-execution limitations are visible.
- Untrusted evidence and messages remain escaped in the HTML result view.
- Keyboard focus and assistive technology should be manually verified in the hosted pilot.
