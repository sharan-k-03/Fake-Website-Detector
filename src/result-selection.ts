export const RISK_CATEGORIES = [
  "High risk",
  "Suspicious",
  "No strong indicators found",
  "Unknown",
] as const;

export type RiskCategory = (typeof RISK_CATEGORIES)[number];

export function isRiskCategory(value: unknown): value is RiskCategory {
  return (
    typeof value === "string" &&
    (RISK_CATEGORIES as readonly string[]).includes(value)
  );
}
