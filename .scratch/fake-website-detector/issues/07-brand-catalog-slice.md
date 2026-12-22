# 07: Brand catalog vertical slice

**What to build:** A tester submitting a supported-brand impersonation fixture receives catalog-backed evidence, while unsupported or insufficient evidence produces visible `Unknown`.

**Blocked by:** 06: Screenshot vertical slice

**Status:** ready-for-agent

- [ ] The worker compares URL, page, and screenshot evidence against the starter brand catalog.
- [ ] Supported and unsupported brand coverage is visible in the web result.
- [ ] Unsupported brands and insufficient evidence return `Unknown` with a clear explanation.
- [ ] Catalog updates follow a documented curation process.
- [ ] End-to-end tests cover supported-brand matching and unsupported-brand fallback.
