# 03: URL risk vertical slice

**What to build:** A tester can submit a suspicious fixture URL and receive a reasoned `Suspicious` or `High risk` verdict with domain/URL evidence, while benign fixtures receive `No strong indicators found`.

**Blocked by:** 02: Safe retrieval vertical slice

**Status:** completed

- [x] The submitted URL flows through the web app, worker, URL signal analysis, aggregation, and result view.
- [x] Explainable domain and redirect indicators contribute to the returned category.
- [x] A benign fixture returns `No strong indicators found` and never uses “safe.”
- [x] Weak or conflicting evidence returns `Unknown`.
- [x] End-to-end fixtures verify URL evidence, label selection, and displayed next steps.
