import {
  createScanOrchestrator,
  type ScanOrchestratorOptions,
  type ScanOutcome,
} from "./scan-orchestrator.ts";

export type ScanResponse = ScanOutcome;

export type ScanApiResponse = {
  status: number;
  body: ScanResponse;
};

export function createScanHandler(options: ScanOrchestratorOptions = {}) {
  const runScan = createScanOrchestrator(options);

  return async (request: unknown): Promise<ScanApiResponse> => {
    const rawUrl =
      typeof request === "object" && request !== null && "url" in request
        ? (request as { url: unknown }).url
        : undefined;
    const screenshot =
      typeof request === "object" && request !== null && "screenshot" in request
        ? (request as { screenshot: unknown }).screenshot
        : undefined;

    const result = await runScan(rawUrl, screenshot);
    return {
      status: result.status,
      body: result.outcome,
    };
  };
}
