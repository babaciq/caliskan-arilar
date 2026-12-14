#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP_DIR="$(mktemp -d)"
PORT=18923
SERVER_PID=""

cleanup() {
  if [ -n "$SERVER_PID" ]; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

# Copy app to isolated temp dir so tests never pollute repo data/
cp -R "$ROOT_DIR/." "$TMP_DIR/"
rm -f "$TMP_DIR/.env" "$TMP_DIR/config.php" "$TMP_DIR/data/"*.json "$TMP_DIR/data/"*.sqlite* "$TMP_DIR/data/.app_secret" "$TMP_DIR/data/.rate_limit.json"

echo "[1/5] Testing fail-closed behavior when unconfigured..."
php -S "127.0.0.1:$PORT" -t "$TMP_DIR" >/dev/null 2>&1 &
SERVER_PID=$!
sleep 1

STATUS=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:$PORT/api.php")
if [ "$STATUS" != "500" ]; then
  echo "FAIL: Expected HTTP 500 when ARILAR_AUTH_SECRET is missing, got $STATUS"
  exit 1
fi
echo "PASS: Fail-closed returned HTTP 500."

kill "$SERVER_PID" 2>/dev/null || true
wait "$SERVER_PID" 2>/dev/null || true
SERVER_PID=""

echo "[2/5] Booting server in demo mode..."
cp "$TMP_DIR/.env.example" "$TMP_DIR/.env"
php -S "127.0.0.1:$PORT" -t "$TMP_DIR" >/dev/null 2>&1 &
SERVER_PID=$!
sleep 1

echo "[3/5] Testing unauthorized access rejection..."
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:$PORT/api.php")
if [ "$STATUS" != "401" ]; then
  echo "FAIL: Expected HTTP 401 for unauthenticated request, got $STATUS"
  exit 1
fi
echo "PASS: Unauthenticated request rejected with HTTP 401."

echo "[4/5] Testing demo PIN login and initial payload..."
RESP=$(curl -s -H "X-Arilar-PIN: 1111" "http://127.0.0.1:$PORT/api.php")
echo "$RESP" | grep -q '"success":true' || { echo "FAIL: Expected success:true on valid PIN"; exit 1; }
echo "$RESP" | grep -q '"id":"member1"' || { echo "FAIL: Expected member1 user profile"; exit 1; }
TOKEN=$(php -r '$d = json_decode($argv[1], true); echo $d["token"] ?? "";' "$RESP")
if [ -z "$TOKEN" ]; then
  echo "FAIL: No session token returned"
  exit 1
fi
echo "PASS: Demo PIN login & session token issued."

echo "[5/5] Testing Bearer token auth, healthcheck, and ICS export..."
HEALTH=$(curl -s -H "Authorization: Bearer $TOKEN" "http://127.0.0.1:$PORT/api.php?action=health")
echo "$HEALTH" | grep -q '"status": "healthy"' || { echo "FAIL: Healthcheck failed: $HEALTH"; exit 1; }

ICS=$(curl -s "http://127.0.0.1:$PORT/api.php?format=ics&pin=1111")
echo "$ICS" | grep -q "BEGIN:VCALENDAR" || { echo "FAIL: ICS export failed"; exit 1; }
echo "PASS: Bearer auth, healthcheck, and ICS calendar export verified."

echo "ALL SMOKE TESTS PASSED!"
