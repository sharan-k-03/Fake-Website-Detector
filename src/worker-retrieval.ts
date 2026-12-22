type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export type RetrievalResult =
  | { status: "Fetched"; body: string }
  | { status: "Unknown"; message: string };

function isPrivateHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host === "::1" ||
    host.startsWith("127.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.startsWith("fc") ||
    host.startsWith("fd")
  );
}

export async function retrievePage(
  input: string,
  options: { fetcher?: Fetcher; maxBytes?: number } = {},
): Promise<RetrievalResult> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return { status: "Unknown", message: "Malformed URL." };
  }

  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    isPrivateHostname(url.hostname)
  ) {
    return { status: "Unknown", message: "Private or unsupported destination is blocked." };
  }

  const fetcher = options.fetcher ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);

  try {
    const response = await fetcher(url.toString(), {
      redirect: "manual",
      signal: controller.signal,
    });
    if (response.status >= 300 && response.status < 400) {
      return { status: "Unknown", message: "Redirect responses are not followed." };
    }
    if (!response.ok) {
      return { status: "Unknown", message: `Retrieval failed with HTTP ${response.status}.` };
    }

    const bytes = await response.arrayBuffer();
    const maxBytes = options.maxBytes ?? 1024 * 1024;
    if (bytes.byteLength > maxBytes) {
      return { status: "Unknown", message: "Response exceeded the size limit." };
    }

    return { status: "Fetched", body: new TextDecoder().decode(bytes) };
  } catch {
    return { status: "Unknown", message: "The page could not be retrieved safely." };
  } finally {
    clearTimeout(timeout);
  }
}
