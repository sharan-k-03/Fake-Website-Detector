"""Isolated, bounded Python analysis worker for Fake Website Detector (Ticket 01).

Implements the HTTP contract documented in docs/scan-contract.md using only the
Python standard library.
"""

from __future__ import annotations

import argparse
import base64
import binascii
import hmac
from dataclasses import dataclass
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import ipaddress
import json
import os
import socket
import ssl
import threading
import time
import re
from datetime import datetime, timezone
from typing import Iterable
from urllib.parse import urljoin, urlsplit

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8001
DEFAULT_TIMEOUT_SECONDS = 5.0
DEFAULT_MAX_RESPONSE_BYTES = 1024 * 1024  # 1 MiB
MAX_REQUEST_BYTES = 7 * 1024 * 1024  # Fits the base64 encoding of a 5 MiB screenshot.
READ_CHUNK_BYTES = 8192

BLOCKED_EXACT_HOSTS = frozenset(
    {
        "localhost",
        "metadata.google.internal",
        "metadata.goog",
    }
)

DEFAULT_NEXT_STEPS = [
    "Do not enter credentials or payment details.",
    "Verify the link using an official bookmark or typed address.",
]


@dataclass(frozen=True)
class WorkerConfig:
    timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS
    max_response_bytes: int = DEFAULT_MAX_RESPONSE_BYTES
    max_concurrency: int = 16
    allowed_fixture_origins: frozenset[tuple[str, str, int]] = frozenset()
    threat_feed: dict[str, object] | None = None
    invite_token: str | None = None


def normalize_origin(origin: str) -> tuple[str, str, int]:
    parsed = urlsplit(origin.strip())
    scheme = parsed.scheme.lower()
    if scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError(f"Invalid fixture origin: {origin!r}")
    port = parsed.port if parsed.port is not None else (443 if scheme == "https" else 80)
    return (scheme, parsed.hostname.lower().rstrip("."), port)


def parse_fixture_origins(values: Iterable[str]) -> frozenset[tuple[str, str, int]]:
    origins: set[tuple[str, str, int]] = set()
    for raw in values:
        for item in raw.split(","):
            item = item.strip()
            if item:
                origins.add(normalize_origin(item))
    return frozenset(origins)


def make_outcome(
    category: str,
    message: str,
    evidence: list[str] | None = None,
    next_steps: list[str] | None = None,
) -> dict[str, object]:
    return {
        "category": category,
        "message": message,
        "evidence": evidence if evidence is not None else [],
        "nextSteps": next_steps if next_steps is not None else list(DEFAULT_NEXT_STEPS),
    }


def _analyze_url_signals(raw_url: str, allow_fixture_literal_ip: bool = False) -> list[str]:
    parsed = urlsplit(raw_url)
    evidence: list[str] = []
    hostname = (parsed.hostname or "").lower().rstrip(".")
    path = (parsed.path or "").lower()
    combined = f"{hostname}{path}"

    if any(term in combined for term in ("login", "verify", "credential", "account")):
        evidence.append("Credential or verification terms appear in the URL.")

    if parsed.username:
        evidence.append("The URL contains an embedded username.")

    if not allow_fixture_literal_ip:
        try:
            ipaddress.ip_address(hostname)
            evidence.append("The URL uses a literal IP address instead of a domain name.")
        except ValueError:
            pass

    return evidence


def load_threat_feed(path: str | None) -> dict[str, object] | None:
    if not path:
        return None
    try:
        with open(path, "r", encoding="utf-8") as fixture:
            parsed = json.load(fixture)
        if not isinstance(parsed, dict):
            return None
        hostnames = parsed.get("hostnames")
        if not isinstance(hostnames, list) or not all(isinstance(item, str) for item in hostnames):
            return None
        source = parsed.get("source")
        if not isinstance(source, str) or not source.strip():
            return None
        return parsed
    except (OSError, json.JSONDecodeError):
        return None


def check_threat_feed(raw_url: str, feed: dict[str, object] | None) -> str | None:
    if feed is None:
        return None

    fresh_until = feed.get("freshUntil")
    if isinstance(fresh_until, str):
        try:
            expiry = datetime.fromisoformat(fresh_until.replace("Z", "+00:00"))
        except ValueError:
            return None
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) >= expiry:
            return None

    parsed = urlsplit(raw_url)
    hostname = (parsed.hostname or "").lower().rstrip(".")
    hostnames = feed.get("hostnames")
    if not isinstance(hostnames, list):
        return None
    reported = {
        str(item).lower().rstrip(".")
        for item in hostnames
        if isinstance(item, str)
    }
    if hostname not in reported:
        return None

    source = str(feed["source"])
    detail_url = feed.get("detailUrl")
    evidence = f"{source} reports {hostname}."
    if isinstance(detail_url, str) and detail_url:
        evidence += f" Detail: {detail_url}"
    return evidence


def analyze_page_signals(body: str) -> tuple[list[str], str]:
    cleaned = re.sub(r"<\s*(script|style)[^>]*>.*?<\s*/\s*\1\s*>", " ", body, flags=re.I | re.S)
    lower = cleaned.lower()

    evidence: list[str] = []
    password_form = bool(re.search(r"<input[^>]+type\s*=\s*[\"']?password", cleaned, flags=re.I))
    credential_form = bool(re.search(r"<(?:input|form)[^>]+(?:password|credential|login|sign.?in)", cleaned, flags=re.I))

    if password_form:
        evidence.append("Password form field detected.")
    elif credential_form:
        evidence.append("Credential-related form elements detected.")

    brands = ("microsoft", "google", "apple", "amazon", "paypal", "bank")
    matched_brands = [brand.capitalize() for brand in brands if re.search(rf"\b{brand}\b", lower)]
    if matched_brands:
        evidence.append(f"Brand-like sign-in text detected: {', '.join(matched_brands)}.")

    sign_in = bool(re.search(r"\b(sign.?in|log.?in|verify account|account access)\b", lower))
    if sign_in:
        evidence.append("Page text contains credential or account-access language.")

    if password_form and (matched_brands or sign_in):
        return evidence, "High risk"
    if credential_form and (matched_brands or sign_in):
        return evidence, "Suspicious"
    if matched_brands and sign_in:
        return evidence, "Suspicious"
    if evidence:
        return evidence, "Unknown"
    return [], "No strong indicators found"


BRAND_CATALOG: dict[str, tuple[str, ...]] = {
    "Google": ("google.com",),
    "Microsoft": ("microsoft.com",),
    "Apple": ("apple.com",),
}


def analyze_brand_catalog(
    raw_url: str,
    page_body: str,
    screenshot_evidence: list[str],
) -> tuple[list[str], str | None]:
    del screenshot_evidence
    parsed = urlsplit(raw_url)
    hostname = (parsed.hostname or "").lower().rstrip(".")
    cleaned = re.sub(r"<\s*(script|style)[^>]*>.*?<\s*/\s*\1\s*>", " ", page_body, flags=re.I | re.S)
    lower = cleaned.lower()

    supported: list[str] = []
    for brand, domains in BRAND_CATALOG.items():
        title_or_body_match = re.search(rf"\b{re.escape(brand.lower())}\b", lower)
        domain_match = any(
            hostname == domain or hostname.endswith(f".{domain}")
            for domain in domains
        )
        if title_or_body_match or domain_match:
            supported.append(brand)

    evidence: list[str] = []
    if supported:
        for brand in supported:
            domains = ", ".join(BRAND_CATALOG[brand])
            evidence.append(
                f"Starter catalog match: {brand} is supported (official seeded domain: {domains})."
            )
        return evidence, None

    title_match = re.search(r"<title[^>]*>(.*?)</title>", cleaned, flags=re.I | re.S)
    if title_match:
        title = re.sub(r"<[^>]+>", " ", title_match.group(1))
        claim_match = re.match(
            r"\s*([A-Za-z][A-Za-z0-9 &.-]*?)\s+(?:account|sign.?in|log.?in)\b",
            title,
            flags=re.I,
        )
        if claim_match:
            claim = re.sub(r"\s+", " ", claim_match.group(1)).strip(" &.-")
            generic_claims = {
                "verify",
                "account",
                "secure",
                "customer",
                "official",
                "online",
                "user",
            }
            if claim.lower() not in generic_claims:
                evidence.append(
                    f"Starter catalog: {claim} is not listed as supported brand coverage."
                )
                return evidence, "Unsupported"

    return evidence, None


def analyze_screenshot(payload: object) -> tuple[list[str], str | None]:
    if payload is None:
        return [], None
    if not isinstance(payload, dict):
        return [], "Screenshot metadata was malformed."

    mime_type = payload.get("mimeType")
    byte_length = payload.get("byteLength")
    data_base64 = payload.get("dataBase64")
    if (
        not isinstance(mime_type, str)
        or mime_type not in {"image/png", "image/jpeg", "image/webp"}
        or not isinstance(byte_length, int)
        or not isinstance(data_base64, str)
    ):
        return [], "Unsupported screenshot type or malformed screenshot metadata."
    if byte_length <= 0 or byte_length > 5 * 1024 * 1024:
        return [], "Screenshot exceeded the 5 MiB size limit."

    try:
        data = base64.b64decode(data_base64, validate=True)
    except (binascii.Error, ValueError):
        return [], "Screenshot data could not be decoded."

    if len(data) != byte_length:
        return [], "Screenshot size did not match the submitted metadata."

    signature_valid = (
        mime_type == "image/png"
        and data.startswith(b"\x89PNG\r\n\x1a\n")
    ) or (
        mime_type == "image/jpeg"
        and data.startswith(b"\xff\xd8\xff")
    ) or (
        mime_type == "image/webp"
        and len(data) >= 12
        and data.startswith(b"RIFF")
        and data[8:12] == b"WEBP"
    )
    if not signature_valid:
        return [], "Screenshot contents did not match the declared image type."

    format_name = {
        "image/png": "PNG",
        "image/jpeg": "JPEG",
        "image/webp": "WebP",
    }[mime_type]
    data = b""
    return (
        [f"Screenshot ({format_name}) passed bounded format and size validation."],
        None,
    )


def _is_blocked_ip(raw_ip: str) -> bool:
    cleaned = raw_ip.split("%", 1)[0]
    try:
        addr = ipaddress.ip_address(cleaned)
    except ValueError:
        return True

    if isinstance(addr, ipaddress.IPv6Address) and addr.ipv4_mapped is not None:
        return _is_blocked_ip(str(addr.ipv4_mapped))

    return not addr.is_global


def _is_blocked_hostname(hostname: str) -> bool:
    bare = hostname.lower().rstrip(".")
    if bare in BLOCKED_EXACT_HOSTS or bare.endswith(".localhost") or bare.endswith(".local"):
        return True
    try:
        ipaddress.ip_address(bare)
        return _is_blocked_ip(bare)
    except ValueError:
        return False


def _validate_target_url(raw_url: str) -> tuple[str, str, int, str] | None:
    candidate = raw_url.strip()
    if not candidate:
        return None
    parsed = urlsplit(candidate)
    scheme = parsed.scheme.lower()
    if scheme not in {"http", "https"} or not parsed.hostname:
        return None
    try:
        port = parsed.port if parsed.port is not None else (443 if scheme == "https" else 80)
    except ValueError:
        return None
    path = parsed.path or "/"
    if parsed.query:
        path = f"{path}?{parsed.query}"
    return (scheme, parsed.hostname.lower().rstrip("."), port, path)


def _resolve_pinned_ip(
    hostname: str,
    port: int,
    allow_non_global: bool,
) -> str | None:
    try:
        addr_info = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except OSError:
        return None

    if not addr_info:
        return None

    resolved_ips: list[str] = []
    for _, _, _, _, sockaddr in addr_info:
        ip = str(sockaddr[0])
        if not allow_non_global and _is_blocked_ip(ip):
            return None
        resolved_ips.append(ip)

    return resolved_ips[0]


def _host_header(hostname: str, scheme: str, port: int) -> str:
    default_port = 443 if scheme == "https" else 80
    formatted_host = f"[{hostname}]" if ":" in hostname else hostname
    if port == default_port:
        return formatted_host
    return f"{formatted_host}:{port}"


def _create_tls_context() -> ssl.SSLContext:
    # Prefer certifi when installed (fixes missing root CAs on some Windows Python installs)
    # while keeping full certificate and hostname verification enabled.
    try:
        import certifi  # type: ignore[import-not-found]
    except ImportError:
        return ssl.create_default_context()
    return ssl.create_default_context(cafile=certifi.where())


def _open_pinned_connection(
    scheme: str,
    hostname: str,
    resolved_ip: str,
    port: int,
    timeout: float,
) -> http.client.HTTPConnection:
    if scheme == "http":
        return http.client.HTTPConnection(resolved_ip, port, timeout=timeout)

    class _PinnedHTTPSConnection(http.client.HTTPSConnection):
        def connect(self) -> None:
            raw_sock = socket.create_connection((resolved_ip, port), self.timeout)
            context = _create_tls_context()
            self.sock = context.wrap_socket(raw_sock, server_hostname=hostname)

    return _PinnedHTTPSConnection(hostname, port, timeout=timeout)


def _read_bounded_body(
    response: http.client.HTTPResponse,
    max_bytes: int,
    deadline: float,
) -> tuple[str, int, str]:
    """Return (status, byte_count, ephemeral_decoded_body)."""
    declared = response.getheader("Content-Length")
    if declared is not None:
        try:
            if int(declared) > max_bytes:
                return ("oversized", 0, "")
        except ValueError:
            pass

    total = 0
    chunks: list[bytes] = []
    while True:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return ("timeout", total, "")

        sock = getattr(response.fp, "raw", None)
        underlying = getattr(sock, "_sock", None)
        if underlying is not None:
            try:
                underlying.settimeout(remaining)
            except OSError:
                pass

        chunk = response.read(READ_CHUNK_BYTES)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            del chunk
            return ("oversized", total, "")
        chunks.append(chunk)

    body = b"".join(chunks).decode("utf-8", errors="replace")
    chunks.clear()
    return ("ok", total, body)


def perform_bounded_scan(
    raw_url: str,
    config: WorkerConfig,
    screenshot: object = None,
) -> tuple[int, dict[str, object]]:
    ephemeral: dict[str, object] = {"url": raw_url}
    connection: http.client.HTTPConnection | None = None
    try:
        screenshot_evidence, screenshot_error = analyze_screenshot(screenshot)
        if screenshot_error:
            return (
                400,
                make_outcome(
                    "Unknown",
                    screenshot_error,
                    evidence=["Screenshot validation failed; no page data was used."],
                ),
            )

        parsed = _validate_target_url(raw_url)
        if parsed is None:
            return (
                400,
                make_outcome(
                    "Unknown",
                    "Enter a complete HTTP or HTTPS URL.",
                    next_steps=["Check the address and submit it again."],
                ),
            )

        scheme, hostname, port, path = parsed
        is_allowed_fixture = (scheme, hostname, port) in config.allowed_fixture_origins

        if not is_allowed_fixture and _is_blocked_hostname(hostname):
            return (
                200,
                make_outcome(
                    "Unknown",
                    "Private or unsupported destination is blocked.",
                    evidence=["Destination was blocked before connecting."],
                ),
            )

        pinned_ip = _resolve_pinned_ip(hostname, port, allow_non_global=is_allowed_fixture)
        if pinned_ip is None:
            return (
                200,
                make_outcome(
                    "Unknown",
                    "The page could not be retrieved safely.",
                    evidence=["Destination address could not be resolved to an allowed endpoint."],
                ),
            )

        deadline = time.monotonic() + config.timeout_seconds
        connection = _open_pinned_connection(
            scheme=scheme,
            hostname=hostname,
            resolved_ip=pinned_ip,
            port=port,
            timeout=config.timeout_seconds,
        )
        connection.request(
            "GET",
            path,
            headers={
                "Host": _host_header(hostname, scheme, port),
                "User-Agent": "FakeWebsiteDetector-Pilot/0.1",
                "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
                "Connection": "close",
            },
        )
        response = connection.getresponse()

        if 300 <= response.status < 400:
            location = response.getheader("Location")
            if not location:
                return (
                    200,
                    make_outcome(
                        "Unknown",
                        "Redirect target could not be validated.",
                        evidence=[f"Initial response returned HTTP {response.status} without a Location header."],
                    ),
                )

            try:
                redirect_url = urljoin(raw_url, location)
                redirect = _validate_target_url(redirect_url)
            except (TypeError, ValueError):
                redirect = None

            if redirect is None:
                return (
                    200,
                    make_outcome(
                        "Unknown",
                        "Redirect target is malformed or unsupported and was blocked.",
                        evidence=[f"Initial response returned HTTP {response.status}; redirect validation failed."],
                    ),
                )

            redirect_scheme, redirect_host, redirect_port, _ = redirect
            redirect_fixture = (
                redirect_scheme,
                redirect_host,
                redirect_port,
            ) in config.allowed_fixture_origins
            if not redirect_fixture and _is_blocked_hostname(redirect_host):
                return (
                    200,
                    make_outcome(
                        "Unknown",
                        "Redirect target is private or unsupported and was blocked.",
                        evidence=[f"Initial response returned HTTP {response.status}; redirect destination was blocked before connecting."],
                    ),
                )

            redirect_ip = _resolve_pinned_ip(
                redirect_host,
                redirect_port,
                allow_non_global=redirect_fixture,
            )
            if redirect_ip is None:
                return (
                    200,
                    make_outcome(
                        "Unknown",
                        "Redirect target could not be resolved safely.",
                        evidence=[f"Initial response returned HTTP {response.status}; redirect destination was not followed."],
                    ),
                )

            return (
                200,
                make_outcome(
                    "Unknown",
                    "Redirect target was re-validated but redirects are not followed.",
                    evidence=[
                        f"Initial response returned HTTP {response.status}.",
                        "Redirect destination passed safe-target validation; no follow-up connection was made.",
                    ],
                ),
            )

        if response.status < 200 or response.status >= 300:
            return (
                200,
                make_outcome(
                    "Unknown",
                    f"Retrieval failed with HTTP {response.status}.",
                    evidence=[f"Destination returned HTTP {response.status}."],
                ),
            )

        read_status, byte_count, page_body = _read_bounded_body(
            response=response,
            max_bytes=config.max_response_bytes,
            deadline=deadline,
        )

        if read_status == "oversized":
            return (
                200,
                make_outcome(
                    "Unknown",
                    "Response exceeded the size limit and was discarded.",
                    evidence=[f"Stopped reading after exceeding {config.max_response_bytes} bytes."],
                ),
            )

        if read_status == "timeout":
            return (
                200,
                make_outcome(
                    "Unknown",
                    "Retrieval timed out before the page finished loading.",
                    evidence=[f"Exceeded the {config.timeout_seconds:.1f}s timeout limit."],
                ),
            )

        url_evidence = _analyze_url_signals(
            raw_url,
            allow_fixture_literal_ip=is_allowed_fixture,
        )
        page_evidence, page_category = analyze_page_signals(page_body)
        brand_evidence, brand_status = analyze_brand_catalog(
            raw_url,
            page_body,
            screenshot_evidence,
        )
        page_body = ""
        feed_evidence = check_threat_feed(raw_url, config.threat_feed)

        if brand_status == "Unsupported":
            return (
                200,
                make_outcome(
                    "Unknown",
                    "The claimed brand is outside the starter catalog; insufficient supported-brand evidence.",
                    evidence=[
                        *brand_evidence,
                        *page_evidence,
                        f"Bounded retrieval completed (HTTP {response.status}, {byte_count} bytes).",
                        *screenshot_evidence,
                    ],
                ),
            )

        if feed_evidence:
            return (
                200,
                make_outcome(
                    "High risk",
                    "A source-attributed threat report matched the submitted hostname.",
                    evidence=[
                        feed_evidence,
                        f"Bounded retrieval completed (HTTP {response.status}, {byte_count} bytes).",
                        *url_evidence,
                        *page_evidence,
                        *screenshot_evidence,
                        *brand_evidence,
                    ],
                ),
            )

        if page_category in {"High risk", "Suspicious"}:
            return (
                200,
                make_outcome(
                    page_category,
                    "The retrieved page contains impersonation or credential-collection indicators.",
                    evidence=[
                        *page_evidence,
                        *url_evidence,
                        f"Bounded retrieval completed (HTTP {response.status}, {byte_count} bytes).",
                        *screenshot_evidence,
                        *brand_evidence,
                    ],
                ),
            )

        if page_category == "Unknown":
            return (
                200,
                make_outcome(
                    "Unknown",
                    "Page signals were weak or conflicting; insufficient evidence to classify this website.",
                    evidence=[
                        *page_evidence,
                        f"Bounded retrieval completed (HTTP {response.status}, {byte_count} bytes).",
                        *screenshot_evidence,
                        *brand_evidence,
                    ],
                ),
            )

        if url_evidence:
            return (
                200,
                make_outcome(
                    "Suspicious",
                    "URL characteristics may indicate impersonation or credential collection.",
                    evidence=[
                        *url_evidence,
                        f"Bounded retrieval completed (HTTP {response.status}, {byte_count} bytes).",
                        *screenshot_evidence,
                        *brand_evidence,
                    ],
                ),
            )

        return (
            200,
            make_outcome(
                "No strong indicators found",
                "No strong URL risk indicators were found in this bounded scan.",
                evidence=[
                    f"Bounded retrieval completed (HTTP {response.status}, {byte_count} bytes) and temporary data was discarded.",
                    *screenshot_evidence,
                    *brand_evidence,
                ],
            ),
        )
    except (TimeoutError, socket.timeout):
        return (
            200,
            make_outcome(
                "Unknown",
                "Retrieval timed out before the page finished loading.",
                evidence=[f"Exceeded the {config.timeout_seconds:.1f}s timeout limit."],
            ),
        )
    except (OSError, http.client.HTTPException, ssl.SSLError):
        return (
            200,
            make_outcome(
                "Unknown",
                "The page could not be retrieved safely.",
                evidence=["A network or TLS error prevented a bounded fetch."],
            ),
        )
    finally:
        if connection is not None:
            try:
                connection.close()
            except OSError:
                pass
        ephemeral.clear()


def create_worker_server(
    host: str,
    port: int,
    config: WorkerConfig,
) -> ThreadingHTTPServer:
    scan_slots = threading.BoundedSemaphore(max(1, config.max_concurrency))

    class WorkerHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: object) -> None:
            # Privacy safeguard: never log URLs, paths, queries, or payloads.
            return

        def _send_json(self, status: int, body: dict[str, object]) -> None:
            encoded = json.dumps(body).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(encoded)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(encoded)

        def do_GET(self) -> None:
            if self.path == "/health":
                self._send_json(200, {"status": "ok"})
                return
            self._send_json(404, make_outcome("Unknown", "Not found."))

        def do_POST(self) -> None:
            if self.path != "/scan":
                self._send_json(404, make_outcome("Unknown", "Not found."))
                return

            if config.invite_token:
                authorization = self.headers.get("Authorization", "")
                supplied = ""
                if authorization.lower().startswith("bearer "):
                    supplied = authorization[7:].strip()
                if not supplied:
                    supplied = self.headers.get("X-Pilot-Invite", "")
                if not hmac.compare_digest(supplied, config.invite_token):
                    self._send_json(
                        401,
                        make_outcome(
                            "Unknown",
                            "This private pilot requires an invite.",
                            evidence=[],
                            next_steps=["Use an authorized invite to continue."],
                        ),
                    )
                    return

            raw_length = self.headers.get("Content-Length")
            try:
                length = int(raw_length) if raw_length is not None else 0
            except ValueError:
                self._send_json(400, make_outcome("Unknown", "Invalid Content-Length header."))
                return

            if length < 0 or length > MAX_REQUEST_BYTES:
                self._send_json(413, make_outcome("Unknown", "Scan request exceeded the size limit."))
                return

            raw_body = self.rfile.read(length) if length > 0 else b""
            try:
                parsed_body = json.loads(raw_body.decode("utf-8")) if raw_body else None
            except (UnicodeDecodeError, json.JSONDecodeError):
                self._send_json(
                    400,
                    make_outcome(
                        "Unknown",
                        "Malformed scan request.",
                        next_steps=["Check the address and submit it again."],
                    ),
                )
                return
            finally:
                raw_body = b""

            if not isinstance(parsed_body, dict) or not isinstance(parsed_body.get("url"), str):
                self._send_json(
                    400,
                    make_outcome(
                        "Unknown",
                        "Enter a complete HTTP or HTTPS URL.",
                        next_steps=["Check the address and submit it again."],
                    ),
                )
                return

            raw_url = parsed_body["url"]
            screenshot = parsed_body.get("screenshot")
            parsed_body.clear()
            if not scan_slots.acquire(blocking=False):
                raw_url = ""
                self._send_json(
                    429,
                    make_outcome(
                        "Unknown",
                        "Too many scans are in progress. Try again shortly.",
                        evidence=["The worker concurrency limit was reached."],
                    ),
                )
                return

            try:
                status, outcome = perform_bounded_scan(raw_url, config, screenshot)
                self._send_json(status, outcome)
            finally:
                raw_url = ""
                screenshot = None
                scan_slots.release()

    return ThreadingHTTPServer((host, port), WorkerHandler)


def main() -> None:
    parser = argparse.ArgumentParser(description="Fake Website Detector isolated analysis worker")
    parser.add_argument("--host", default=os.environ.get("WORKER_HOST", DEFAULT_HOST))
    parser.add_argument("--port", type=int, default=int(os.environ.get("WORKER_PORT", DEFAULT_PORT)))
    parser.add_argument(
        "--timeout-seconds",
        type=float,
        default=float(os.environ.get("WORKER_TIMEOUT_SECONDS", DEFAULT_TIMEOUT_SECONDS)),
    )
    parser.add_argument(
        "--max-bytes",
        type=int,
        default=int(os.environ.get("WORKER_MAX_BYTES", DEFAULT_MAX_RESPONSE_BYTES)),
    )
    parser.add_argument(
        "--max-concurrency",
        type=int,
        default=int(os.environ.get("WORKER_MAX_CONCURRENT_SCANS", "16")),
    )
    parser.add_argument(
        "--allow-fixture-origin",
        action="append",
        default=[],
        help="Explicitly allow a controlled local fixture origin (scheme://host:port) for testing.",
    )
    parser.add_argument(
        "--threat-feed-fixture",
        default=os.environ.get("THREAT_FEED_FIXTURE"),
        help="Optional JSON threat-feed fixture. Missing, invalid, or stale fixtures fail closed.",
    )
    parser.add_argument(
        "--invite-token",
        default=os.environ.get("WORKER_INVITE_TOKEN")
        or os.environ.get("PILOT_INVITE_TOKEN"),
        help="Require this bearer token on POST /scan.",
    )
    args = parser.parse_args()

    env_origins = os.environ.get("ALLOWED_FIXTURE_ORIGINS", "")
    fixture_origins = parse_fixture_origins([*args.allow_fixture_origin, env_origins])
    if args.timeout_seconds <= 0:
        parser.error("--timeout-seconds must be greater than zero")
    if args.max_bytes <= 0:
        parser.error("--max-bytes must be greater than zero")
    if args.max_concurrency <= 0:
        parser.error("--max-concurrency must be greater than zero")

    config = WorkerConfig(
        timeout_seconds=args.timeout_seconds,
        max_response_bytes=args.max_bytes,
        max_concurrency=args.max_concurrency,
        allowed_fixture_origins=fixture_origins,
        threat_feed=load_threat_feed(args.threat_feed_fixture),
        invite_token=args.invite_token or None,
    )

    server = create_worker_server(args.host, args.port, config)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
