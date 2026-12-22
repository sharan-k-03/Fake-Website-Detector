# Starter brand catalog

**Status:** Initial seed; intentionally incomplete  
**Scope:** English-language MVP; not a claim of global brand or domain coverage

This catalog supplies a small, explainable set of brand references for phishing and impersonation signals. A catalog match is evidence, not a verdict that a site is safe or malicious. If the claimed brand is not listed, or evidence is insufficient, report `Unknown` rather than treating the brand as supported.

## Initial entries

Only the primary registrable domain is seeded for each brand. Subdomains may match only when the hostname is the domain itself or ends with the domain at a DNS label boundary. Similar-looking strings and unrelated domains are not aliases.

| Brand | Seed domain | First-party reference |
| --- | --- | --- |
| Google | `google.com` | [Google: Avoid and report phishing emails](https://support.google.com/mail/answer/8253?hl=en) |
| Microsoft | `microsoft.com` | [Microsoft: How to protect against phishing attacks](https://learn.microsoft.com/en-us/defender-endpoint/malware/phishing) |
| Apple | `apple.com` | [Apple: Recognize and avoid social engineering schemes](https://support.apple.com/en-us/102568) |

These are a deliberately small first pass. The cited pages provide first-party phishing and account-safety guidance; they do not establish that these domains are the brands' complete set of official properties. Do not add related or country-specific domains without separate first-party verification. The current seed therefore provides no guarantee of geographic coverage.

## Entry requirements

Each proposed entry must include:

- A stable internal brand identifier and display name.
- One or more verified official domains, represented as normalized hostnames.
- A first-party source for each domain association and the date it was checked.
- A short note describing coverage limitations or unsupported related domains.

Do not add an entry based only on a user-submitted scan, a third-party directory, a visual logo match, or a threat-feed target label. Do not infer a domain association from a brand name appearing inside a hostname.

## Curation and updates

1. Propose additions or changes with a first-party source that directly supports the brand/domain association.
2. Verify each hostname and record its source and review date. Keep the approved-domain list narrow; add aliases only when independently verified.
3. Review catalog changes with the associated code or documentation change. Add or update tests for domain-boundary matching and unsupported brands.
4. Re-check an entry when its source or official domain changes, or when a concrete report calls its association into question. If verification fails, remove or disable that domain rather than silently retaining it.
5. Keep the supported-brand list visible in the product and state that it is incomplete. Do not add a periodic review interval until the pilot sets an owner and cadence.

## Result behavior

- A brand/domain association may contribute to explainable evidence, but must not independently determine a risk category.
- A claimed brand outside this catalog, or a brand claim without sufficient supporting evidence, remains `Unknown`.
- An absent catalog match is not evidence that a site is safe.
- Do not retain scan URLs or screenshots as catalog submissions; catalog maintenance must use independently verifiable sources.
