# Private pilot deployment

The pilot uses two separately deployed services:

- The public web app receives the form and keeps it behind the configured invite gate.
- The analysis worker receives only validated scan payloads and is reachable by the web app, not by public browsers.

## Required secrets

Set one invite secret for the web app:

```text
PILOT_INVITE_TOKEN=<long-random-secret>
```

Set the worker-side secret to the same value:

```text
WORKER_INVITE_TOKEN=<long-random-secret>
WORKER_SCAN_URL=<worker-private-url>/scan
```

The web app accepts `Authorization: Bearer <secret>` or `X-Pilot-Invite: <secret>` for API clients. Testers can open the web app, enter the invite code once, and continue with a 12-hour `Secure`, `HttpOnly`, `SameSite=Strict` session cookie. The worker requires the same authorization for `POST /scan`. Protect both services at the hosting platform or identity-provider layer as well; application-token checks are a backstop, not a substitute for network isolation.

## Worker egress

Deploy the worker with outbound network policy:

- Allow DNS and the public threat-feed and submitted-site HTTP/HTTPS destinations only.
- Block private, loopback, link-local, metadata, multicast, and reserved address ranges.
- Deny all unnecessary credentials and cloud metadata endpoints.
- Do not expose the worker port publicly.

The worker already re-checks literal and DNS-resolved destinations and blocks private ranges. Hosting-policy egress restrictions should provide an additional hard boundary.

## Privacy operations

- Send scan payloads only in memory or over the private web-to-worker connection.
- Keep no scan database, URL history, screenshot storage, analytics events, or URL-bearing feedback reports.
- Configure application and proxy logs to omit request bodies and to redact URL paths and query strings.
- Preserve `Cache-Control: no-store` on web and worker responses.
- Rotate invite secrets after tester removal or suspected disclosure.

Before pilot use, verify an unauthorized web request, an unauthorized worker scan request, an authorized successful scan, and cleanup after success and failure.

## Docker Compose deployment

From a VPS that has Docker Engine and Compose:

```sh
cp .env.example .env
# Set PILOT_DOMAIN to the DNS name and both invite variables to the same long random secret.
# The Compose file refuses to start when any required value is blank; the web app also checks that the two tokens match.
docker compose up -d --build
docker compose ps
```

Keep `.env` on the VPS and out of source control. The repository ignores `.env` and other `.env.*` files (while allowing `.env.example`).

Caddy automatically serves HTTPS for the configured domain and only publishes ports 80 and 443. The web container is reachable only from Caddy and the private worker network. The worker container has no published host port and is not reachable through Caddy.

Before inviting testers:

```sh
curl -I https://<PILOT_DOMAIN>/
curl -i -X POST https://<PILOT_DOMAIN>/scan \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com"}'
npm run check:pilot
```

The scan request without an invite must return `401`. An authorized API request must use `Authorization: Bearer <PILOT_INVITE_TOKEN>`; a browser tester enters that code at the web page and receives a secure session cookie. Verify a wrong code does not establish a session. Do not send the invite code in a URL.
