export function analyzeUrlSignals(input: string): {
  suspicious: boolean;
  suspiciousCount: number;
  evidence: string[];
} {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return { suspicious: false, suspiciousCount: 0, evidence: [] };
  }

  const evidence: string[] = [];
  if (/login|verify|credential|account/.test(`${url.hostname}${url.pathname}`)) {
    evidence.push("Credential or verification path.");
  }
  if (/@/.test(url.username) || /\d{1,3}(?:\.\d{1,3}){3}/.test(url.hostname)) {
    evidence.push("Unusual address structure.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    evidence.push("Unsupported URL scheme.");
  }

  return {
    suspicious: evidence.length > 0,
    suspiciousCount: evidence.length,
    evidence,
  };
}
