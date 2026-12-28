# 02: Safe retrieval vertical slice

**What to build:** A tester can submit a fixture URL and receive a verifiable no-strong-indicator or unknown result while private-network destinations, redirects, oversize responses, and network failures are blocked end to end.

**Blocked by:** 01: Submission walking skeleton

**Status:** completed

- [x] The form, worker contract, and result view all handle a completed, failed, and blocked retrieval consistently.
- [x] Private, loopback, link-local, and cloud-metadata targets are rejected before retrieval.
- [x] Redirect targets are re-validated and returned as evidence or `Unknown`.
- [x] Time, redirect, response-size, concurrency, and cleanup limits are enforced through integration tests.
- [x] Fetch failures display `Unknown` with practical next steps rather than an error stack or safety claim.
