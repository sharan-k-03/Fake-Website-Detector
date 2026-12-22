# 08: Privacy and invite-gated deployment slice

**What to build:** An invited tester can complete a scan in the deployed private pilot while the web and worker reject unauthorized access and preserve no submitted URL, screenshot, or per-scan result.

**Blocked by:** 07: Brand catalog vertical slice

**Status:** ready-for-agent

- [ ] The invite gate protects the web interface and every scan endpoint.
- [ ] The web and isolated worker are deployed separately with restricted worker egress.
- [ ] URL paths and query strings are redacted from application, proxy, and error logs.
- [ ] Submitted URLs, screenshots, response bodies, and per-scan results are discarded after use.
- [ ] Deployed end-to-end tests verify unauthorized access, privacy cleanup, and a successful gated scan.
