# 01: Submission walking skeleton

**What to build:** A tester can submit a valid URL, the system performs a bounded local scan, and the result screen shows `Unknown` with a fetch-failure or insufficient-evidence explanation. This proves the complete web-to-worker path exists.

**Blocked by:** None (can start immediately)

**Status:** completed

- [x] The web form accepts one HTTP or HTTPS URL and validates it before submission.
- [x] The submission reaches a separately running worker through a documented request/response contract.
- [x] The worker retrieves a controlled fixture URL with strict timeout and response-size limits.
- [x] The web result view renders `Unknown` with evidence and next steps.
- [x] Malformed URLs are rejected at the form boundary and covered by an end-to-end test.
- [x] Temporary scan data is removed after success and failure.
