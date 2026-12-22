# 06: Screenshot vertical slice

**What to build:** A tester can submit a valid URL plus a PNG, JPEG, or WebP screenshot and receive a result influenced by bounded OCR or screenshot signals, with invalid uploads handled consistently.

**Blocked by:** 05: Page signal vertical slice

**Status:** ready-for-agent

- [ ] The form validates file type and size before the request reaches the worker.
- [ ] The worker validates file contents and runs bounded OCR or supported screenshot signals.
- [ ] Screenshot evidence, or an OCR-failure `Unknown` explanation, appears in the result view.
- [ ] Oversized, malformed, or unsupported files are rejected by the complete submission flow.
- [ ] End-to-end tests cover valid, invalid, and OCR-failure scans.
