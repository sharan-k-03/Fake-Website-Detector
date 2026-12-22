# 01: Submission walking skeleton

**What to build:** A tester can submit a valid URL, the system performs a bounded local scan, and the result screen shows `Unknown` with a fetch-failure or insufficient-evidence explanation. This proves the complete web-to-worker path exists.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The web form accepts one HTTP or HTTPS URL and validates it before submission.
- [ ] The submission reaches a separately running worker through a documented request/response contract.
- [ ] The worker retrieves a controlled fixture URL with strict timeout and response-size limits.
- [ ] The web result view renders `Unknown` with evidence and next steps.
- [ ] Malformed URLs are rejected at the form boundary and covered by an end-to-end test.
- [ ] Temporary scan data is removed after success and failure.
