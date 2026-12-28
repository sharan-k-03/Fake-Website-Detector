# 05: Page signal vertical slice

**What to build:** A tester can submit a controlled page with impersonation text or form-like elements and receive explainable `Suspicious` or `High risk` evidence in the existing result view.

**Blocked by:** 04: Threat feed vertical slice

**Status:** completed

- [x] The submitted page is retrieved by the worker and analyzed for text, form, and redirect signals.
- [x] Contributing indicators are retained and rendered as evidence in the web app.
- [x] No page scripts or forms execute and no follow-on links are submitted or queried.
- [x] Weak evidence returns `Unknown`.
- [x] End-to-end fixtures cover impersonation, while existing benign and insufficient retrieval fixtures remain covered.
