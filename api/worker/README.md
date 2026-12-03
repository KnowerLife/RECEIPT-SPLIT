# RECEIPT-SPLIT receipt proxy (Cloudflare Worker)

Production-ready proxy for receipt provider APIs. Keeps secrets server-side.

## Deploy

```bash
cd api/worker
npx wrangler deploy
npx wrangler secret put OFD_RU_API_TOKEN
# or
npx wrangler secret put PROVERKACHEKA_TOKEN
```

Set `VITE_RECEIPT_API_URL` in frontend to the deployed worker URL.

## Env

- `OFD_RU_API_TOKEN` - OFD.ru API token (preferred)
- `PROVERKACHEKA_TOKEN` - proverkacheka.com token (fallback)
- `ALLOWED_ORIGINS` - comma-separated allowed origins
- `RATE_LIMIT_PER_MINUTE` - basic per-IP rate limit (default 60)

## Notes

- No secrets in frontend.
- Real provider E2E is env-gated and should be run with valid tokens in a secure environment.
