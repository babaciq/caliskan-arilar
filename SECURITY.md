# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **Çalışkan Arılar**, please **do not** open a public issue with exploit details. Instead, report it privately via GitHub Security Advisories or contact the repository maintainer directly.

We aim to acknowledge reports within 72 hours and provide a fix or mitigation guidance promptly.

## Security Design

- **Fail-closed configuration:** In production (`ARILAR_DEMO_MODE=false`), `api.php` refuses to start without a 32+ character `ARILAR_AUTH_SECRET` and configured household PINs.
- **Timing-safe PIN verification:** PINs are verified with `hash_equals()` plus a 250ms failure delay.
- **Brute-force & DoS protection:** Per-IP sliding-window request rate limiter (120 req/min) and exponential lockout (30s → 60s → 300s → 900s) after failed login attempts.
- **Signed session tokens:** HMAC-SHA256 signed tokens with 30-day expiry and SQLite session tracking.
- **Upload & storage isolation:** `data/` is blocked via `.htaccess`; `uploads/` disables script execution and validates uploaded images with `getimagesize()`.

## Production Hardening Checklist

- [ ] Set `ARILAR_DEMO_MODE=false` in `.env` or `config.php`.
- [ ] Generate a unique 64-character `ARILAR_AUTH_SECRET`.
- [ ] Use non-trivial PINs (avoid `1111`, `1234`, birth years).
- [ ] Serve exclusively over HTTPS.
- [ ] Verify that `/.env`, `/config.php`, and `/data/arilar.sqlite` return HTTP 403/404 from a browser.
- [ ] Rotate `ARILAR_AUTH_SECRET` and VAPID keys immediately if a server backup or `.env` is ever exposed.
