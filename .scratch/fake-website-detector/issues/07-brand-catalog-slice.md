# 07: Brand catalog vertical slice

**What to build:** A tester submitting a supported-brand impersonation fixture receives catalog-backed evidence, while unsupported or insufficient evidence produces visible `Unknown`.

**Blocked by:** 06: Screenshot vertical slice

**Status:** completed

- [x] The worker compares URL, page, and screenshot evidence against the starter brand catalog.
- [x] Supported and unsupported brand coverage is visible in the web result.
- [x] Unsupported brands and insufficient evidence return `Unknown` with a clear explanation.
- [x] Catalog updates follow a documented curation process.
- [x] End-to-end tests cover supported-brand matching and unsupported-brand fallback.
