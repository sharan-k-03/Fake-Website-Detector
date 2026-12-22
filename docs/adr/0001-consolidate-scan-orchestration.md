# Consolidate Scan orchestration

The MVP should use one orchestration module for each **Scan**, so validation, controlled retrieval, threat-feed and signal analysis, result selection, screenshot rejection, and payload cleanup occur in one place and are guaranteed to complete before a **Scan Outcome** is returned.

Network retrieval and threat-feed sources are the replaceable implementations behind the orchestration module. This concentrates network-safety and feed-freshness concerns without making screenshot OCR or temporary payload storage public seams before they have proven variation.
