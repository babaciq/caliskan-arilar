# 🐝 Çalışkan Arılar

**Self-hosted, zero-dependency household & family life PWA** built with PHP 8, SQLite (WAL), and Vanilla JavaScript.

Manage shared household tasks, family calendar (with `.ics` subscription), bills & shared expenses, interactive room cleaning map, vehicle maintenance & warranty vault, shared watchlist, health/mood tracking, and native RFC 8291 Web Push notifications — all on your own server with **zero cloud lock-in, zero Composer/npm build steps, and zero third-party telemetry**.

> **Türkçe Özet:** Çalışkan Arılar; çiftler ve aileler için kendi sunucunuzda barındırabileceğiniz, kurulum gerektirmeyen (Composer/npm bağımlılığı olmayan) açık kaynaklı bir görev, takvim, ortak finans, ev temizlik haritası, araç/garanti defteri ve Web Push bildirim PWA uygulamasıdır.

---

## Features

- **Tasks & Shared Shopping List:** Categorized household tasks, recurring chores, quick shopping list, and partner kudos/streaks.
- **Calendar & ICS Feed:** Shared events, birthdays, recurring yearly dates, and a PIN-protected `.ics` calendar subscription endpoint (`api.php?format=ics&pin=...`).
- **Shared Finance & Bills:** Monthly recurring bill tracker, shared expense log, category breakdown, and per-member contribution charts.
- **Interactive Room Cleaning Map:** Visual floor-plan tracker (`img/floor_plan.svg` — replaceable with your own layout) showing cleaning freshness per room.
- **Garage & Warranty Vault:** Vehicle maintenance log (km, oil change, inspection, insurance reminders) and appliance warranty tracker with photo uploads.
- **Watchlist, Health, Mood & Decisions:** Shared movie list (with optional server-side TMDB search proxy), weight/goal progress chart, daily mood check-ins, and household decision voting.
- **Native Web Push (RFC 8291 / VAPID):** Pure PHP OpenSSL ES256 + `aes128gcm` Web Push engine — no external push SaaS or Composer packages required.
- **Offline-First PWA & ACID Storage:** Service Worker caching + SQLite WAL storage with automatic JSON backup snapshots and one-click ZIP disaster-recovery export for admins.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | PHP 8.0+ (`pdo_sqlite`, `openssl`, `curl`, `zip` optional) |
| Storage | SQLite (WAL mode) + automatic JSON migration & backups |
| Frontend | Vanilla JavaScript, Tailwind CSS (precompiled), Service Worker PWA |
| Auth & Security | HMAC-SHA256 signed session tokens, timing-safe PIN check, sliding-window rate limiter & exponential brute-force lockout |

---

## Quick Start (Local Demo)

Requirements: **PHP 8.0+** with `pdo_sqlite` (built into standard PHP installations).

```bash
git clone https://github.com/babaciq/caliskan-arilar.git
cd caliskan-arilar

# Enable local demo mode (auto-generates a random secret in data/.app_secret)
cp .env.example .env

# Start the built-in PHP development server
php -S 127.0.0.1:8080
```

Open **http://127.0.0.1:8080** in your browser and sign in with the synthetic demo accounts:

| Demo Member | Role | Demo PIN |
| --- | --- | --- |
| Deniz (`member1`) | Admin (Backup & Healthcheck) | `1111` |
| Ece (`member2`) | Member | `2222` |

> Demo mode seeds synthetic sample tasks, bills, rooms, vehicle, and warranties into `data/` (which is gitignored).

---

## Production Deployment

1. **Disable demo mode** and configure strong secrets in `.env` (or `config.php`):
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   ```ini
   ARILAR_DEMO_MODE=false
   ARILAR_AUTH_SECRET=<64-char random hex>
   ARILAR_MEMBER1_PIN=<your strong PIN>
   ARILAR_MEMBER1_NAME=Alex
   ARILAR_MEMBER2_PIN=<partner strong PIN>
   ARILAR_MEMBER2_NAME=Sam
   ARILAR_APP_DOMAIN=home.yourdomain.com
   ```
   Generate a cryptographically secure `ARILAR_AUTH_SECRET`:
   ```bash
   php -r "echo bin2hex(random_bytes(32)) . PHP_EOL;"
   ```
   If `ARILAR_DEMO_MODE=false` and `ARILAR_AUTH_SECRET` or member PINs are missing, `api.php` **fails closed** with HTTP 500 instead of falling back to defaults.

2. **Web Server Protection:**
   - **Apache / cPanel:** The included `.htaccess`, `data/.htaccess`, and `uploads/.htaccess` block direct HTTP access to `.env`, `config.php`, `data/`, and script execution in `uploads/`.
   - **Nginx:** Deny direct access to `/data/`, `/.env`, `/config.php`, and PHP execution inside `/uploads/`.
   - Always serve over **HTTPS** (required for PWA installation and Web Push).

3. **Optional Web Push (VAPID):**
   Generate an ECDSA P-256 VAPID keypair and set `ARILAR_VAPID_PUBLIC_KEY`, `ARILAR_VAPID_PRIVATE_KEY_FILE` (outside the webroot or inside `data/`), and `ARILAR_VAPID_SUBJECT`. If omitted, the rest of the app works normally with Web Push gracefully disabled.

4. **Optional Movie Search (TMDB):**
   Set `ARILAR_TMDB_API_KEY` in `.env`. Search requests are proxied server-side through `api.php?action=tmdb_search` so your API key is never exposed in frontend JavaScript.

5. **Custom Floor Plan:**
   Replace `img/floor_plan.svg` with your own floor plan image (SVG/PNG/WebP) — keep your real floor plan out of public Git repositories!

---

## Running Tests

```bash
# PHP & JS syntax checks
php -l api.php
php -l config.example.php
node --check js/app.js
node --check sw.js

# End-to-end API & security smoke test
bash tests/smoke_test.sh
```

---

## Privacy & Data Storage

- All data lives locally in `data/arilar.sqlite` and `data/*.json` on your own server.
- No analytics, no external database, no third-party authentication service.
- Admin users can download a complete ZIP snapshot via the in-app backup button (`action=download_backup`).

---

## Contributing

Contributions, bug reports, and feature ideas are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) before opening a pull request.

## License

Licensed under the [MIT License](LICENSE).
