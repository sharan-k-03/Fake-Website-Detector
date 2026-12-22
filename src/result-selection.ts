export type RiskCategory =
  | "High risk"
  | "Suspicious"
  | "No strong indicators found"
  | "Unknown";

export function selectRiskCategory(signals: {
  threatFeedMatch: boolean;
  suspiciousSignals: number;
}): RiskCategory {
  if (signals.threatFeedMatch) return "High risk";
  if (signals.suspiciousSignals > 0) return "Suspicious";
  return "Unknown";
}
