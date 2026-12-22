import { validateUrl } from "./validate-url.ts";

export type ScanResponse = {
  category: "High risk" | "Suspicious" | "No strong indicators found" | "Unknown";
  message: string;
  evidence: string[];
  nextSteps: string[];
};

export type ScanApiResponse = {
  status: number;
  body: ScanResponse;
};

export function createScanHandler() {
  return async (request: { url: unknown }): Promise<ScanApiResponse> => {
    if (typeof request.url !== "string") {
      return {
        status: 400,
        body: {
          category: "Unknown",
          message: "Enter a complete HTTP or HTTPS URL.",
          evidence: [],
          nextSteps: ["Check the address and submit it again."],
        },
      };
    }

    const validation = validateUrl(request.url);
    if (!validation.valid) {
      return {
        status: 400,
        body: {
          category: "Unknown",
          message: validation.error,
          evidence: [],
          nextSteps: ["Check the address and submit it again."],
        },
      };
    }

    return {
      status: 200,
      body: {
        category: "Unknown",
        message: "A safe scan could not be completed.",
        evidence: [],
        nextSteps: ["Do not enter credentials. Review the link again later."],
      },
    };
  };
}
