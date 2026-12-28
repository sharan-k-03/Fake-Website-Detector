# 04: Threat feed vertical slice

**What to build:** A tester can submit a URL listed in a controlled public-feed fixture and receive source-attributed risk evidence in the normal web result view.

**Blocked by:** 03: URL risk vertical slice

**Status:** completed

- [x] A documented replaceable feed adapter loads a controlled feed fixture and returns source evidence.
- [x] Feed match evidence travels through aggregation into the submitted result.
- [x] Missing, stale, or failed feed coverage falls back conservatively.
- [x] Candidate feed terms, freshness, attribution, and coverage are documented.
- [x] End-to-end tests cover a feed match and unit feed failure or no-match coverage is retained.
