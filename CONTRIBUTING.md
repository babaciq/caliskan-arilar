# Contributing to Çalışkan Arılar

Thank you for your interest in contributing to **Çalışkan Arılar**!

## Development Setup

1. Fork and clone the repository.
2. Copy `.env.example` to `.env` (keeps `ARILAR_DEMO_MODE=true` for local testing).
3. Start the local server:
   ```bash
   php -S 127.0.0.1:8080
   ```
4. Sign in with demo PIN `1111` (admin) or `2222` (member).

## Guidelines

- **Zero-dependency philosophy:** Keep the core app runnable on standard PHP 8+ and modern browsers without requiring Composer or a JS bundler.
- **No secrets or personal data:** Never commit `.env`, `config.php`, `data/*.json`, `data/*.sqlite*`, real floor plans, real user names/PINs, or API keys.
- **Security first:** Keep authentication, rate limiting, input validation, and upload checks open and auditable in `api.php`.

## Before Opening a Pull Request

Run all syntax and smoke checks locally:

```bash
php -l api.php
php -l config.example.php
node --check js/app.js
node --check sw.js
bash tests/smoke_test.sh
```

Describe what changed, why, and how you tested it in your pull request description.
