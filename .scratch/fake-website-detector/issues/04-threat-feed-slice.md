# 04: Threat feed vertical slice

**What to build:** A tester can submit a URL listed in a controlled public-feed fixture and receive source-attributed risk evidence in the normal web result view.

**Blocked by:** 03: URL risk vertical slice

**Status:** ready-for-agent

- [ ] A documented replaceable feed adapter loads a controlled feed fixture and returns source evidence.
- [ ] Feed match evidence travels through aggregation into the submitted result.
- [ ] Missing, stale, or failed feed coverage falls back conservatively.
- [ ] Candidate feed terms, freshness, attribution, and coverage are documented.
- [ ] End-to-end tests cover a feed match and feed failure or no-match result.
