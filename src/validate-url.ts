export type UrlValidationResult =
  | { valid: true; url: string }
  | { valid: false; error: string };

export function validateUrl(input: string): UrlValidationResult {
  const url = input.trim();

  try {
    const parsed = new URL(url);

    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      !parsed.hostname
    ) {
      throw new Error("Unsupported URL");
    }

    return { valid: true, url };
  } catch {
    return {
      valid: false,
      error: "Enter a complete HTTP or HTTPS URL.",
    };
  }
}
