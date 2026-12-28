import type { RiskCategory } from "./result-selection.ts";

export type EvaluationCase = {
  id: string;
  category: RiskCategory;
};

export type EvaluationSummary = {
  benignCount: number;
  falsePositiveCount: number;
  falsePositiveRate: number;
  maliciousCount: number;
  falseNegativeCount: number;
  falseNegativeRate: number;
};

function rate(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

export function evaluateScanFixtures(
  benignCases: EvaluationCase[],
  maliciousCases: EvaluationCase[],
): EvaluationSummary {
  const falsePositiveCount = benignCases.filter(
    (item) => item.category === "High risk" || item.category === "Suspicious",
  ).length;
  const falseNegativeCount = maliciousCases.filter(
    (item) =>
      item.category !== "High risk" &&
      item.category !== "Suspicious",
  ).length;

  return {
    benignCount: benignCases.length,
    falsePositiveCount,
    falsePositiveRate: rate(falsePositiveCount, benignCases.length),
    maliciousCount: maliciousCases.length,
    falseNegativeCount,
    falseNegativeRate: rate(falseNegativeCount, maliciousCases.length),
  };
}
