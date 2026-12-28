import { createEphemeralScan } from "./privacy.ts";
import { isRiskCategory } from "./result-selection.ts";
import type { ScanOutcome } from "./result-view.ts";
import { validateUrl } from "./validate-url.ts";

export type { ScanOutcome } from "./result-view.ts";

export type ScreenshotPayload = {
  mimeType: string;
  byteLength: number;
  dataBase64: string;
};

export type WorkerClient = (
  url: string,
  screenshot?: ScreenshotPayload,
) => Promise<ScanOutcome>;

export type EphemeralScanStore = ReturnType<typeof createEphemeralScan>;

export type ScanOrchestratorOptions = {
  workerClient?: WorkerClient;
  createStore?: () => EphemeralScanStore;
};

export type OrchestratedScanResult = {
  status: number;
  outcome: ScanOutcome;
};

const DEFAULT_NEXT_STEPS = [
  "Do not enter credentials. Review the link again later.",
];

const INVALID_URL_NEXT_STEPS = [
  "Check the address and submit it again.",
];

function unknownOutcome(
  message: string,
  options: { evidence?: string[]; nextSteps?: string[] } = {},
): ScanOutcome {
  return {
    category: "Unknown",
    message,
    evidence: options.evidence ?? [],
    nextSteps: options.nextSteps ?? [...DEFAULT_NEXT_STEPS],
  };
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isScreenshotPayload(value: unknown): value is ScreenshotPayload {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.mimeType === "string" &&
    typeof candidate.byteLength === "number" &&
    typeof candidate.dataBase64 === "string"
  );
}

export function parseScanOutcome(raw: unknown): ScanOutcome | null {
  if (typeof raw !== "object" || raw === null) return null;

  const candidate = raw as Record<string, unknown>;
  if (
    !isRiskCategory(candidate.category) ||
    typeof candidate.message !== "string" ||
    !isStringArray(candidate.evidence) ||
    !isStringArray(candidate.nextSteps)
  ) {
    return null;
  }

  return {
    category: candidate.category,
    message: candidate.message,
    evidence: candidate.evidence,
    nextSteps: candidate.nextSteps,
  };
}

export function createHttpWorkerClient(options: {
  endpoint: string;
  timeoutMs?: number;
  fetcher?: typeof fetch;
  authToken?: string;
}): WorkerClient {
  const fetcher = options.fetcher ?? fetch;
  const timeoutMs = options.timeoutMs ?? 8_000;

  return async (url: string, screenshot?: ScreenshotPayload): Promise<ScanOutcome> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetcher(options.endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(options.authToken ? { authorization: `Bearer ${options.authToken}` } : {}),
        },
        body: JSON.stringify({ url, ...(screenshot ? { screenshot } : {}) }),
        signal: controller.signal,
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        return unknownOutcome("The analysis worker returned an unreadable result.");
      }

      const parsed = parseScanOutcome(payload);
      if (!parsed) {
        return unknownOutcome("The analysis worker returned an invalid result.");
      }
      return parsed;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return unknownOutcome("The analysis worker timed out before finishing the scan.");
      }
      return unknownOutcome("The analysis worker could not be reached safely.");
    } finally {
      clearTimeout(timeout);
    }
  };
}

export function createScanOrchestrator(options: ScanOrchestratorOptions = {}) {
  const createStore = options.createStore ?? createEphemeralScan;
  const workerClient = options.workerClient;

  return async (
    rawUrl: unknown,
    rawScreenshot?: unknown,
  ): Promise<OrchestratedScanResult> => {
    const store = createStore();

    try {
      if (typeof rawUrl !== "string") {
        return {
          status: 400,
          outcome: unknownOutcome("Enter a complete HTTP or HTTPS URL.", {
            nextSteps: [...INVALID_URL_NEXT_STEPS],
          }),
        };
      }

      const validation = validateUrl(rawUrl);
      if (!validation.valid) {
        return {
          status: 400,
          outcome: unknownOutcome(validation.error, {
            nextSteps: [...INVALID_URL_NEXT_STEPS],
          }),
        };
      }

      const screenshot = isScreenshotPayload(rawScreenshot) ? rawScreenshot : undefined;
      store.setPayload({
        url: validation.url,
        ...(screenshot ? { screenshot: screenshot.dataBase64 } : {}),
      });

      if (!workerClient) {
        return {
          status: 200,
          outcome: unknownOutcome("A safe scan could not be completed."),
        };
      }

      const activePayload = store.readPayload();
      if (!activePayload) {
        return {
          status: 200,
          outcome: unknownOutcome("A safe scan could not be completed."),
        };
      }

      const outcome = await workerClient(
        activePayload.url,
        screenshot,
      );
      return {
        status: 200,
        outcome,
      };
    } catch {
      return {
        status: 200,
        outcome: unknownOutcome("A safe scan could not be completed."),
      };
    } finally {
      await store.cleanup();
    }
  };
}
