export type ThreatFeedResult =
  | { matched: true; evidence: string }
  | { matched: false };

export function checkThreatFeed(hostname: string, reportedHostnames: string[]): ThreatFeedResult {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  const matched = reportedHostnames.some(
    (reported) => reported.toLowerCase().replace(/\.$/, "") === normalized,
  );

  return matched
    ? { matched: true, evidence: "Hostname appears in the threat feed." }
    : { matched: false };
}
