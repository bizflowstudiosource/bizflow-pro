# BizFlow Pro

A commercial starter project containing:
- A responsive product landing page and pricing section.
- A browser-based business workspace demo (clients, quotations, invoices).
- Node.js + SQLite backend.
- BTCPay Server Greenfield invoice creation.
- HMAC-SHA256 webhook verification and one-time lifetime license issuance.
- Order status page that reveals the license only after settlement.

## Important scope notes

This is a launchable MVP/starter, not a fully audited enterprise SaaS. The workspace demo stores its sample records in the visitor's browser (`localStorage`); it is not yet a multi-user production CRM. Before selling it as a finished business system, add authenticated accounts, server-side customer data, backups, automated tests, accessibility review, privacy/terms pages, and a documented support/update policy. Do not use real customer data in the demo.

The asking prices ($199/$399/$799) are editable examples, not evidence of market demand or guaranteed sales. Validate willingness to pay with prospective customers before advertising high-ticket lifetime access.

## Requirements

- Node.js 20+
- A domain with HTTPS
- A BTCPay Server instance and a configured Store

## Run locally

```bash
npm install
cp .env.example .env
# Edit .env with your values
npm start
```

Open `http://localhost:3000`. Without BTCPay credentials, the site and app demo work, but checkout intentionally returns a configuration message.

## Configure Bitcoin checkout

1. Set `BASE_URL` to the public HTTPS origin of this application.
2. Set `BTCPAY_URL` to your BTCPay Server origin (no trailing slash).
3. In BTCPay Server, create a Store and copy its Store ID.
4. Create an API key restricted to that store with `btcpay.store.cancreateinvoice` permission. Keep the key only in `.env` on the server.
5. Set `BTCPAY_STORE_ID` and `BTCPAY_API_KEY`.
6. In BTCPay Store settings → Webhooks, add:
   - Payload URL: `https://YOUR-DOMAIN/api/btcpay/webhook`
   - Secret: generate a strong random secret and set the same value as `BTCPAY_WEBHOOK_SECRET`
   - Enable the `InvoiceSettled`, `InvoiceExpired`, and `InvoiceInvalid` events.
7. Ensure the app is reachable over HTTPS, then make a low-value test purchase before launch.

The server uses the Greenfield API endpoint `POST /api/v1/stores/{storeId}/invoices`, keeps the API key server-side, verifies the exact raw webhook body using `BTCPay-Sig`, and issues a license only for `InvoiceSettled`. Check the `/docs` API reference on your own BTCPay instance because API capabilities can differ by server version.

## Security / operations checklist

- Never commit `.env` or expose the BTCPay API key in frontend JavaScript.
- Use HTTPS and restrict server access; keep OS and Node dependencies updated.
- Back up `data/bizflow.sqlite` securely.
- Configure webhook redelivery and monitor server logs.
- Add customer support contact details, refund policy, privacy policy, terms, and jurisdiction-specific tax disclosures.
- Test expired, invalid, underpaid, overpaid, duplicate webhook and network-failure cases.
- Before commercial delivery, bind each license to the actual distributed product and define whether updates/support are included.

## Suggested first launch

Start with a narrow audience: independent web/design agencies and consultants. Interview 10–15 prospects, show the working demo, and ask them to complete a real quotation/invoice workflow. Only then finalize the license promise and price.
