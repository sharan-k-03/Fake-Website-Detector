# Private pilot hosting recommendation

Checked 2026-12-22. This is a deployment recommendation, not a capacity test or a purchase authorization.

## Student offer to try first

The current GitHub Student Developer Pack listing includes Microsoft Azure with $100 in Azure credit and access to 25+ cloud services for eligible students aged 18 or older. Microsoft's Azure for Students page describes $100 credit for 12 months, no credit card required, and 750 hours each of several specified Linux/Windows VM sizes for 12 months, for eligible full-time university students. Check eligibility and the exact VM SKU in the Azure portal before deployment.

This is the first option to investigate for this student pilot: a Linux VM can run the existing Docker Compose setup, while the credit may cover the VM and related resources for a limited pilot. The 750-hour VM offers may have limited memory, so confirm that the selected size can run all three containers. Price the VM, OS disk, public IP, and network usage together; Azure documents separate charges for some VM support resources. Keep the student spending limit enabled: Azure says resources can be stopped/deallocated when the limit is reached, and some external Marketplace services can still incur charges.

The Student Developer Pack currently also lists domain offers: Name.com offers a free domain from select extensions, and .TECH offers one standard .TECH domain free for one year. Check your account's eligibility, available names, renewal price, and terms before registering. The project name does not guarantee that a matching domain is available. If an offer works, use a hostname such as `pilot.<registered-domain>` and point it to the VM's public IP.

## Paid fallback

If Azure for Students is unavailable or its VM sizes/costs do not fit, AWS Lightsail is a straightforward paid fallback. Its listed Linux/Unix plan with public IPv4 and 4 GB RAM, 2 vCPUs, and 80 GB SSD costs USD $24/month. Lightsail includes a static IP, DNS management, and one-click SSH. Pricing and transfer allowances vary by region; some Asia-Pacific regions, including Mumbai, have half the listed transfer allowance.

DigitalOcean is another comparable paid option: its official page lists a 2-vCPU, 4-GiB, 80-GiB Basic Droplet at USD $24/month with 4,000 GiB transfer. Compare region, account, support, and billing requirements before choosing either paid service.

## Before inviting testers

- Use the provider's Linux/Unix image and retain SSH-key-only administration.
- Restrict inbound SSH to the administrator's IP; expose only TCP 80/443 publicly for Caddy.
- Keep the worker port unpublished, as in `compose.yaml`, and apply provider/host egress controls in addition to the worker's destination checks.
- Put the same strong, randomly generated invite token in `PILOT_INVITE_TOKEN` and `WORKER_INVITE_TOKEN` on the VPS only.
- Confirm HTTPS, unauthorized web/worker responses, an authorized scan, cleanup behavior, logging/privacy settings, and manual accessibility before inviting testers.
- Keep the pilot private; the fixture readiness gate is not proof of real-world detection accuracy.

## First-party sources

- [GitHub Student Developer Pack](https://education.github.com/pack) — current Azure, Name.com, and .TECH offer descriptions and eligibility notes.
- [Azure for Students](https://azure.microsoft.com/en-us/free/students/) — eligibility, $100 credit, duration, and included VM hours.
- [Azure spending limit](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/spending-limit) — what happens when the credit limit is reached and caveats.
- [Azure Virtual Machines overview](https://learn.microsoft.com/en-us/azure/virtual-machines/overview) — VM support-resource billing and network security groups.
- [Amazon Lightsail pricing](https://aws.amazon.com/lightsail/pricing/) — plan resources, listed monthly prices, included static IP/DNS/SSH features, and regional transfer notes.
- [DigitalOcean Droplet pricing](https://www.digitalocean.com/pricing/droplets) — plan resources, listed monthly prices, transfer allowance, and billing information.

Prices and plan availability can change; re-check the provider's official page before provisioning.
