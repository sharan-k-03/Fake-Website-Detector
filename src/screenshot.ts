const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;

export function validateScreenshot(mimeType: string, byteLength: number): boolean {
  return (
    ["image/png", "image/jpeg", "image/webp"].includes(mimeType) &&
    byteLength > 0 &&
    byteLength <= MAX_SCREENSHOT_BYTES
  );
}
