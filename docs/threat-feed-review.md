# Public threat feed review

**Reviewed:** 2026-12-22  
**Source:** `plan.md`, Milestone 1: Foundation and source review

## Recommendation

Use PhishTank's downloadable online-valid feed as the leading candidate for the MVP phishing signal. It is phishing-specific, contains community-verified online reports, includes a target brand when known, and is refreshed hourly. Downloading the feed for local matching is preferable to sending each submitted URL to a third-party lookup API.

Before integrating it into the hosted pilot, confirm that the current Cisco terms permit this service's feed download, local use, and presentation of source evidence. PhishTank's FAQ says API use is free and allowed for commercial and non-commercial use, but its terms page directs users to Cisco's current End User License Agreement and labels the older terms as archived. The current agreement and any attribution requirements therefore need to be checked before release. If those terms do not permit the intended use, do not integrate the feed; return `Unknown` when there is insufficient evidence.

None of the reviewed sources documents comprehensive English-language or geographic coverage. Feed matches must not be presented as complete coverage, and feed absence must not be treated as evidence that a site is safe.

## Candidate comparison

| Candidate | Freshness and fit | Access and use | Coverage and attribution |
| --- | --- | --- | --- |
| **PhishTank** | The downloadable `online-valid` database contains verified, online phishing URLs and is updated hourly. Its records include the target brand when known and a detail-page URL. This is the closest match to the MVP's phishing and brand-impersonation scope. | The developer page says automated downloads require a free application key; without one, downloads are limited to a few per day. The FAQ says API data is free and commercial and non-commercial API use is OK. However, the current terms page points to Cisco's EULA; confirm that agreement covers the planned pilot and feed use before integration. | The developer schema provides a brand target only when known; the reviewed docs do not state geographic or language coverage. No explicit feed attribution rule was found in the developer docs. Preserve the source/detail URL in evidence and verify any current EULA requirements. |
| **OpenPhish Community Feed** | Free text feed, updated every 12 hours; the provider describes the community feed's phishing URL coverage as limited. | The terms restrict use to personal, academic, independent, or personal research that does not support an organization's business operations. They expressly disallow security operations, detection, product development, and automation for an organization without prior written consent. That makes it unsuitable for this detector without written permission. | The feed comparison does not enumerate Community-feed metadata beyond limited phishing URL coverage and does not state comprehensive geographic or language coverage. No community-feed attribution requirement is stated in the reviewed pages. |
| **URLhaus** | Provides malware-distribution URLs, with database exports generated every five minutes. Its policy is to collect URLs directly distributing malware, so it is supplementary malware intelligence, not a phishing/brand-impersonation feed. | Requires an abuse.ch authentication key. Free access is subject to fair-use principles for not-for-profit use; commercial or for-profit use may require a paid subscription. | The reviewed docs focus on malware-distribution URLs and do not establish English-language or geographic coverage. No specific attribution requirement for this integration was established from the reviewed API and terms pages. |
| **Google Safe Browsing API v4** | Covers social-engineering/phishing and malware URLs, but Google marks v4 deprecated. It is not a sound new MVP dependency. | The API is for non-commercial use; Google directs commercial use to Web Risk. The Lookup API sends the submitted URL unhashed to Google, which adds another recipient for scan data. | The overview does not establish language or geographic coverage. It was not selected due to deprecation and the non-commercial restriction. |

## Decision and implementation boundary

- Keep the feed integration replaceable, as required by the architecture plan.
- Treat PhishTank as a conditional candidate, not an unconditional license clearance. Confirm current Cisco terms and source-credit requirements before deploying it.
- Do not use the OpenPhish Community Feed for this detector without prior written permission.
- Do not use URLhaus as the MVP's phishing verdict source. Reconsider it only if malware-download detection is added to scope and the applicable use terms are confirmed.
- Do not start a new integration against Safe Browsing API v4.
- Do not infer safety, language coverage, or geographic completeness from the absence of a feed match.

## Primary sources

- PhishTank [Developer Information](https://www.phishtank.com/developer_info.php) - hourly database refresh, application keys, data fields, and update checks.
- PhishTank [FAQ](https://www.phishtank.com/faq.php) - free API data and stated commercial/non-commercial API use.
- PhishTank [API Information](https://www.phishtank.com/api_info.php) - request format and rate limits.
- PhishTank [Terms](https://www.phishtank.com/terms.php) - points to the current [Cisco End User License Agreement](https://www.cisco.com/c/en/us/about/legal/cloud-and-software/end_user_license_agreement.html); older terms are marked archived.
- OpenPhish [Phishing Feeds](https://www.openphish.com/phishing_feeds.html) and [Terms of Use](https://www.openphish.com/terms.html).
- abuse.ch [URLhaus API](https://urlhaus.abuse.ch/api/) and [Terms of Use](https://abuse.ch/terms-of-use/).
- Google [Safe Browsing API overview](https://developers.google.com/safe-browsing/v4).
