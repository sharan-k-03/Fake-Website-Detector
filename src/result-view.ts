import type { RiskCategory } from "./result-selection.ts";

export type ScanOutcome = {
  category: RiskCategory;
  message: string;
  evidence: string[];
  nextSteps: string[];
};

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getCategoryStyle(category: RiskCategory): {
  className: string;
  label: string;
} {
  switch (category) {
    case "High risk":
      return { className: "result-high-risk", label: "Scan outcome · Action advised" };
    case "Suspicious":
      return { className: "result-suspicious", label: "Scan outcome · Caution advised" };
    case "No strong indicators found":
      return {
        className: "result-no-strong-indicators",
        label: "Scan outcome · Not a safety guarantee",
      };
    case "Unknown":
      return { className: "result-unknown", label: "Scan outcome · Incomplete evidence" };
    default: {
      const exhaustive: never = category;
      return exhaustive;
    }
  }
}

export function renderUnknownResult(message: string): string {
  return [
    '<section class="result-card result-unknown" aria-live="polite">',
    '<span class="result-badge">Scan outcome · Incomplete evidence</span>',
    "<h1>Unknown</h1>",
    `<p>${escapeHtml(message)}</p>`,
    '<p class="result-disclaimer">Do not enter credentials. Review the link again later.</p>',
    "</section>",
  ].join("\n");
}

export function renderScanOutcome(outcome: ScanOutcome): string {
  const style = getCategoryStyle(outcome.category);
  const evidenceItems =
    outcome.evidence.length > 0
      ? [
          "<h2>Evidence</h2>",
          "<ul>",
          ...outcome.evidence.map((item) => `<li>${escapeHtml(item)}</li>`),
          "</ul>",
        ]
      : ["<h2>Evidence</h2>", "<p>No strong indicators were recorded during this scan.</p>"];

  const nextStepItems =
    outcome.nextSteps.length > 0
      ? [
          "<h2>Safe next steps</h2>",
          "<ul>",
          ...outcome.nextSteps.map((step) => `<li>${escapeHtml(step)}</li>`),
          "</ul>",
        ]
      : [];

  return [
    `<section class="result-card ${style.className}" aria-live="polite">`,
    `<span class="result-badge">${escapeHtml(style.label)}</span>`,
    `<h1>${escapeHtml(outcome.category)}</h1>`,
    `<p>${escapeHtml(outcome.message)}</p>`,
    ...evidenceItems,
    ...nextStepItems,
    '<p class="result-disclaimer">This tool never certifies a website as safe. Do not enter passwords or payment details if anything feels suspicious.</p>',
    "</section>",
  ].join("\n");
}
