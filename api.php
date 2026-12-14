<?php
header('Cache-Control: no-cache, no-store, must-revalidate');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet');

/**
 * Load environment variables from a local .env file if present (zero external dependencies).
 */
function loadDotEnv($path) {
    if (!is_readable($path)) {
        return;
    }
    $lines = @file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!is_array($lines)) {
        return;
    }
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || $trimmed[0] === '#') {
            continue;
        }
        $pos = strpos($trimmed, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $pos));
        $val = trim(substr($trimmed, $pos + 1));
        if ($val !== '' && (($val[0] === '"' && substr($val, -1) === '"') || ($val[0] === "'" && substr($val, -1) === "'"))) {
            $val = substr($val, 1, -1);
        }
        if ($key !== '' && getenv($key) === false) {
            putenv("$key=$val");
            $_ENV[$key] = $val;
        }
    }
}

loadDotEnv(__DIR__ . '/.env');

$fileConfig = [];
if (is_readable(__DIR__ . '/config.php')) {
    $loadedConfig = require __DIR__ . '/config.php';
    if (is_array($loadedConfig)) {
        $fileConfig = $loadedConfig;
    }
}

function appEnv($key, $default = null) {
    global $fileConfig;
    $val = getenv($key);
    if ($val !== false && $val !== '') {
        return $val;
    }
    if (isset($fileConfig[$key]) && $fileConfig[$key] !== '') {
        return $fileConfig[$key];
    }
    return $default;
}

$DEMO_MODE = in_array(strtolower((string)appEnv('ARILAR_DEMO_MODE', 'false')), ['1', 'true', 'yes', 'on'], true);
$APP_DOMAIN = preg_replace('/[^a-zA-Z0-9.\-]/', '', (string)appEnv('ARILAR_APP_DOMAIN', 'caliskan-arilar.local')) ?: 'caliskan-arilar.local';
$TMDB_API_KEY = (string)appEnv('ARILAR_TMDB_API_KEY', '');

/**
 * Resolve HMAC session signing secret.
 * Never falls back to a hardcoded string:
 * - In production, ARILAR_AUTH_SECRET (>= 32 chars) is mandatory (fails closed with HTTP 500).
 * - In explicit ARILAR_DEMO_MODE=true, generates and persists a random 64-char hex secret in data/.app_secret.
 */
function resolveAuthSecret($demoMode) {
    $secret = (string)appEnv('ARILAR_AUTH_SECRET', '');
    if (strlen($secret) >= 32) {
        return $secret;
    }
    if ($demoMode) {
        $secretFile = __DIR__ . '/data/.app_secret';
        if (is_readable($secretFile)) {
            $stored = trim((string)@file_get_contents($secretFile));
            if (strlen($stored) >= 32) {
                return $stored;
            }
        }
        $dir = dirname($secretFile);
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        $generated = bin2hex(random_bytes(32));
        if (@file_put_contents($secretFile, $generated, LOCK_EX) !== false) {
            @chmod($secretFile, 0600);
            return $generated;
        }
    }
    return null;
}

$resolvedAuthSecret = resolveAuthSecret($DEMO_MODE);
if ($resolvedAuthSecret === null) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'success' => false,
        'message' => 'Server misconfiguration: ARILAR_AUTH_SECRET (>= 32 characters) must be configured via .env, environment variable, or config.php (or enable ARILAR_DEMO_MODE=true for local demo).'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
define('AUTH_SECRET_SALT', $resolvedAuthSecret);

/**
 * Build configured household members map (PIN => user profile).
 */
function loadConfiguredUsers($demoMode) {
    global $fileConfig;
    if (isset($fileConfig['users']) && is_array($fileConfig['users']) && !empty($fileConfig['users'])) {
        return $fileConfig['users'];
    }
    $m1Pin = (string)appEnv('ARILAR_MEMBER1_PIN', $demoMode ? '1111' : '');
    $m2Pin = (string)appEnv('ARILAR_MEMBER2_PIN', $demoMode ? '2222' : '');

    $users = [];
    if ($m1Pin !== '') {
        $users[$m1Pin] = [
            'id' => 'member1',
            'name' => (string)appEnv('ARILAR_MEMBER1_NAME', 'Deniz'),
            'avatar' => (string)appEnv('ARILAR_MEMBER1_AVATAR', '👨🏻‍💻'),
            'role' => 'admin',
            'badge' => 'text-blue-400 bg-blue-500/10 border-blue-500/30'
        ];
    }
    if ($m2Pin !== '') {
        $users[$m2Pin] = [
            'id' => 'member2',
            'name' => (string)appEnv('ARILAR_MEMBER2_NAME', 'Ece'),
            'avatar' => (string)appEnv('ARILAR_MEMBER2_AVATAR', '👩🏻‍💼'),
            'role' => 'member',
            'badge' => 'text-rose-400 bg-rose-500/10 border-rose-500/30'
        ];
    }
    return $users;
}

$USERS = loadConfiguredUsers($DEMO_MODE);
if (empty($USERS)) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'success' => false,
        'message' => 'Server misconfiguration: configure household member PINs in .env or config.php (or enable ARILAR_DEMO_MODE=true for local demo).'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

function findUserByPin($pin, $users) {
    if (!is_string($pin) || $pin === '') {
        return null;
    }
    foreach ($users as $configuredPin => $user) {
        if (hash_equals((string)$configuredPin, $pin)) {
            return $user;
        }
    }
    return null;
}

function findUserById($uid, $users) {
    foreach ($users as $user) {
        if (isset($user['id']) && $user['id'] === $uid) {
            return $user;
        }
    }
    return null;
}

$tasksFile = __DIR__ . '/data/tasks.json';
$eventsFile = __DIR__ . '/data/events.json';
$financeFile = __DIR__ . '/data/finance.json';
$vehiclesFile = __DIR__ . '/data/vehicles.json';
$warrantiesFile = __DIR__ . '/data/warranties.json';
$loveFile = __DIR__ . '/data/love.json';
$moviesFile = __DIR__ . '/data/movies.json';
$subscriptionsFile = __DIR__ . '/data/subscriptions.json';
$dailyAlertsFile = __DIR__ . '/data/.daily_alerts.json';
$rateLimitFile = __DIR__ . '/data/.rate_limit.json';
$clientErrorsFile = __DIR__ . '/data/.client_errors.log';
$uploadsDir = __DIR__ . '/uploads';

$healthFile = __DIR__ . '/data/health.json';
$moodFile = __DIR__ . '/data/mood.json';
$decisionsFile = __DIR__ . '/data/decisions.json';
$roomsFile = __DIR__ . '/data/rooms.json';
$hiveFile = __DIR__ . '/data/hive.json';
$shoppingFile = __DIR__ . '/data/shopping.json';

// Get Client IP
$clientIp = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? 'unknown';
if (strpos($clientIp, ',') !== false) {
    $clientIp = trim(explode(',', $clientIp)[0]);
}

// Rate Limiting Helper
function getRateLimitData($file) {
    if (!file_exists($file)) return [];
    $content = @file_get_contents($file);
    $data = json_decode($content, true);
    return is_array($data) ? $data : [];
}

function saveRateLimitData($file, $data) {
    $fp = fopen($file, 'w');
    if ($fp && flock($fp, LOCK_EX)) {
        fwrite($fp, json_encode($data, JSON_UNESCAPED_UNICODE));
        fflush($fp);
        flock($fp, LOCK_UN);
        fclose($fp);
    }
}

// Clean old entries (> 24 hours)
$rateData = getRateLimitData($rateLimitFile);
$now = time();
$cleanedData = [];
foreach ($rateData as $ip => $info) {
    if (isset($info['last_attempt']) && ($now - $info['last_attempt']) < 86400) {
        $cleanedData[$ip] = $info;
    }
}
$rateData = $cleanedData;

$ipRecord = $rateData[$clientIp] ?? [
    'failures' => 0,
    'blocked_until' => 0,
    'last_attempt' => $now,
    'requests' => []
];

// Sliding-window request rate limiter (max 120 requests/minute per IP to protect cPanel CPU)
$ipRecord['requests'] = array_values(array_filter(
    $ipRecord['requests'] ?? [],
    function ($t) use ($now) { return ($now - $t) < 60; }
));

if (count($ipRecord['requests']) >= 120) {
    http_response_code(429);
    header('Content-Type: application/json; charset=utf-8');
    header('Retry-After: 30');
    echo json_encode([
        'success' => false,
        'rate_limited' => true,
        'message' => 'Çok fazla istek yapıldı. Sunucu koruması için lütfen 30 saniye bekleyin.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
$ipRecord['requests'][] = $now;

// Check if currently locked out
if ($ipRecord['blocked_until'] > $now) {
    $remaining = $ipRecord['blocked_until'] - $now;
    http_response_code(429);
    header('Content-Type: application/json; charset=utf-8');
    header("Retry-After: $remaining");
    echo json_encode([
        'success' => false,
        'locked' => true,
        'remaining_seconds' => $remaining,
        'message' => "Çok fazla hatalı deneme yapıldı! Güvenlik nedeniyle {$remaining} saniye kilitlendiniz."
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// ICS format request
if (isset($_GET['format']) && $_GET['format'] === 'ics') {
    $pin = (string)($_GET['pin'] ?? '');
    if (!findUserByPin($pin, $USERS)) {
        http_response_code(401);
        echo 'Yetkisiz erişim';
        exit;
    }
    
    header('Content-Type: text/calendar; charset=utf-8');
    header('Content-Disposition: inline; filename="arilar_takvim.ics"');
    
    $events = file_exists($eventsFile) ? (json_decode(file_get_contents($eventsFile), true) ?: []) : [];
    
    echo "BEGIN:VCALENDAR\r\n";
    echo "VERSION:2.0\r\n";
    echo "PRODID:-//Caliskan Arilar//Aile Takvimi//TR\r\n";
    echo "CALSCALE:GREGORIAN\r\n";
    echo "METHOD:PUBLISH\r\n";
    echo "X-WR-CALNAME:🐝 Çalışkan Arılar\r\n";
    echo "X-WR-TIMEZONE:Europe/Istanbul\r\n";
    
    foreach ($events as $ev) {
        $uid = ($ev['id'] ?? uniqid()) . '@' . $APP_DOMAIN;
        $dtstamp = gmdate('Ymd\THis\Z');
        $rawDate = str_replace('-', '', $ev['date'] ?? date('Ymd'));
        $rawTime = isset($ev['time']) && $ev['time'] ? str_replace(':', '', $ev['time']) . '00' : '090000';
        $dtstart = $rawDate . 'T' . $rawTime;
        $summary = $ev['title'] ?? 'Etkinlik';
        $desc = $ev['notes'] ?? '';
        
        echo "BEGIN:VEVENT\r\n";
        echo "UID:{$uid}\r\n";
        echo "DTSTAMP:{$dtstamp}\r\n";
        echo "DTSTART;TZID=Europe/Istanbul:{$dtstart}\r\n";
        echo "SUMMARY:{$summary}\r\n";
        if ($desc) echo "DESCRIPTION:{$desc}\r\n";
        if (($ev['recurring'] ?? '') === 'yearly') {
            echo "RRULE:FREQ=YEARLY\r\n";
        }
        echo "END:VEVENT\r\n";
    }
    echo "END:VCALENDAR\r\n";
    exit;
}

header('Content-Type: application/json; charset=utf-8');

// Parse input payload
$rawPost = '';
$postInput = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $rawPost = @file_get_contents('php://input');
    $postInput = @json_decode($rawPost, true) ?: $_POST;
}
$incomingAction = $postInput['action'] ?? $_GET['action'] ?? '';

// Observability: Client-side JS Error Telemetry
if ($incomingAction === 'log_client_error') {
    $msg = substr(trim($postInput['message'] ?? 'Bilinmeyen hata'), 0, 500);
    $src = substr(trim($postInput['source'] ?? ''), 0, 200);
    $line = (int)($postInput['lineno'] ?? 0);
    $col = (int)($postInput['colno'] ?? 0);
    $stack = substr(trim($postInput['stack'] ?? ''), 0, 1000);
    $ua = substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 200);
    $entry = date('Y-m-d H:i:s') . " | IP: {$clientIp} | {$msg} at {$src}:{$line}:{$col} | UA: {$ua}\n";
    if ($stack) $entry .= "   Stack: " . str_replace("\n", " ", $stack) . "\n";
    @file_put_contents($clientErrorsFile, $entry, FILE_APPEND | LOCK_EX);
    echo json_encode(['success' => true]);
    exit;
}


// ==========================================
// SQLITE ACID STORAGE ENGINE & AUTO MIGRATION
// ==========================================
define('SQLITE_DB_FILE', __DIR__ . '/data/arilar.sqlite');

function getDb() {
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
    if (!class_exists('PDO') || !in_array('sqlite', PDO::getAvailableDrivers())) {
        return null;
    }
    try {
        $dbFile = SQLITE_DB_FILE;
        $dir = dirname($dbFile);
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        $pdo = new PDO('sqlite:' . $dbFile);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $pdo->exec('PRAGMA journal_mode = WAL;');
        $pdo->exec('PRAGMA busy_timeout = 5000;');
        $pdo->exec('PRAGMA synchronous = NORMAL;');
        $pdo->exec("CREATE TABLE IF NOT EXISTS app_data (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );");
        $pdo->exec("CREATE TABLE IF NOT EXISTS user_sessions (
            token TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            expires_at INTEGER NOT NULL,
            ip TEXT
        );");
        return $pdo;
    } catch (Exception $e) {
        return null;
    }
}

function loadDataFromSqlite($key) {
    $db = getDb();
    if (!$db) return null;
    try {
        $stmt = $db->prepare("SELECT value FROM app_data WHERE key = :key LIMIT 1");
        $stmt->execute([':key' => $key]);
        $row = $stmt->fetch();
        if ($row && isset($row['value'])) {
            $decoded = json_decode($row['value'], true);
            return is_array($decoded) ? $decoded : [];
        }
    } catch (Exception $e) {}
    return null;
}

function saveDataToSqlite($key, $data) {
    $db = getDb();
    if (!$db) return false;
    try {
        $json = json_encode($data, JSON_UNESCAPED_UNICODE);
        $stmt = $db->prepare("INSERT INTO app_data (key, value, updated_at) VALUES (:key, :val, datetime('now'))
                              ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at");
        return $stmt->execute([':key' => $key, ':val' => $json]);
    } catch (Exception $e) {
        return false;
    }
}

function createSessionToken($userId, $ip = '') {
    $now = time();
    $exp = $now + (86400 * 30); // 30 days
    $payload = [
        'uid' => $userId,
        'ip' => $ip,
        'iat' => $now,
        'exp' => $exp,
        'nonce' => bin2hex(random_bytes(8))
    ];
    $b64 = rtrim(strtr(base64_encode(json_encode($payload)), '+/', '-_'), '=');
    $sig = hash_hmac('sha256', $b64, AUTH_SECRET_SALT);
    $token = $b64 . '.' . $sig;
    $db = getDb();
    if ($db) {
        try {
            $stmt = $db->prepare("INSERT INTO user_sessions (token, user_id, created_at, expires_at, ip) VALUES (:t, :u, :c, :e, :ip)");
            $stmt->execute([':t' => $token, ':u' => $userId, ':c' => $now, ':e' => $exp, ':ip' => $ip]);
        } catch (Exception $e) {}
    }
    return $token;
}

function verifySessionToken($token) {
    if (!$token || strpos($token, '.') === false) return null;
    list($b64, $sig) = explode('.', $token, 2);
    $expectedSig = hash_hmac('sha256', $b64, AUTH_SECRET_SALT);
    if (!hash_equals($expectedSig, $sig)) return null;
    $json = base64_decode(strtr($b64, '-_', '+/'));
    $payload = json_decode($json, true);
    if (!$payload || !isset($payload['uid'], $payload['exp'])) return null;
    if ($payload['exp'] < time()) return null;
    return $payload['uid'];
}

// Authentication: Session Token or PIN
$token = null;
$authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
if (preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
    $token = trim($matches[1]);
}
if (!$token) {
    $token = $_SERVER['HTTP_X_ARILAR_TOKEN'] ?? $postInput['token'] ?? $_GET['token'] ?? null;
}

$currentUser = null;
if ($token) {
    $uid = verifySessionToken($token);
    if ($uid !== null) {
        $currentUser = findUserById($uid, $USERS);
    }
}

if (!$currentUser) {
    $pin = (string)($_SERVER['HTTP_X_ARILAR_PIN'] ?? $postInput['pin'] ?? $_GET['pin'] ?? '');
    $currentUser = findUserByPin($pin, $USERS);
}

if (!$currentUser) {
    // Artificial delay to prevent timing attacks and fast brute forcing
    usleep(250000); // 250ms
    
    $ipRecord['failures']++;
    $ipRecord['last_attempt'] = $now;
    
    // Exponential Lockout calculation:
    // 3 failures -> 30s
    // 4 failures -> 60s (1 min)
    // 5 failures -> 300s (5 min)
    // 6+ failures -> 900s (15 min)
    $lockoutSeconds = 0;
    if ($ipRecord['failures'] === 3) {
        $lockoutSeconds = 30;
    } elseif ($ipRecord['failures'] === 4) {
        $lockoutSeconds = 60;
    } elseif ($ipRecord['failures'] === 5) {
        $lockoutSeconds = 300;
    } elseif ($ipRecord['failures'] >= 6) {
        $lockoutSeconds = 900;
    }
    
    if ($lockoutSeconds > 0) {
        $ipRecord['blocked_until'] = $now + $lockoutSeconds;
    }
    
    $rateData[$clientIp] = $ipRecord;
    saveRateLimitData($rateLimitFile, $rateData);
    
    http_response_code($lockoutSeconds > 0 ? 429 : 401);
    echo json_encode([
        'success' => false,
        'failures' => $ipRecord['failures'],
        'locked' => $lockoutSeconds > 0,
        'remaining_seconds' => $lockoutSeconds,
        'message' => $lockoutSeconds > 0 
            ? "Çok fazla hatalı giriş! {$lockoutSeconds} saniye kilitlendiniz." 
            : 'Geçersiz PIN veya oturum süresi dolmuş!'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$currentUser = $currentUser;
header('X-Arilar-Session: ' . createSessionToken($currentUser['id'], $clientIp));

// Disaster Recovery: Tek Tıkla Canlı Veri Yedeği (ZIP İndir - Sadece Admin)
if ($incomingAction === 'download_backup') {
    if (($currentUser['role'] ?? '') !== 'admin') {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Yedek indirme yetkisi sadece yönetici kullanıcıya aittir.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if (!class_exists('ZipArchive')) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'ZipArchive PHP eklentisi aktif değil.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $zip = new ZipArchive();
    $tempZip = tempnam(sys_get_temp_dir(), 'arilar_bak_');
    if ($zip->open($tempZip, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Yedek zip dosyası oluşturulamadı.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $dataDir = __DIR__ . '/data';
    $jsonFiles = glob($dataDir . '/*.json') ?: [];
    $includedNames = [];
    foreach ($jsonFiles as $jf) {
        $bn = basename($jf);
        if (substr($bn, 0, 1) === '.') continue;
        $zip->addFile($jf, 'data/' . $bn);
        $includedNames[] = $bn;
    }
    if (file_exists(SQLITE_DB_FILE)) {
        $zip->addFile(SQLITE_DB_FILE, 'data/arilar.sqlite');
        $includedNames[] = 'arilar.sqlite';
    }

    $manifest = [
        'app' => 'Çalışkan Arılar',
        'export_time' => date('Y-m-d H:i:s'),
        'exported_by' => $currentUser['name'],
        'version' => '2.5.0',
        'files_included' => $includedNames
    ];
    $zip->addFromString('manifest.json', json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
    $zip->close();

    $zipName = 'caliskan_arilar_yedek_' . date('Y-m-d_His') . '.zip';
    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="' . $zipName . '"');
    header('Content-Length: ' . filesize($tempZip));
    header('Pragma: no-cache');
    header('Expires: 0');
    readfile($tempZip);
    @unlink($tempZip);
    exit;
}

// Observability: Sunucu Sistem Sağlık Kontrolü (Healthcheck - Sadece Admin)
if ($incomingAction === 'health') {
    if (($currentUser['role'] ?? '') !== 'admin') {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Yetkisiz erişim.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $freeSpace = @disk_free_space(__DIR__);
    $totalSpace = @disk_total_space(__DIR__);
    $backupsCount = 0;
    if (is_dir(__DIR__ . '/data/backups')) {
        $backupsCount = count(glob(__DIR__ . '/data/backups/*.json') ?: []);
    }
    $clientErrorsCount = 0;
    if (file_exists($clientErrorsFile)) {
        $lines = @file($clientErrorsFile);
        $clientErrorsCount = is_array($lines) ? count($lines) : 0;
    }

    echo json_encode([
        'success' => true,
        'status' => 'healthy',
        'app' => 'Çalışkan Arılar',
        'php_version' => phpversion(),
        'server_time' => date('Y-m-d H:i:s'),
        'user' => $currentUser['name'],
        'sqlite' => [
            'enabled' => (getDb() !== null),
            'file_exists' => file_exists(SQLITE_DB_FILE),
            'size_kb' => file_exists(SQLITE_DB_FILE) ? round(filesize(SQLITE_DB_FILE) / 1024, 1) : 0
        ],
        'storage' => [
            'disk_free_mb' => $freeSpace !== false ? round($freeSpace / (1024 * 1024), 1) : null,
            'disk_total_mb' => $totalSpace !== false ? round($totalSpace / (1024 * 1024), 1) : null,
            'data_writable' => is_writable(__DIR__ . '/data'),
            'uploads_writable' => is_writable(__DIR__ . '/uploads'),
            'backups_count' => $backupsCount,
            'client_errors_logged' => $clientErrorsCount
        ],
        'modules' => [
            'tasks' => file_exists($tasksFile),
            'finance' => file_exists($financeFile),
            'movies' => file_exists($moviesFile),
            'love' => file_exists($loveFile),
            'vehicles' => file_exists($vehiclesFile),
            'warranties' => file_exists($warrantiesFile)
        ]
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    exit;
}

// Successful PIN -> Reset failure count for this IP
if ($ipRecord['failures'] > 0 || $ipRecord['blocked_until'] > 0) {
    $ipRecord['failures'] = 0;
    $ipRecord['blocked_until'] = 0;
    $ipRecord['last_attempt'] = $now;
    $rateData[$clientIp] = $ipRecord;
    saveRateLimitData($rateLimitFile, $rateData);
}

function getDefaultRooms() {
    return [
        [
            'id' => 'salon',
            'name' => 'Salon',
            'icon' => '🛋️',
            'desc' => 'Oturma grubu, TV ünitesi, zemin süpürme & paspas',
            'period_days' => 4,
            'coords' => ['x' => 78.1, 'y' => 66.9],
            'last_cleaned_at' => date('Y-m-d H:i', strtotime('-1 day')),
            'last_cleaned_by' => ['id' => 'member1', 'name' => 'Deniz', 'avatar' => '👨🏻‍💻'],
            'history' => []
        ],
        [
            'id' => 'mutfak',
            'name' => 'Mutfak',
            'icon' => '🍳',
            'desc' => 'Tezgah, ocak, dolaplar, evye ve çöp alanı',
            'period_days' => 3,
            'coords' => ['x' => 73.2, 'y' => 22.9],
            'last_cleaned_at' => date('Y-m-d H:i', strtotime('-1 day')),
            'last_cleaned_by' => ['id' => 'member2', 'name' => 'Ece', 'avatar' => '👩🏻‍💼'],
            'history' => []
        ],
        [
            'id' => 'yatak_odasi',
            'name' => 'Yatak Odası',
            'icon' => '🛏️',
            'desc' => 'Yatak düzeltme, nevresim değişimi, toz alma',
            'period_days' => 5,
            'coords' => ['x' => 17.5, 'y' => 68.8],
            'last_cleaned_at' => date('Y-m-d H:i', strtotime('-2 days')),
            'last_cleaned_by' => ['id' => 'member2', 'name' => 'Ece', 'avatar' => '👩🏻‍💼'],
            'history' => []
        ],
        [
            'id' => 'calisma_odasi',
            'name' => 'Çalışma Odası',
            'icon' => '💻',
            'desc' => 'Çalışma masası, monitörler, kitaplık & zemin',
            'period_days' => 5,
            'coords' => ['x' => 17.5, 'y' => 24.8],
            'last_cleaned_at' => date('Y-m-d H:i', strtotime('-2 days')),
            'last_cleaned_by' => ['id' => 'member1', 'name' => 'Deniz', 'avatar' => '👨🏻‍💻'],
            'history' => []
        ],
        [
            'id' => 'giyinme_odasi',
            'name' => 'Giyinme Odası',
            'icon' => '👔',
            'desc' => 'Askılıklar, dolap içi düzeni, zemin',
            'period_days' => 7,
            'coords' => ['x' => 49.8, 'y' => 24.8],
            'last_cleaned_at' => date('Y-m-d H:i', strtotime('-3 days')),
            'last_cleaned_by' => ['id' => 'member2', 'name' => 'Ece', 'avatar' => '👩🏻‍💼'],
            'history' => []
        ],
        [
            'id' => 'ana_banyo',
            'name' => 'Ana Banyo',
            'icon' => '🚿',
            'desc' => 'Duşakabin, lavabo, klozet & ayna hijyeni',
            'period_days' => 4,
            'coords' => ['x' => 34.2, 'y' => 21.0],
            'last_cleaned_at' => date('Y-m-d H:i', strtotime('-3 days')),
            'last_cleaned_by' => ['id' => 'member1', 'name' => 'Deniz', 'avatar' => '👨🏻‍💻'],
            'history' => []
        ],
        [
            'id' => 'ebeveyn_banyosu',
            'name' => 'Ebeveyn Banyosu',
            'icon' => '🚽',
            'desc' => 'Ebeveyn lavabo & klozet hijyeni',
            'period_days' => 5,
            'coords' => ['x' => 33.2, 'y' => 72.6],
            'last_cleaned_at' => date('Y-m-d H:i', strtotime('-2 days')),
            'last_cleaned_by' => ['id' => 'member2', 'name' => 'Ece', 'avatar' => '👩🏻‍💼'],
            'history' => []
        ],
        [
            'id' => 'portmanto',
            'name' => 'Antre & Portmanto',
            'icon' => '🚪',
            'desc' => 'Dış kapı önü, ayakkabılık, vestiyer düzeni',
            'period_days' => 4,
            'coords' => ['x' => 46.9, 'y' => 59.3],
            'last_cleaned_at' => date('Y-m-d H:i', strtotime('-2 days')),
            'last_cleaned_by' => ['id' => 'member1', 'name' => 'Deniz', 'avatar' => '👨🏻‍💻'],
            'history' => []
        ],
        [
            'id' => 'balkon',
            'name' => 'Balkon',
            'icon' => '🪴',
            'desc' => 'Zemin yıkama, korkuluk silme & havalandırma',
            'period_days' => 7,
            'coords' => ['x' => 90.3, 'y' => 24.8],
            'last_cleaned_at' => date('Y-m-d H:i', strtotime('-4 days')),
            'last_cleaned_by' => ['id' => 'member1', 'name' => 'Deniz', 'avatar' => '👨🏻‍💻'],
            'history' => []
        ]
    ];
}

function loadJson($file) {
    $key = basename($file, '.json');
    // Try SQLite first
    $sqliteData = loadDataFromSqlite($key);
    if ($sqliteData !== null) {
        return $sqliteData;
    }

    if (!file_exists($file)) return [];
    // Paylaşımlı okuma kilidi: eş zamanlı yazma sırasında yarım dosya okumayı önler
    $fp = @fopen($file, 'r');
    if (!$fp) return [];
    $data = '';
    if (flock($fp, LOCK_SH)) {
        $data = @stream_get_contents($fp);
        flock($fp, LOCK_UN);
    }
    fclose($fp);
    if (!$data) return [];
    $arr = json_decode($data, true);
    if (is_array($arr)) {
        // Otomatik olarak SQLite'a taşı (Zero-downtime auto migration)
        saveDataToSqlite($key, $arr);
        return $arr;
    }
    return [];
}


// ==========================================
// NATIVE WEB PUSH ENGINE (VAPID / RFC 8291)
// ==========================================
define('VAPID_PUBLIC_KEY', (string)appEnv('ARILAR_VAPID_PUBLIC_KEY', ''));
$vapidPrivatePem = (string)appEnv('ARILAR_VAPID_PRIVATE_KEY_PEM', '');
if ($vapidPrivatePem === '') {
    $vapidKeyFile = (string)appEnv('ARILAR_VAPID_PRIVATE_KEY_FILE', '');
    if ($vapidKeyFile !== '' && is_readable($vapidKeyFile)) {
        $vapidPrivatePem = (string)@file_get_contents($vapidKeyFile);
    }
} else {
    $vapidPrivatePem = str_replace('\n', "\n", $vapidPrivatePem);
}
define('VAPID_PRIVATE_KEY_PEM', $vapidPrivatePem);
define('VAPID_SUBJECT', (string)appEnv('ARILAR_VAPID_SUBJECT', 'mailto:admin@' . $APP_DOMAIN));

class WebPushEngine {
    public static function isConfigured() {
        return VAPID_PUBLIC_KEY !== '' && VAPID_PRIVATE_KEY_PEM !== '';
    }

    private static function base64url_encode($data) {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64url_decode($data) {
        return base64_decode(strtr($data, '-_', '+/') . str_repeat('=', 3 - (3 + strlen($data)) % 4));
    }

    private static function derToP1363($der) {
        $offset = 2;
        if (ord($der[1]) & 0x80) {
            $offset += (ord($der[1]) & 0x7f);
        }
        $offset++;
        $rLen = ord($der[$offset++]);
        $r = substr($der, $offset, $rLen);
        $offset += $rLen;
        $offset++;
        $sLen = ord($der[$offset++]);
        $s = substr($der, $offset, $sLen);
        return str_pad(ltrim($r, "\x00"), 32, "\x00", STR_PAD_LEFT) . str_pad(ltrim($s, "\x00"), 32, "\x00", STR_PAD_LEFT);
    }

    private static function createJwt($endpoint) {
        $parsed = parse_url($endpoint);
        $origin = $parsed['scheme'] . '://' . $parsed['host'];
        if (!empty($parsed['port'])) $origin .= ':' . $parsed['port'];

        $header = json_encode(['alg' => 'ES256', 'typ' => 'JWT']);
        $payload = json_encode([
            'aud' => $origin,
            'exp' => time() + 43200,
            'sub' => VAPID_SUBJECT
        ]);

        $jwtData = self::base64url_encode($header) . '.' . self::base64url_encode($payload);
        $privKey = openssl_pkey_get_private(VAPID_PRIVATE_KEY_PEM);
        if (!$privKey) {
            throw new Exception("VAPID private key is invalid: " . openssl_error_string());
        }
        $derSig = '';
        if (!openssl_sign($jwtData, $derSig, $privKey, OPENSSL_ALGO_SHA256)) {
            throw new Exception("openssl_sign failed: " . openssl_error_string());
        }
        $p1363 = self::derToP1363($derSig);
        return $jwtData . '.' . self::base64url_encode($p1363);
    }

    public static function encryptPayload($subscription, $plaintext) {
        $p256dh = self::base64url_decode($subscription['keys']['p256dh']);
        $auth = self::base64url_decode($subscription['keys']['auth']);

        $spkiHeader = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200');
        $peerPem = "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($spkiHeader . $p256dh), 64, "\n") . "-----END PUBLIC KEY-----\n";
        $peerKey = openssl_pkey_get_public($peerPem);
        if (!$peerKey) return null;

        $localKey = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
        $localDetails = openssl_pkey_get_details($localKey);
        $localRaw = "\x04" . $localDetails['ec']['x'] . $localDetails['ec']['y'];

        $sharedSecret = openssl_pkey_derive($peerKey, $localKey);
        if ($sharedSecret === false) {
            throw new Exception("openssl_pkey_derive failed: " . openssl_error_string());
        }

        $keyInfo = "WebPush: info\0" . $p256dh . $localRaw;
        $prkKey = hash_hmac('sha256', $sharedSecret, $auth, true);
        $ikm = hash_hmac('sha256', $keyInfo . "\x01", $prkKey, true);

        $salt = random_bytes(16);
        $prk = hash_hmac('sha256', $ikm, $salt, true);

        $cek = substr(hash_hmac('sha256', "Content-Encoding: aes128gcm\0\x01", $prk, true), 0, 16);
        $nonce = substr(hash_hmac('sha256', "Content-Encoding: nonce\0\x01", $prk, true), 0, 12);

        $padded = $plaintext . "\x02";
        $tag = '';
        $ciphertext = openssl_encrypt($padded, 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag);

        $header = $salt . pack('N', 4096) . chr(strlen($localRaw)) . $localRaw;
        return $header . $ciphertext . $tag;
    }

    public static function send($subscription, $payloadJson) {
        if (!self::isConfigured()) {
            return ['code' => 0, 'error' => 'VAPID keys are not configured'];
        }
        try {
            $endpoint = $subscription['endpoint'];
            $body = self::encryptPayload($subscription, $payloadJson);
            if (!$body) return ['code' => 0, 'error' => 'Payload encryption failed'];

            $jwt = self::createJwt($endpoint);
            $headers = [
                'Content-Type: application/octet-stream',
                'Content-Encoding: aes128gcm',
                'TTL: 86400',
                'Urgency: high',
                'Authorization: vapid t=' . $jwt . ', k=' . VAPID_PUBLIC_KEY
            ];

            $ch = curl_init($endpoint);
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
            curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_TIMEOUT, 8);
            curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
            $resp = curl_exec($ch);
            $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $curlErr = curl_error($ch);
            curl_close($ch);
            return ['code' => $code, 'response' => $resp, 'error' => $curlErr];
        } catch (Throwable $e) {
            return ['code' => 0, 'error' => $e->getMessage()];
        }
    }
}

function broadcastPushNotification($title, $body, $excludeUserId = null, $url = './', $extra = []) {
    global $subscriptionsFile;
    if (!WebPushEngine::isConfigured()) return;
    if (!file_exists($subscriptionsFile)) return;
    $subs = json_decode(@file_get_contents($subscriptionsFile), true);
    if (!is_array($subs) || empty($subs)) return;

    $payloadData = array_merge(['title' => $title, 'body' => $body, 'url' => $url], $extra);
    $payload = json_encode($payloadData, JSON_UNESCAPED_UNICODE);
    $activeSubs = [];
    $changed = false;

    foreach ($subs as $s) {
        if ($excludeUserId !== null && isset($s['user_id']) && $s['user_id'] === $excludeUserId) {
            $activeSubs[] = $s;
            continue;
        }

        $code = WebPushEngine::send($s, $payload);
        if ($code === 404 || $code === 410) {
            $changed = true;
        } else {
            $activeSubs[] = $s;
        }
    }

    if ($changed) {
        file_put_contents($subscriptionsFile, json_encode($activeSubs, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
    }
}

function checkDailyPushAlerts() {
    global $eventsFile, $vehiclesFile, $dailyAlertsFile, $tasksFile, $healthFile;
    $today = date('Y-m-d');
    $alerts = file_exists($dailyAlertsFile) ? json_decode(@file_get_contents($dailyAlertsFile), true) : [];
    if (!is_array($alerts)) $alerts = [];
    if (isset($alerts['last_date']) && $alerts['last_date'] === $today) return;

    // ── Bugünkü etkinlik bildirimleri ─────────────────────────────────────
    $events = file_exists($eventsFile) ? json_decode(@file_get_contents($eventsFile), true) : [];
    if (is_array($events)) {
        foreach ($events as $ev) {
            $isToday = ($ev['date'] === $today);
            if (!$isToday && ($ev['recurring'] ?? '') === 'yearly') {
                $isToday = (substr($today, 5) === substr($ev['date'], 5));
            }
            if ($isToday) {
                $timeText = !empty($ev['time']) ? ' (Saat: ' . $ev['time'] . ')' : '';
                broadcastPushNotification('🎉 Bugün Özel Gün!', $ev['title'] . $timeText);
            }
        }
    }

    // ── Araç bildirimleri: 30/15/7/3/1 gün katmanlı ──────────────────────
    $vehicles = file_exists($vehiclesFile) ? json_decode(@file_get_contents($vehiclesFile), true) : [];
    $vehicleThresholds = [30, 15, 7, 3, 1];
    if (!empty($vehicles['inspection_date'])) {
        $diff = round((strtotime($vehicles['inspection_date']) - strtotime($today)) / 86400);
        if ($diff > 0 && in_array($diff, $vehicleThresholds)) {
            broadcastPushNotification('🚗 Araç Muayene Yaklaşıyor!', '34ABC123 muayenesine ' . $diff . ' gün kaldı!');
        }
    }
    if (!empty($vehicles['insurance_date'])) {
        $diff = round((strtotime($vehicles['insurance_date']) - strtotime($today)) / 86400);
        if ($diff > 0 && in_array($diff, $vehicleThresholds)) {
            broadcastPushNotification('📋 Araç Sigortası Yaklaşıyor!', '34ABC123 sigortasına ' . $diff . ' gün kaldı!');
        }
    }
    if (!empty($vehicles['kasko_date'])) {
        $diff = round((strtotime($vehicles['kasko_date']) - strtotime($today)) / 86400);
        if ($diff > 0 && in_array($diff, $vehicleThresholds)) {
            broadcastPushNotification('🛡️ Kasko Yenileme Yaklaşıyor!', '34ABC123 kaskosu ' . $diff . ' gün içinde bitiyor!');
        }
    }

    // ── Pazartesi: bekleyen görev özeti ──────────────────────────────────
    $dayOfWeek = date('N'); // 1=Mon ... 7=Sun
    if ($dayOfWeek == 1) {
        $tasks = file_exists($tasksFile) ? json_decode(@file_get_contents($tasksFile), true) : [];
        if (is_array($tasks)) {
            $pendingCount = count(array_filter($tasks, fn($t) => empty($t['done'])));
            if ($pendingCount >= 5) {
                broadcastPushNotification('📋 Yeni Haftaya Merhaba!', $pendingCount . ' bekleyen göreviniz var. Hadi başlayalım! 💪');
            }
        }
    }

    // ── Pazar: kilo takibi hatırlatıcısı (7+ gün boşsa) ─────────────────
    if ($dayOfWeek == 7) {
        $health = file_exists($healthFile) ? json_decode(@file_get_contents($healthFile), true) : [];
        if (is_array($health) && isset($health['weights'])) {
            $weights = $health['weights'];
            $sevenDaysAgo = date('Y-m-d', strtotime('-7 days'));
            $recentEntries = array_filter($weights, fn($w) => ($w['date'] ?? '') >= $sevenDaysAgo);
            if (count($recentEntries) < 2) {
                broadcastPushNotification('⚖️ Fit Çift Sizi Bekliyor!', 'Bu hafta tartı girişi eksik. Hedeflerinizi takip edin! 🏃');
            }
        }
    }

    $alerts['last_date'] = $today;
    file_put_contents($dailyAlertsFile, json_encode($alerts));
}

function isAssoc(array $arr) {
    if ([] === $arr) return false;
    return array_keys($arr) !== range(0, count($arr) - 1);
}

function computeDataETag(array $files, string $userId) {
    $mtimes = $userId . ':';
    foreach ($files as $f) {
        if (file_exists($f)) {
            $mtimes .= filemtime($f) . '_' . filesize($f) . ';';
        }
    }
    return '"' . md5($mtimes) . '"';
}

function saveJson($file, $items) {
    $key = basename($file, '.json');
    $toWrite = (is_array($items) && !isAssoc($items)) ? array_values($items) : $items;

    // 1. ACID SQLite Kaydı (WAL modunda eşzamanlı çakışmasız yazma)
    saveDataToSqlite($key, $toWrite);

    // 2. Yedekleme ve dosya aynalama (Crash-Proof / Zero Data Loss)
    $dir = dirname($file);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }

    // Otomatik günlük yedekleme (data/backups/)
    $backupDir = $dir . '/backups';
    if (!is_dir($backupDir)) {
        @mkdir($backupDir, 0755, true);
    }
    $baseName = basename($file, '.json');
    $backupFile = $backupDir . '/' . $baseName . '_' . date('Y-m-d') . '.json';
    if (file_exists($file) && !file_exists($backupFile) && filesize($file) > 0) {
        @copy($file, $backupFile);
    }

    $json = json_encode($toWrite, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        return false;
    }

    // Atomik ve Korumalı Dosya Kaydı (Crash-Proof / Zero Data Loss)
    $tmpFile = $file . '.' . uniqid('tmp_', true);
    $fp = fopen($tmpFile, 'w');
    if ($fp && flock($fp, LOCK_EX)) {
        fwrite($fp, $json);
        fflush($fp);
        flock($fp, LOCK_UN);
        fclose($fp);

        if (!@rename($tmpFile, $file)) {
            @copy($tmpFile, $file);
            @unlink($tmpFile);
        }
        return true;
    }
    if (file_exists($tmpFile)) {
        @unlink($tmpFile);
    }
    return false;
}

function getAdventurePool() {
    return [
        ['title' => 'Bu Akşam Birlikte 20 Dakika Akşam Yürüyüşü 🚶‍♂️🚶‍♀️', 'description' => 'Telefonları cebe atın, el ele temiz hava eşliğinde günün sohbetini yapın.'],
        ['title' => 'Birlikte Yeni Bir Tatlı / İçecek Deneyin ☕🍰', 'description' => 'Mutfakta 15 dakikalık lezzetli bir tatlı veya sıcak çikolata hazırlayın.'],
        ['title' => 'En Kirli Odayı 15 Dakika Müzikle Toparlayın 🎵🧹', 'description' => 'En sevdiğiniz şarkıyı açın ve birlikte 15 dakika enerji patlaması yaşayın.'],
        ['title' => 'Birbirinize Bugün İçin Teşekkür Edeceğiniz 1 Şey Söyleyin 💌', 'description' => 'Göz göze gelin ve bugün partnerinizin yaptığı tatlı bir şeyi fark edip fısıldayın.'],
        ['title' => 'Evinizin En Sevdiğiniz Köşesinde Komik Bir Selfie Çekin 📸', 'description' => 'Günün anısını bırakın, birlikte gülümseyin!'],
        ['title' => 'İzleme Listenizden Bu Akşam Rastgele Bir Film Seçin 🍿', 'description' => 'Düşünmeden sıradaki filme başlayın, mısırları patlatın!'],
        ['title' => 'Birbirinize 5 Dakikalık Omuz / Boyun Masajı Yapın 💆‍♂️💆‍♀️', 'description' => 'Günün stresini birbirinize dokunarak atın.'],
        ['title' => 'Birlikte Hayalinizdeki Tatil İçin 10 Dakika Rota Araştırın ✈️🏝️', 'description' => 'Gitmek istediğiniz bir şehri veya oteli açıp birlikte hayal kurun.'],
        ['title' => 'Birbirinize En Sevdiğiniz Şarkıyı Çalın ve Dinleyin 🎶', 'description' => 'Oturup o şarkının size ne hissettirdiğini paylaşın.'],
        ['title' => 'Yarın Sabah İçin Birlikte Küçük Bir Sürpriz Planlayın 🥐☕', 'description' => 'Sabah kahvesini veya minik bir notu birbirinize hazırlayın.']
    ];
}

function getCouponPool() {
    return [
        ['title' => '30 Dk Rahatlatıcı Masaj Kuponu 💆', 'description' => 'Günün yorgunluğunu atan özel masaj hakkı'],
        ['title' => 'Bu Akşam Yemeği Dışarıda! 🍕', 'description' => 'Mutfak tatilde, birlikte lezzet turundayız'],
        ['title' => 'Sıradaki Filmi Seçme Hakkı 🎬', 'description' => 'Bu akşam ne izleneceğine sen karar veriyorsun'],
        ['title' => 'Bugün Hiç Ev İşi Yapmama Joker Kartı 🛋️', 'description' => 'Bugün tüm rutinler partnerine emanet, sen dinlenmene bak!'],
        ['title' => 'Yatakta Özel Kahve & Kahvaltı Servisi ☕🥐', 'description' => 'Sabah sıcacık kahven ve kahvaltın yatağına geliyor.'],
        ['title' => 'İstediğin Tatlıyı Ismarlatma Kuponu 🍩🍦', 'description' => 'Canın ne çekiyorsa partnerin hemen temin ediyor.'],
        ['title' => 'Akşam Yemeği Menüsünü Seçme Hakkı 🍽️', 'description' => 'Bu akşam ne pişeceğine veya söyleneceğine sadece sen karar veriyorsun.'],
        ['title' => '45 Dk Kesintisiz Baş & Ayak Masajı 💆‍♀️✨', 'description' => 'Spa konforunda tam rahatlama seansı.'],
        ['title' => 'Tüm Gün Kumanda & Müzik Hakimiyeti 🎮📺', 'description' => 'Bugün televizyonda veya hoparlörde sadece senin zevkin çalıyor.']
    ];
}

function getHiveLevelName($level) {
    $names = [
        1 => 'Yeni Yuva 🏠',
        2 => 'Tatlı Arılar 🍯',
        3 => 'Çalışkan Petek 🐝',
        4 => 'Çiçek Bahçesi 🌸',
        5 => 'Bal Ustaları 👑',
        6 => 'Kraliçe & Kral Petek 💎',
        7 => 'Efsanevi Kovan 🏰'
    ];
    return $names[$level] ?? ('Efsanevi Kovan Lv ' . $level . ' 🏰');
}

function getDefaultHive() {
    return [
        'energy' => 35,
        'level' => 1,
        'level_name' => 'Yeni Yuva 🏠',
        'streak' => 1,
        'last_active_date' => date('Y-m-d'),
        'coupons' => [
            [
                'id' => 'c_1',
                'title' => '30 Dk Rahatlatıcı Masaj 💆',
                'description' => 'Günün yorgunluğunu atan özel masaj hakkı',
                'unlocked_at' => date('Y-m-d'),
                'used' => false
            ],
            [
                'id' => 'c_2',
                'title' => 'Bu Akşam Yemeği Dışarıda! 🍕',
                'description' => 'Mutfak tatilde, birlikte lezzet turundayız',
                'unlocked_at' => date('Y-m-d'),
                'used' => false
            ]
        ],
        'recent_kudos' => [],
        'adventure' => [
            'date' => date('Y-m-d'),
            'title' => 'Bu Akşam Birlikte 20 Dakika Akşam Yürüyüşü 🚶‍♂️🚶‍♀️',
            'description' => 'Telefonları cebe atın, el ele temiz hava eşliğinde günün sohbetini yapın.',
            'completed' => false,
            'completed_by' => null
        ]
    ];
}

function addHiveEnergy(&$hive, $amount, $reason = '', $actorName = '', $actorId = '') {
    if (!is_array($hive)) $hive = [];
    $hive['energy'] = ($hive['energy'] ?? 0) + $amount;
    $today = date('Y-m-d');
    
    // Streak check
    $lastActive = $hive['last_active_date'] ?? '';
    if ($lastActive !== $today) {
        $yesterday = date('Y-m-d', strtotime('-1 day'));
        if ($lastActive === $yesterday) {
            $hive['streak'] = ($hive['streak'] ?? 0) + 1;
        } else if ($lastActive === '') {
            $hive['streak'] = 1;
        } else {
            $hive['streak'] = 1;
        }
        $hive['last_active_date'] = $today;
    }

    // Level up check
    $levelUps = 0;
    while ($hive['energy'] >= 100) {
        $hive['energy'] -= 100;
        $hive['level'] = ($hive['level'] ?? 1) + 1;
        $hive['level_name'] = getHiveLevelName($hive['level']);
        $levelUps++;

        $pool = getCouponPool();
        $idx = array_rand($pool);
        $newCoupon = $pool[$idx];
        $newCoupon['id'] = uniqid('coup_');
        $newCoupon['unlocked_at'] = date('Y-m-d H:i');
        $newCoupon['used'] = false;
        if (!isset($hive['coupons']) || !is_array($hive['coupons'])) $hive['coupons'] = [];
        array_unshift($hive['coupons'], $newCoupon);
    }

    if ($reason && $actorName) {
        if (!isset($hive['recent_kudos']) || !is_array($hive['recent_kudos'])) $hive['recent_kudos'] = [];
        array_unshift($hive['recent_kudos'], [
            'id' => uniqid('kd_'),
            'actor' => $actorName,
            'actor_id' => $actorId,
            'action' => $reason,
            'time' => date('Y-m-d H:i'),
            'reactions' => []
        ]);
        $hive['recent_kudos'] = array_slice($hive['recent_kudos'], 0, 8);
    }

    return $levelUps;
}

function getDefaultShopping() {
    return [
        'items' => [
            ['id' => 'shop_1', 'text' => 'Tam Yağlı Süt', 'category' => 'sut', 'added_by' => 'Deniz', 'added_at' => date('Y-m-d H:i'), 'done' => false],
            ['id' => 'shop_2', 'text' => 'Yumurta (Gezen Tavuk)', 'category' => 'kahvalti', 'added_by' => 'Ece', 'added_at' => date('Y-m-d H:i'), 'done' => false],
            ['id' => 'shop_3', 'text' => 'Muz & Elma', 'category' => 'manav', 'added_by' => 'Deniz', 'added_at' => date('Y-m-d H:i'), 'done' => false]
        ]
    ];
}

$method = $_SERVER['REQUEST_METHOD'];

// GET: Tasks, events, finance, vehicles, warranties and active user profile
if ($method === 'GET') {
    // ETag ve 304 Not Modified Kontrolü (Ağ trafiği ve pil tasarrufu)
    $allFiles = [$tasksFile, $eventsFile, $financeFile, $vehiclesFile, $warrantiesFile, $loveFile, $moviesFile, $healthFile, $moodFile, $decisionsFile, $roomsFile, $hiveFile, $shoppingFile];
    $etag = computeDataETag($allFiles, $currentUser['id'] ?? '');
    header('ETag: ' . $etag);
    header('Cache-Control: private, must-revalidate, max-age=0');

    $clientEtag = $_SERVER['HTTP_IF_NONE_MATCH'] ?? '';
    if ($clientEtag !== '' && trim($clientEtag) === $etag) {
        http_response_code(304);
        exit;
    }

    checkDailyPushAlerts();
    // Ensure uploads directory and security htaccess exist
    if (!is_dir($uploadsDir)) {
        @mkdir($uploadsDir, 0755, true);
    }
    $secHtaccess = "<IfModule mod_authz_core.c>\n  <FilesMatch \"\\.(php|php3|php4|php5|phtml|pl|py|cgi)$\">\n    Require all denied\n  </FilesMatch>\n</IfModule>\n<IfModule !mod_authz_core.c>\n  <FilesMatch \"\\.(php|php3|php4|php5|phtml|pl|py|cgi)$\">\n    Order Deny,Allow\n    Deny from all\n  </FilesMatch>\n</IfModule>\nOptions -Indexes\n";
    if (!file_exists($uploadsDir . '/.htaccess')) {
        @file_put_contents($uploadsDir . '/.htaccess', $secHtaccess);
    }

    if (!file_exists($vehiclesFile)) {
        $vehicles = [
            'plate' => '34ABC123',
            'brand' => 'Örnek Araç',
            'inspection_date' => '2027-04-15',
            'insurance_date' => '2027-06-20',
            'kasko_date' => '2027-06-20',
            'current_km' => 94500,
            'next_oil_km' => 105000,
            'notes' => 'Periyodik bakım ve sigorta notları.',
            'logs' => [
                [
                    'id' => 'vlog_1',
                    'title' => 'Periyodik Yağ & Filtre Bakımı',
                    'cost' => 3200,
                    'km' => 90000,
                    'date' => '2026-05-10',
                    'done_by' => 'Deniz',
                    'notes' => 'Castrol 5W-30 motor yağı ve tüm filtreler değişti'
                ]
            ]
        ];
        saveJson($vehiclesFile, $vehicles);
    } else {
        $vehicles = loadJson($vehiclesFile);
        if (!is_array($vehicles)) $vehicles = [];
    }

    if (!file_exists($financeFile)) {
        $finance = [
            'bills' => [
                [
                    'id' => 'bill_1',
                    'title' => 'Ev İnterneti',
                    'amount' => 499,
                    'due_day' => 13,
                    'category' => 'internet',
                    'paid_months' => [
                        date('Y-m') => [
                            'paid_by' => 'Deniz',
                            'paid_at' => date('Y-m-d')
                        ]
                    ]
                ],
                [
                    'id' => 'bill_2',
                    'title' => 'Doğalgaz Faturası',
                    'amount' => 650,
                    'due_day' => 18,
                    'category' => 'fatura',
                    'paid_months' => []
                ],
                [
                    'id' => 'bill_3',
                    'title' => 'Elektrik Faturası',
                    'amount' => 580,
                    'due_day' => 22,
                    'category' => 'fatura',
                    'paid_months' => []
                ],
                [
                    'id' => 'bill_4',
                    'title' => 'Su Faturası',
                    'amount' => 240,
                    'due_day' => 25,
                    'category' => 'fatura',
                    'paid_months' => []
                ],
                [
                    'id' => 'bill_5',
                    'title' => 'Apartman Merdiven Temizlik Aidatı',
                    'amount' => 300,
                    'due_day' => 5,
                    'category' => 'aidat',
                    'paid_months' => []
                ]
            ],
            'expenses' => [
                [
                    'id' => 'exp_1',
                    'title' => 'IKEA Montaj & Ev Alışverişi',
                    'amount' => 4500,
                    'category' => 'ev',
                    'paid_by' => 'Deniz',
                    'date' => date('Y-m-02')
                ],
                [
                    'id' => 'exp_2',
                    'title' => 'Haftalık Market & Kuruyemiş',
                    'amount' => 1850,
                    'category' => 'market',
                    'paid_by' => 'Ece',
                    'date' => date('Y-m-06')
                ]
            ]
        ];
        saveJson($financeFile, $finance);
    } else {
        $finance = loadJson($financeFile);
        if (!is_array($finance)) $finance = [];
        if (!isset($finance['bills'])) $finance['bills'] = [];
        if (!isset($finance['expenses'])) $finance['expenses'] = [];
    }

    if (!file_exists($warrantiesFile)) {
        $warranties = [
            [
                'id' => 'w_1',
                'title' => 'Mutfak Blender Seti',
                'vendor' => 'MediaMarkt',
                'purchase_date' => '2026-09-10',
                'warranty_months' => 24,
                'photo_url' => '',
                'notes' => '2 yıl resmi distribütör garantili',
                'created_by' => 'Ece',
                'created_at' => date('Y-m-d H:i')
            ],
            [
                'id' => 'w_2',
                'title' => 'Robot Süpürge',
                'vendor' => 'Yetkili Mağaza',
                'purchase_date' => '2026-09-12',
                'warranty_months' => 24,
                'photo_url' => '',
                'notes' => 'Kutu ve fatura saklanacak',
                'created_by' => 'Deniz',
                'created_at' => date('Y-m-d H:i')
            ]
        ];
        saveJson($warrantiesFile, $warranties);
    } else {
        $warranties = loadJson($warrantiesFile);
        if (!is_array($warranties)) $warranties = [];
    }

    $love = loadJson($loveFile);
    if (!is_array($love) || empty($love)) {
        $love = [
            'status' => 'idle',
            'sender_id' => null,
            'sender_name' => null,
            'sent_at' => null,
            'last_response' => null
        ];
    }

    $movies = loadJson($moviesFile);
    if (!is_array($movies)) $movies = [];
    $moviesDirty = false;
    foreach ($movies as &$mov) {
        if (empty($mov['tmdb_id'])) {
            $t = mb_strtolower($mov['title'] ?? '', 'UTF-8');
            if ($t === 'dünyalı' || $t === 'dunyali') {
                $mov['tmdb_id'] = 13363;
                $mov['original_title'] = 'The Man from Earth';
                $moviesDirty = true;
            }
        }
        // Puanı olan filmler her zaman izlenmiş kabul edilir
        $hasRatings = (isset($mov['ratings']['member1']) && $mov['ratings']['member1'] !== null) || (isset($mov['ratings']['member2']) && $mov['ratings']['member2'] !== null);
        if ($hasRatings && empty($mov['watched'])) {
            $mov['watched'] = true;
            if (empty($mov['watched_at'])) {
                $mov['watched_at'] = $mov['ratings']['member1_at'] ?? $mov['ratings']['member2_at'] ?? date('Y-m-d H:i');
            }
            if (empty($mov['watched_by'])) {
                $mov['watched_by'] = 'Birlikte';
            }
            $moviesDirty = true;
        }
    }
    unset($mov);
    if ($moviesDirty) {
        saveJson($moviesFile, $movies);
    }

    $health = loadJson($healthFile);
    if (!is_array($health) || !isset($health['weights'])) {
        $health = [
            'weights' => [],
            'targets' => [
                'member1' => 70.0,
                'member2' => 60.0
            ]
        ];
        saveJson($healthFile, $health);
    }

    // Mood verisi yükle
    $mood = loadJson($moodFile);
    if (!is_array($mood) || !isset($mood['entries'])) {
        $mood = ['entries' => []];
    }

    // Decisions verisi yükle
    $decisions = loadJson($decisionsFile);
    if (!is_array($decisions) || !isset($decisions['decisions'])) {
        $decisions = ['decisions' => []];
    }
    // Süresi dolmuş kararları temizle
    $decisionsCleaned = false;
    $now_ts = time();
    foreach ($decisions['decisions'] as $k => $dec) {
        if (!$dec['revealed'] && !empty($dec['expires_at']) && strtotime($dec['expires_at']) < $now_ts) {
            $decisions['decisions'][$k]['revealed'] = true;
            $decisionsCleaned = true;
        }
    }
    if ($decisionsCleaned) saveJson($decisionsFile, $decisions);

    // Rooms verisi yükle
    $rooms = loadJson($roomsFile);
    if (!is_array($rooms) || !isset($rooms['rooms']) || empty($rooms['rooms'])) {
        $rooms = ['rooms' => getDefaultRooms()];
        saveJson($roomsFile, $rooms);
    }

    // Hive verisi yükle
    $hive = loadJson($hiveFile);
    if (!is_array($hive) || !isset($hive['energy'])) {
        $hive = getDefaultHive();
        saveJson($hiveFile, $hive);
    } else {
        $today = date('Y-m-d');
        if (empty($hive['adventure']) || ($hive['adventure']['date'] ?? '') !== $today) {
            $pool = getAdventurePool();
            $adv = $pool[array_rand($pool)];
            $hive['adventure'] = [
                'date' => $today,
                'title' => $adv['title'],
                'description' => $adv['description'],
                'completed' => false,
                'completed_by' => null
            ];
            saveJson($hiveFile, $hive);
        }
    }

    // Shopping verisi yükle
    $shopping = loadJson($shoppingFile);
    if (!is_array($shopping) || !isset($shopping['items'])) {
        $shopping = getDefaultShopping();
        saveJson($shoppingFile, $shopping);
    }

    if ($incomingAction === 'tmdb_search') {
        $query = trim((string)($_GET['query'] ?? ''));
        if ($TMDB_API_KEY === '' || strlen($query) < 2) {
            echo json_encode(['success' => true, 'configured' => ($TMDB_API_KEY !== ''), 'results' => []], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $url = 'https://api.themoviedb.org/3/search/movie?api_key=' . rawurlencode($TMDB_API_KEY)
            . '&query=' . rawurlencode($query) . '&language=tr-TR';
        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 6);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
        $resp = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        $decoded = ($code === 200 && $resp) ? json_decode($resp, true) : null;
        echo json_encode([
            'success' => true,
            'configured' => true,
            'results' => is_array($decoded['results'] ?? null) ? array_slice($decoded['results'], 0, 6) : []
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    echo json_encode([
        'success' => true,
        'user' => $currentUser,
        'token' => createSessionToken($currentUser['id'], $clientIp),
        'config' => [
            'vapid_public_key' => VAPID_PUBLIC_KEY,
            'tmdb_enabled' => ($TMDB_API_KEY !== ''),
            'demo_mode' => $DEMO_MODE
        ],
        'tasks' => loadJson($tasksFile),
        'events' => loadJson($eventsFile),
        'finance' => $finance,
        'vehicles' => $vehicles,
        'warranties' => $warranties,
        'love' => $love,
        'movies' => $movies,
        'health' => $health,
        'mood' => $mood,
        'decisions' => $decisions,
        'rooms' => $rooms,
        'hive' => $hive,
        'shopping' => $shopping
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($method === 'POST') {
    $rawInput = file_get_contents('php://input');
    $input = json_decode($rawInput, true) ?? $_POST;
    $action = $input['action'] ?? '';

    // PIN Verification & Token Endpoint
    if ($action === 'verify_pin') {
        echo json_encode([
            'success' => true,
            'user' => $currentUser,
            'token' => createSessionToken($currentUser['id'], $clientIp),
            'config' => [
                'vapid_public_key' => VAPID_PUBLIC_KEY,
                'tmdb_enabled' => ($TMDB_API_KEY !== ''),
                'demo_mode' => $DEMO_MODE
            ],
            'message' => 'Giriş başarılı! 🐝'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
    
    // ABONELİK KAYDET (PUSH SUBSCRIPTION)
    if ($action === 'save_subscription') {
        $sub = $input['subscription'] ?? null;
        if (!$sub || empty($sub['endpoint']) || empty($sub['keys']['p256dh']) || empty($sub['keys']['auth'])) {
            echo json_encode(['success' => false, 'message' => 'Geçersiz abonelik verisi!'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $subs = file_exists($subscriptionsFile) ? json_decode(@file_get_contents($subscriptionsFile), true) : [];
        if (!is_array($subs)) $subs = [];

        $found = false;
        foreach ($subs as &$s) {
            if ($s['endpoint'] === $sub['endpoint']) {
                $s['user_id'] = $currentUser['id'];
                $s['user_name'] = $currentUser['name'];
                $s['keys'] = $sub['keys'];
                $s['updated_at'] = date('Y-m-d H:i');
                $found = true;
                break;
            }
        }
        if (!$found) {
            $subs[] = [
                'id' => uniqid('sub_'),
                'user_id' => $currentUser['id'],
                'user_name' => $currentUser['name'],
                'endpoint' => $sub['endpoint'],
                'keys' => $sub['keys'],
                'created_at' => date('Y-m-d H:i')
            ];
        }

        file_put_contents($subscriptionsFile, json_encode($subs, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        echo json_encode(['success' => true, 'message' => 'Bildirim aboneliği başarıyla kaydedildi! 🔔'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // TEST BİLDİRİMİ GÖNDER
    if ($action === 'send_test_push') {
        $subs = file_exists($subscriptionsFile) ? json_decode(@file_get_contents($subscriptionsFile), true) : [];
        if (!is_array($subs) || empty($subs)) {
            echo json_encode(['success' => false, 'message' => 'Kayıtlı bildirim cihazı bulunamadı.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $sentCount = 0;
        $payload = json_encode([
            'title' => '🐝 Çalışkan Arılar Test',
            'body' => "Tebrikler {$currentUser['name']}! Kilit ekranı bildirimleriniz başarıyla çalışıyor. 🔔",
            'url' => './'
        ], JSON_UNESCAPED_UNICODE);

        $results = [];
        $activeSubs = [];
        $changed = false;
        foreach ($subs as $s) {
            if (isset($s['user_id']) && $s['user_id'] === $currentUser['id']) {
                $res = WebPushEngine::send($s, $payload);
                $sentCount++;
                $results[] = [
                    'endpoint' => substr($s['endpoint'], 0, 40) . '...',
                    'result' => $res
                ];
                if ($res['code'] === 404 || $res['code'] === 410) {
                    $changed = true;
                } else {
                    $activeSubs[] = $s;
                }
            } else {
                $activeSubs[] = $s;
            }
        }

        if ($changed) {
            file_put_contents($subscriptionsFile, json_encode($activeSubs, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        }

        echo json_encode([
            'success' => true,
            'sent' => $sentCount,
            'details' => $results,
            'message' => 'Test bildirimi cihazınıza gönderildi! 🔔'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'verify_pin') {
        echo json_encode([
            'success' => true,
            'user' => $currentUser,
            'message' => "Hoş geldin {$currentUser['name']}! 🐝"
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // TASK ACTIONS
    if ($action === 'add') {
        $tasks = loadJson($tasksFile);
        $text = trim($input['text'] ?? '');
        $category = trim($input['category'] ?? 'market');
        if ($text === '') {
            echo json_encode(['success' => false, 'message' => 'Metin boş olamaz!'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $newTask = [
            'id' => uniqid('t_'),
            'text' => htmlspecialchars($text, ENT_QUOTES, 'UTF-8'),
            'category' => $category,
            'done' => false,
            'created_by' => [
                'id' => $currentUser['id'],
                'name' => $currentUser['name'],
                'avatar' => $currentUser['avatar']
            ],
            'created_at' => date('Y-m-d H:i'),
            'viewed_by' => [$currentUser['name']]
        ];
        array_unshift($tasks, $newTask);
        saveJson($tasksFile, $tasks);
        broadcastPushNotification("🐝 Yeni Görev: " . $currentUser['name'], $text, $currentUser['id']);
        echo json_encode(['success' => true, 'task' => $newTask, 'tasks' => $tasks], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'toggle') {
        $tasks = loadJson($tasksFile);
        $id = $input['id'] ?? '';
        $updatedTask = null;
        foreach ($tasks as &$t) {
            if ($t['id'] == $id) {
                $t['done'] = !$t['done'];
                if ($t['done']) {
                    $t['completed_by'] = [
                        'id' => $currentUser['id'],
                        'name' => $currentUser['name'],
                        'avatar' => $currentUser['avatar']
                    ];
                    $t['completed_at'] = date('Y-m-d H:i');
                } else {
                    unset($t['completed_by']);
                    unset($t['completed_at']);
                }
                if (!isset($t['viewed_by']) || !is_array($t['viewed_by'])) {
                    $t['viewed_by'] = [];
                }
                if (!in_array($currentUser['name'], $t['viewed_by'])) {
                    $t['viewed_by'][] = $currentUser['name'];
                }
                $updatedTask = $t;
                break;
            }
        }
        saveJson($tasksFile, $tasks);
        if ($updatedTask && !empty($updatedTask['done'])) { 
            broadcastPushNotification("✓ Görev Tamamlandı!", $currentUser['name'] . " tamamladı: " . $updatedTask['text'], $currentUser['id']);
            $h = loadJson($hiveFile);
            if (!is_array($h) || !isset($h['energy'])) $h = getDefaultHive();
            addHiveEnergy($h, 10, "‘" . $updatedTask['text'] . "’ görevini tamamladı ✨", $currentUser['name'], $currentUser['id']);
            saveJson($hiveFile, $h);
        }
        echo json_encode(['success' => true, 'task' => $updatedTask, 'tasks' => $tasks], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // Görevi Görüntüleme / Görüldü İşareti
    if ($action === 'view_task') {
        $tasks = loadJson($tasksFile);
        $id = $input['id'] ?? '';
        $viewedTask = null;
        $changed = false;
        foreach ($tasks as &$t) {
            if ($t['id'] == $id) {
                if (!isset($t['viewed_by']) || !is_array($t['viewed_by'])) {
                    $t['viewed_by'] = [];
                }
                if (!in_array($currentUser['name'], $t['viewed_by'])) {
                    $t['viewed_by'][] = $currentUser['name'];
                    $changed = true;
                }
                $viewedTask = $t;
                break;
            }
        }
        if ($changed) {
            saveJson($tasksFile, $tasks);
        }
        echo json_encode(['success' => true, 'task' => $viewedTask, 'tasks' => $tasks], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // Görevi Düzenle (Edit Task)
    if ($action === 'edit_task') {
        $tasks = loadJson($tasksFile);
        $id = $input['id'] ?? '';
        $text = trim($input['text'] ?? '');
        $category = trim($input['category'] ?? '');
        if ($text === '') {
            echo json_encode(['success' => false, 'message' => 'Görev metni boş olamaz!'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $updatedTask = null;
        foreach ($tasks as &$t) {
            if ($t['id'] == $id) {
                $t['text'] = htmlspecialchars($text, ENT_QUOTES, 'UTF-8');
                if ($category !== '') {
                    $t['category'] = $category;
                }
                $t['updated_at'] = date('Y-m-d H:i');
                $t['updated_by'] = [
                    'id' => $currentUser['id'],
                    'name' => $currentUser['name'],
                    'avatar' => $currentUser['avatar']
                ];
                $updatedTask = $t;
                break;
            }
        }
        if ($updatedTask) {
            saveJson($tasksFile, $tasks);
            echo json_encode(['success' => true, 'task' => $updatedTask, 'tasks' => $tasks], JSON_UNESCAPED_UNICODE);
        } else {
            echo json_encode(['success' => false, 'message' => 'Görev bulunamadı'], JSON_UNESCAPED_UNICODE);
        }
        exit;
    }

    if ($action === 'delete') {
        $tasks = loadJson($tasksFile);
        $id = $input['id'] ?? '';
        $tasks = array_values(array_filter($tasks, fn($t) => $t['id'] != $id));
        saveJson($tasksFile, $tasks);
        echo json_encode(['success' => true, 'tasks' => $tasks], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // EVENT ACTIONS
    if ($action === 'add_event' || $action === 'edit_event') {
        $events = loadJson($eventsFile);
        $id = trim($input['id'] ?? '');
        $title = trim($input['title'] ?? '');
        $date = trim($input['date'] ?? '');
        $time = trim($input['time'] ?? '09:00');
        $type = trim($input['type'] ?? 'plan');
        $recurring = trim($input['recurring'] ?? 'none');
        $notes = trim($input['notes'] ?? '');

        if ($title === '' || $date === '') {
            echo json_encode(['success' => false, 'message' => 'Başlık ve tarih zorunludur!'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $isUpdate = false;
        if ($id !== '') {
            foreach ($events as &$ev) {
                if (($ev['id'] ?? '') === $id) {
                    $ev['title'] = htmlspecialchars($title, ENT_QUOTES, 'UTF-8');
                    $ev['date'] = $date;
                    $ev['time'] = $time;
                    $ev['type'] = $type;
                    $ev['recurring'] = $recurring;
                    $ev['notes'] = htmlspecialchars($notes, ENT_QUOTES, 'UTF-8');
                    $ev['updated_at'] = date('Y-m-d H:i');
                    $ev['updated_by'] = $currentUser['name'];
                    $isUpdate = true;
                    break;
                }
            }
            unset($ev);
        }

        if (!$isUpdate) {
            $newEvent = [
                'id' => uniqid('e_'),
                'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
                'date' => $date,
                'time' => $time,
                'type' => $type,
                'recurring' => $recurring,
                'notes' => htmlspecialchars($notes, ENT_QUOTES, 'UTF-8'),
                'created_by' => [
                    'id' => $currentUser['id'],
                    'name' => $currentUser['name'],
                    'avatar' => $currentUser['avatar']
                ],
                'created_at' => date('Y-m-d H:i')
            ];
            $events[] = $newEvent;
            saveJson($eventsFile, $events);
            broadcastPushNotification("📅 Yeni Plan: " . $currentUser['name'], $title . (!empty($date) ? " ({$date})" : ''), $currentUser['id']);
            echo json_encode(['success' => true, 'event' => $newEvent, 'events' => $events], JSON_UNESCAPED_UNICODE);
            exit;
        } else {
            saveJson($eventsFile, $events);
            broadcastPushNotification("📅 Plan Güncellendi: " . $currentUser['name'], $title, $currentUser['id']);
            echo json_encode(['success' => true, 'events' => $events], JSON_UNESCAPED_UNICODE);
            exit;
        }
    }

    if ($action === 'delete_event') {
        $events = loadJson($eventsFile);
        $id = $input['id'] ?? '';
        $events = array_values(array_filter($events, fn($e) => $e['id'] != $id));
        saveJson($eventsFile, $events);
        echo json_encode(['success' => true, 'events' => $events], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // GÖRSEL / FATURA YÜKLEME (Base64 veya Multipart - Güvenli Doğrulama)
    if ($action === 'upload_image') {
        if (!is_dir($uploadsDir)) {
            @mkdir($uploadsDir, 0755, true);
        }
        $filename = 'garanti_' . uniqid() . '.webp';
        $targetPath = $uploadsDir . '/' . $filename;
        $allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        
        $saved = false;
        // Case A: Base64 dataURL
        if (!empty($input['image_data'])) {
            $data = $input['image_data'];
            if (preg_match('/^data:image\/(\w+);base64,/', $data)) {
                $data = substr($data, strpos($data, ',') + 1);
                $decoded = base64_decode($data);
                // Maksimum 10MB ve gerçek görsel (magic byte) kontrolü
                if ($decoded !== false && strlen($decoded) <= 10485760) {
                    $imgInfo = @getimagesizefromstring($decoded);
                    if ($imgInfo !== false && in_array($imgInfo['mime'], $allowedMimes, true)) {
                        file_put_contents($targetPath, $decoded);
                        $saved = true;
                    }
                }
            }
        }
        // Case B: Standard $_FILES
        elseif (!empty($_FILES['file']['tmp_name'])) {
            $tmp = $_FILES['file']['tmp_name'];
            if (is_uploaded_file($tmp) && filesize($tmp) <= 10485760) {
                $check = @getimagesize($tmp);
                if ($check !== false && in_array($check['mime'], $allowedMimes, true)) {
                    move_uploaded_file($tmp, $targetPath);
                    $saved = true;
                }
            }
        }
        
        if ($saved) {
            echo json_encode(['success' => true, 'url' => 'uploads/' . $filename], JSON_UNESCAPED_UNICODE);
        } else {
            echo json_encode(['success' => false, 'message' => 'Geçersiz veya desteklenmeyen görsel dosyası! (Maks 10MB JPG, PNG, WebP)'], JSON_UNESCAPED_UNICODE);
        }
        exit;
    }

    // FİNANS: HARCAMA EKLE
    if ($action === 'add_expense') {
        $finance = loadJson($financeFile);
        if (!isset($finance['expenses'])) $finance['expenses'] = [];
        $title = trim($input['title'] ?? '');
        $amount = floatval($input['amount'] ?? 0);
        $category = trim($input['category'] ?? 'genel');
        $paidBy = trim($input['paid_by'] ?? $currentUser['name']);
        $date = trim($input['date'] ?? date('Y-m-d'));

        if ($title === '' || $amount <= 0) {
            echo json_encode(['success' => false, 'message' => 'Başlık ve geçerli bir tutar girin!'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $newExp = [
            'id' => uniqid('exp_'),
            'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
            'amount' => $amount,
            'category' => $category,
            'paid_by' => $paidBy,
            'date' => $date,
            'created_at' => date('Y-m-d H:i')
        ];
        array_unshift($finance['expenses'], $newExp);
        saveJson($financeFile, $finance);
        echo json_encode(['success' => true, 'expense' => $newExp, 'finance' => $finance], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_expense') {
        $finance = loadJson($financeFile);
        $id = $input['id'] ?? '';
        if (isset($finance['expenses'])) {
            $finance['expenses'] = array_values(array_filter($finance['expenses'], fn($e) => $e['id'] != $id));
            saveJson($financeFile, $finance);
            broadcastPushNotification("💸 Harcama Silindi", $currentUser['name'] . " bir harcama kaydını sildi.", $currentUser['id']);
        }
        echo json_encode(['success' => true, 'finance' => $finance], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // FİNANS: AYLIK BÜTÇE HEDEFİ VE GELİR KAYDET
    if ($action === 'save_budget_settings') {
        $finance = loadJson($financeFile);
        $budgetTarget = floatval($input['budget_target'] ?? 0);
        $monthlyIncome = floatval($input['monthly_income'] ?? 0);

        if ($budgetTarget > 0) {
            $finance['budget_target'] = $budgetTarget;
        }
        if ($monthlyIncome >= 0) {
            $finance['monthly_income'] = $monthlyIncome;
        }
        saveJson($financeFile, $finance);
        broadcastPushNotification("🎯 Bütçe Hedefi Güncellendi", $currentUser['name'] . " aylık bütçe hedefini güncelledi.", $currentUser['id']);
        echo json_encode(['success' => true, 'finance' => $finance], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // FİNANS: FATURA ÖDENDİ / BEKLİYOR DEĞİŞTİR
    if ($action === 'toggle_bill') {
        $finance = loadJson($financeFile);
        $id = $input['id'] ?? '';
        $month = trim($input['month'] ?? date('Y-m'));
        if (isset($finance['bills'])) {
            foreach ($finance['bills'] as &$b) {
                if ($b['id'] == $id) {
                    if (!isset($b['paid_months']) || !is_array($b['paid_months'])) {
                        $b['paid_months'] = [];
                    }
                    if (isset($b['paid_months'][$month])) {
                        unset($b['paid_months'][$month]);
                    } else {
                        $b['paid_months'][$month] = [
                            'paid_by' => $currentUser['name'],
                            'paid_at' => date('Y-m-d H:i')
                        ];
                    }
                    break;
                }
            }
            saveJson($financeFile, $finance);
        broadcastPushNotification("📑 Fatura Durumu Güncellendi", $currentUser['name'] . " bir faturanın durumunu güncelledi.", $currentUser['id']);
        }
        echo json_encode(['success' => true, 'finance' => $finance], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'add_bill') {
        $finance = loadJson($financeFile);
        if (!isset($finance['bills'])) $finance['bills'] = [];
        $title = trim($input['title'] ?? '');
        $amount = floatval($input['amount'] ?? 0);
        $dueDay = intval($input['due_day'] ?? 15);
        $category = trim($input['category'] ?? 'fatura');

        if ($title === '') {
            echo json_encode(['success' => false, 'message' => 'Fatura adı zorunludur!'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $newBill = [
            'id' => uniqid('bill_'),
            'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
            'amount' => $amount,
            'due_day' => $dueDay,
            'category' => $category,
            'paid_months' => []
        ];
        $finance['bills'][] = $newBill;
        saveJson($financeFile, $finance);
        echo json_encode(['success' => true, 'bill' => $newBill, 'finance' => $finance], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_bill') {
        $finance = loadJson($financeFile);
        $id = $input['id'] ?? '';
        if (isset($finance['bills'])) {
            $finance['bills'] = array_values(array_filter($finance['bills'], fn($b) => $b['id'] != $id));
            saveJson($financeFile, $finance);
            broadcastPushNotification("📑 Fatura Silindi", $currentUser['name'] . " bir faturayı sildi.", $currentUser['id']);
        }
        echo json_encode(['success' => true, 'finance' => $finance], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // ARAÇ: BİLGİLERİ GÜNCELLE
    if ($action === 'update_vehicle') {
        $vehicles = loadJson($vehiclesFile);
        if (empty($vehicles)) $vehicles = [];
        $vehicles['plate'] = trim($input['plate'] ?? '34ABC123');
        $vehicles['brand'] = trim($input['brand'] ?? 'Örnek Araç');
        $vehicles['inspection_date'] = trim($input['inspection_date'] ?? '');
        $vehicles['insurance_date'] = trim($input['insurance_date'] ?? '');
        $vehicles['kasko_date'] = trim($input['kasko_date'] ?? '');
        $vehicles['current_km'] = intval($input['current_km'] ?? 0);
        $vehicles['next_oil_km'] = intval($input['next_oil_km'] ?? 0);
        $vehicles['notes'] = htmlspecialchars(trim($input['notes'] ?? ''), ENT_QUOTES, 'UTF-8');
        saveJson($vehiclesFile, $vehicles);
        echo json_encode(['success' => true, 'vehicles' => $vehicles], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // ARAÇ: BAKIM / MASRAF KAYDI EKLE
    if ($action === 'add_vehicle_log') {
        $vehicles = loadJson($vehiclesFile);
        if (!isset($vehicles['logs']) || !is_array($vehicles['logs'])) $vehicles['logs'] = [];
        $title = trim($input['title'] ?? '');
        $cost = floatval($input['cost'] ?? 0);
        $km = intval($input['km'] ?? 0);
        $date = trim($input['date'] ?? date('Y-m-d'));
        $notes = trim($input['notes'] ?? '');

        if ($title === '') {
            echo json_encode(['success' => false, 'message' => 'İşlem başlığı zorunludur!'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $newLog = [
            'id' => uniqid('vlog_'),
            'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
            'cost' => $cost,
            'km' => $km,
            'date' => $date,
            'done_by' => $currentUser['name'],
            'notes' => htmlspecialchars($notes, ENT_QUOTES, 'UTF-8')
        ];
        array_unshift($vehicles['logs'], $newLog);
        if ($km > ($vehicles['current_km'] ?? 0)) {
            $vehicles['current_km'] = $km;
        }
        saveJson($vehiclesFile, $vehicles);
        echo json_encode(['success' => true, 'log' => $newLog, 'vehicles' => $vehicles], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_vehicle_log') {
        $vehicles = loadJson($vehiclesFile);
        $id = $input['id'] ?? '';
        if (isset($vehicles['logs'])) {
            $vehicles['logs'] = array_values(array_filter($vehicles['logs'], fn($l) => $l['id'] != $id));
            saveJson($vehiclesFile, $vehicles);
        }
        echo json_encode(['success' => true, 'vehicles' => $vehicles], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // GARANTİ: EKLE
    if ($action === 'add_warranty') {
        $warranties = loadJson($warrantiesFile);
        $title = trim($input['title'] ?? '');
        $vendor = trim($input['vendor'] ?? '');
        $purchaseDate = trim($input['purchase_date'] ?? date('Y-m-d'));
        $months = intval($input['warranty_months'] ?? 24);
        $photoUrl = trim($input['photo_url'] ?? '');
        $notes = trim($input['notes'] ?? '');

        if ($title === '') {
            echo json_encode(['success' => false, 'message' => 'Ürün başlığı zorunludur!'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $newW = [
            'id' => uniqid('w_'),
            'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
            'vendor' => htmlspecialchars($vendor, ENT_QUOTES, 'UTF-8'),
            'purchase_date' => $purchaseDate,
            'warranty_months' => $months,
            'photo_url' => $photoUrl,
            'notes' => htmlspecialchars($notes, ENT_QUOTES, 'UTF-8'),
            'created_by' => $currentUser['name'],
            'created_at' => date('Y-m-d H:i')
        ];
        array_unshift($warranties, $newW);
        saveJson($warrantiesFile, $warranties);
        echo json_encode(['success' => true, 'warranty' => $newW, 'warranties' => $warranties], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_warranty') {
        $warranties = loadJson($warrantiesFile);
        $id = $input['id'] ?? '';
        $warranties = array_values(array_filter($warranties, fn($w) => $w['id'] != $id));
        saveJson($warrantiesFile, $warranties);
        echo json_encode(['success' => true, 'warranties' => $warranties], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // --- AŞK PİNG-PONG İŞLEMLERİ ---
    if ($action === 'send_love') {
        $love = loadJson($loveFile);
        if (!is_array($love)) $love = [];
        
        // Eğer zaten bekleyen bir aşk bildirimi varsa
        if (($love['status'] ?? 'idle') === 'pending') {
            echo json_encode([
                'success' => false, 
                'message' => 'Zaten bekleyen bir sevgi bildirimi var! Yanıt bekleniyor 💕', 
                'love' => $love
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $love = [
            'status' => 'pending',
            'sender_id' => $currentUser['id'],
            'sender_name' => $currentUser['name'],
            'sent_at' => date('Y-m-d H:i'),
            'last_response' => $love['last_response'] ?? null
        ];
        saveJson($loveFile, $love);

        // Eşe kilit ekranı bildirimi gönder
        broadcastPushNotification(
            "❤️ " . $currentUser['name'] . " Seni Çok Seviyor!",
            $currentUser['name'] . ": Aşkumu çok severim! 🥰",
            $currentUser['id'],
            './',
            ['type' => 'love']
        );

        echo json_encode(['success' => true, 'love' => $love], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'respond_love') {
        $love = loadJson($loveFile);
        if (!is_array($love)) $love = [];

        $senderName = $love['sender_name'] ?? 'Eşin';
        $emoji = trim($input['emoji'] ?? '💖');
        $customMsg = trim($input['message'] ?? 'Aşkuma aşuğum! 💕');
        if (mb_strlen($customMsg) > 100) $customMsg = mb_substr($customMsg, 0, 100);

        $love = [
            'status' => 'idle',
            'sender_id' => null,
            'sender_name' => null,
            'sent_at' => null,
            'last_response' => [
                'from_name' => $currentUser['name'],
                'to_name' => $senderName,
                'emoji' => $emoji,
                'message' => $customMsg,
                'responded_at' => date('Y-m-d H:i')
            ]
        ];
        saveJson($loveFile, $love);

        // Karşı tarafa seçilen ifadeyle bildirim gönder
        broadcastPushNotification(
            "{$emoji} " . $currentUser['name'] . " Yanıtladı!",
            $currentUser['name'] . ": " . $customMsg,
            $currentUser['id'],
            './',
            ['type' => 'love_response', 'emoji' => $emoji]
        );

        echo json_encode(['success' => true, 'love' => $love], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // DOĞRUDAN ÖZEL BİLDİRİM / DÜRTME GÖNDER
    if ($action === 'send_direct_nudge') {
        $title = trim($input['title'] ?? ('❤️ ' . $currentUser['name']));
        $body = trim($input['body'] ?? 'Merhaba, harika bir gün olsun! ✨');
        broadcastPushNotification($title, $body, $currentUser['id']);
        echo json_encode(['success' => true, 'message' => 'Bildirim başarıyla gönderildi! 💌'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // --- BİRLİKTE FİLM İZLEME LİSTESİ ---
    if ($action === 'add_movie') {
        $movies = loadJson($moviesFile);
        if (!is_array($movies)) $movies = [];
        $title = trim($input['title'] ?? '');
        $originalTitle = trim($input['original_title'] ?? '');
        $tmdbId = intval($input['tmdb_id'] ?? 0);
        $year = trim($input['year'] ?? '');
        $poster = trim($input['poster'] ?? '');
        $rating = trim($input['rating'] ?? '');
        $overview = trim($input['overview'] ?? '');

        if ($title === '') {
            echo json_encode(['success' => false, 'message' => 'Film adı zorunludur!'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $newMovie = [
            'id' => uniqid('mov_'),
            'tmdb_id' => $tmdbId ?: null,
            'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
            'original_title' => htmlspecialchars($originalTitle, ENT_QUOTES, 'UTF-8'),
            'year' => htmlspecialchars($year, ENT_QUOTES, 'UTF-8'),
            'poster' => $poster,
            'rating' => $rating,
            'overview' => htmlspecialchars($overview, ENT_QUOTES, 'UTF-8'),
            'watched' => false,
            'added_by' => $currentUser['name'],
            'added_at' => date('Y-m-d H:i')
        ];
        array_unshift($movies, $newMovie);
        saveJson($moviesFile, $movies);

        broadcastPushNotification(
            "🎬 Yeni Film Eklendi!",
            $currentUser['name'] . " listeye '" . $title . "' ekledi.",
            $currentUser['id']
        );

        echo json_encode(['success' => true, 'movie' => $newMovie, 'movies' => $movies], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'toggle_movie') {
        $movies = loadJson($moviesFile);
        if (!is_array($movies)) $movies = [];
        $id = $input['id'] ?? '';
        $wasWatched = false;
        $movieTitle = '';
        foreach ($movies as &$m) {
            if ($m['id'] === $id) {
                $m['watched'] = !($m['watched'] ?? false);
                $wasWatched = $m['watched'];
                $movieTitle = $m['title'] ?? 'Film';
                if ($m['watched']) {
                    $m['watched_at'] = date('Y-m-d H:i');
                    $m['watched_by'] = $currentUser['name'];
                    if (!isset($m['ratings']) || !is_array($m['ratings'])) {
                        $m['ratings'] = ['member1' => null, 'member2' => null];
                    }
                } else {
                    unset($m['watched_at']);
                    unset($m['watched_by']);
                    $m['ratings'] = ['member1' => null, 'member2' => null];
                }
                break;
            }
        }
        unset($m);
        saveJson($moviesFile, $movies);

        if ($wasWatched) {
            broadcastPushNotification(
                "🎬 Film Birlikte İzlendi!",
                $currentUser['name'] . " birlikte '{$movieTitle}' filmini izlediğinizi işaretledi. Haydi puan verin! 🍿",
                $currentUser['id']
            );
        }

        echo json_encode(['success' => true, 'movies' => $movies], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'rate_movie') {
        $movies = loadJson($moviesFile);
        if (!is_array($movies)) $movies = [];
        $id = $input['id'] ?? '';
        $userKey = trim($input['user'] ?? $currentUser['id']);
        if (!in_array($userKey, ['member1', 'member2'])) {
            $userKey = $currentUser['id'];
        }

        $rawScore = $input['score'] ?? null;
        $score = null;
        if ($rawScore !== null && $rawScore !== '') {
            $score = round(floatval($rawScore), 1);
            if ($score < 1) $score = 1;
            if ($score > 10) $score = 10;
        }

        $movieTitle = '';
        foreach ($movies as &$m) {
            if ($m['id'] === $id) {
                if (!isset($m['ratings']) || !is_array($m['ratings'])) {
                    $m['ratings'] = ['member1' => null, 'member2' => null];
                }
                $m['ratings'][$userKey] = $score;
                $m['ratings'][$userKey . '_at'] = ($score !== null) ? date('Y-m-d H:i') : null;
                // Puan verildiğinde kesinlikle izlendi olarak kaydet
                if ($score !== null) {
                    $m['watched'] = true;
                    if (empty($m['watched_at'])) $m['watched_at'] = date('Y-m-d H:i');
                    if (empty($m['watched_by'])) $m['watched_by'] = $currentUser['name'];
                }
                $movieTitle = $m['title'] ?? 'Film';
                break;
            }
        }
        unset($m);
        saveJson($moviesFile, $movies);

        if ($score !== null) {
            $raterName = ($userKey === 'member1') ? 'Deniz' : 'Ece';
            broadcastPushNotification(
                "⭐ Film Puanlandı!",
                "{$raterName}, '{$movieTitle}' filmine {$score}/10 puan verdi 🍿",
                $currentUser['id']
            );
        }

        echo json_encode(['success' => true, 'movies' => $movies], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_movie') {
        $movies = loadJson($moviesFile);
        if (!is_array($movies)) $movies = [];
        $id = $input['id'] ?? '';
        $movies = array_values(array_filter($movies, fn($m) => $m['id'] !== $id));
        saveJson($moviesFile, $movies);
        echo json_encode(['success' => true, 'movies' => $movies], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'reorder_movies') {
        $movies = loadJson($moviesFile);
        if (!is_array($movies)) $movies = [];
        $orderedIds = $input['ordered_ids'] ?? [];

        if (is_array($orderedIds) && !empty($orderedIds)) {
            $map = [];
            foreach ($movies as $m) {
                $map[$m['id']] = $m;
            }
            $newMovies = [];
            foreach ($orderedIds as $id) {
                if (isset($map[$id])) {
                    $newMovies[] = $map[$id];
                    unset($map[$id]);
                }
            }
            // Kalan filmleri (ör. izlenmiş olanlar) listenin sonuna koru
            foreach ($map as $remaining) {
                $newMovies[] = $remaining;
            }
            $movies = $newMovies;
            saveJson($moviesFile, $movies);
        }

        echo json_encode(['success' => true, 'movies' => $movies], JSON_UNESCAPED_UNICODE);
        exit;
    }
    // --- TARTI & KİLO TAKİBİ ---
    if ($action === 'add_weight') {
        $targetUserId = trim($input['user_id'] ?? $currentUser['id']);
        if (!in_array($targetUserId, ['member1', 'member2'])) $targetUserId = $currentUser['id'];
        $targetUserName = ($targetUserId === 'member1') ? 'Deniz' : 'Ece';
        $weightRaw = trim($input['weight'] ?? '0');
        $weight = (float)str_replace(',', '.', $weightRaw);
        $date = trim($input['date'] ?? date('Y-m-d'));
        $time = trim($input['time'] ?? date('H:i'));
        $note = trim($input['note'] ?? '');

        if ($weight < 30 || $weight > 250) {
            echo json_encode(['success' => false, 'message' => 'Geçerli bir kilo giriniz (30 - 250 kg)'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $health = loadJson($healthFile);
        if (!is_array($health)) $health = [];
        if (!isset($health['weights'])) $health['weights'] = [];
        if (!isset($health['targets'])) $health['targets'] = ['member1' => 70.0, 'member2' => 60.0];

        $newEntry = [
            'id' => uniqid('w_'),
            'user_id' => $targetUserId,
            'user_name' => $targetUserName,
            'weight' => round($weight, 2),
            'date' => $date ?: date('Y-m-d'),
            'time' => $time ?: date('H:i'),
            'note' => $note
        ];
        array_unshift($health['weights'], $newEntry);
        saveJson($healthFile, $health);

        // Eşe bildirim gönder
        broadcastPushNotification(
            "🏃 Fit Çift: {$targetUserName} Kilo Girdi!",
            "Yeni kilo: {$weight} kg. Hedefe doğru emin adımlarla! 💪",
            $currentUser['id']
        );

        echo json_encode(['success' => true, 'health' => $health], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_weight') {
        $id = $input['id'] ?? '';
        $health = loadJson($healthFile);
        if (!is_array($health)) $health = [];
        if (!isset($health['weights'])) $health['weights'] = [];
        $health['weights'] = array_values(array_filter($health['weights'], fn($w) => $w['id'] !== $id));
        saveJson($healthFile, $health);
        echo json_encode(['success' => true, 'health' => $health], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'set_target_weight') {
        $targetUserId = trim($input['user_id'] ?? $currentUser['id']);
        if (!in_array($targetUserId, ['member1', 'member2'])) $targetUserId = $currentUser['id'];
        $targetWeight = (float)str_replace(',', '.', trim($input['target_weight'] ?? '0'));
        if ($targetWeight < 30 || $targetWeight > 250) {
            echo json_encode(['success' => false, 'message' => 'Geçerli bir hedef kilo giriniz (30 - 250 kg).'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $health = loadJson($healthFile);
        if (!is_array($health)) $health = [];
        if (!isset($health['targets'])) $health['targets'] = ['member1' => 70.0, 'member2' => 60.0];
        $health['targets'][$targetUserId] = round($targetWeight, 1);
        saveJson($healthFile, $health);
        echo json_encode(['success' => true, 'health' => $health], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // ── MOOD PULSE ────────────────────────────────────────────────────────────
    if ($action === 'add_mood') {
        $emoji = trim($input['emoji'] ?? '');
        $note = substr(trim($input['note'] ?? ''), 0, 200);
        $validEmojis = [
            '😊', '🙂', '😐', '😔', '😤',
            '🤒', '🤧', '🤕', '🤢', '🥱', '😴',
            '🥰', '🥳', '🤩', '🥺', '🤯', '🫠',
            '😎', '😇', '☕', '🥶', '🥵', '😭'
        ];
        if (!in_array($emoji, $validEmojis)) {
            echo json_encode(['success' => false, 'message' => 'Geçerli bir emoji seçin!'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $mood = loadJson($moodFile);
        if (!is_array($mood) || !isset($mood['entries'])) $mood = ['entries' => []];
        $today = date('Y-m-d');
        // Günde 1 giriş: varsa güncelle
        $found = false;
        foreach ($mood['entries'] as &$entry) {
            if ($entry['user_id'] === $currentUser['id'] && $entry['date'] === $today) {
                $entry['emoji'] = $emoji;
                $entry['note'] = $note;
                $entry['updated_at'] = date('Y-m-d H:i');
                $found = true;
                break;
            }
        }
        unset($entry);
        if (!$found) {
            $mood['entries'][] = [
                'id' => uniqid('mood_'),
                'user_id' => $currentUser['id'],
                'user_name' => $currentUser['name'],
                'emoji' => $emoji,
                'label' => $emoji,
                'date' => $today,
                'note' => $note,
                'created_at' => date('Y-m-d H:i')
            ];
        }
        // Son 60 günün girişlerini tut
        $cutoff = date('Y-m-d', strtotime('-60 days'));
        $mood['entries'] = array_values(array_filter($mood['entries'], fn($e) => ($e['date'] ?? '') >= $cutoff));
        saveJson($moodFile, $mood);
        echo json_encode(['success' => true, 'mood' => $mood], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // ── KARAR JURiSi ──────────────────────────────────────────────────────────
    if ($action === 'create_decision') {
        $question = substr(trim($input['question'] ?? ''), 0, 300);
        $options = $input['options'] ?? [];
        if (empty($question) || count($options) < 2 || count($options) > 4) {
            echo json_encode(['success' => false, 'message' => 'Soru ve 2-4 seçenek zorunlu!'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $options = array_values(array_map(fn($o) => substr(trim($o), 0, 100), $options));
        $decisions = loadJson($decisionsFile);
        if (!is_array($decisions) || !isset($decisions['decisions'])) $decisions = ['decisions' => []];
        $newDec = [
            'id' => uniqid('dec_'),
            'question' => $question,
            'options' => $options,
            'votes' => ['member1' => null, 'member2' => null],
            'revealed' => false,
            'created_by' => $currentUser['id'],
            'created_at' => date('Y-m-d H:i'),
            'expires_at' => date('Y-m-d H:i', strtotime('+24 hours'))
        ];
        $decisions['decisions'][] = $newDec;
        saveJson($decisionsFile, $decisions);
        broadcastPushNotification('🗳️ Yeni Karar Sorusu!', $currentUser['name'] . ': ' . $question, $currentUser['id']);
        echo json_encode(['success' => true, 'decisions' => $decisions], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'vote_decision') {
        $decId = trim($input['decision_id'] ?? '');
        $vote = (int)($input['vote_index'] ?? -1);
        $decisions = loadJson($decisionsFile);
        if (!is_array($decisions) || !isset($decisions['decisions'])) {
            echo json_encode(['success' => false, 'message' => 'Kararlar bulunamadi!'], JSON_UNESCAPED_UNICODE); exit;
        }
        $found = false;
        foreach ($decisions['decisions'] as &$dec) {
            if ($dec['id'] === $decId) {
                if ($dec['revealed']) {
                    echo json_encode(['success' => false, 'message' => 'Bu karar zaten aciklandi!'], JSON_UNESCAPED_UNICODE); exit;
                }
                if ($vote < 0 || $vote >= count($dec['options'])) {
                    echo json_encode(['success' => false, 'message' => 'Gecersiz secim!'], JSON_UNESCAPED_UNICODE); exit;
                }
                $dec['votes'][$currentUser['id']] = $vote;
                // Iki oy da geldi mi?
                if ($dec['votes']['member1'] !== null && $dec['votes']['member2'] !== null) {
                    $dec['revealed'] = true;
                    broadcastPushNotification('🎉 Karar Aciklandi!', $dec['question'] . ' - Oylar belli oldu!');
                }
                $found = true;
                break;
            }
        }
        unset($dec);
        if (!$found) {
            echo json_encode(['success' => false, 'message' => 'Karar bulunamadi!'], JSON_UNESCAPED_UNICODE); exit;
        }
        saveJson($decisionsFile, $decisions);
        echo json_encode(['success' => true, 'decisions' => $decisions], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_decision') {
        $decId = trim($input['decision_id'] ?? '');
        $decisions = loadJson($decisionsFile);
        if (!is_array($decisions) || !isset($decisions['decisions'])) {
            echo json_encode(['success' => false, 'message' => 'Kararlar bulunamadi!'], JSON_UNESCAPED_UNICODE); exit;
        }
        $decisions['decisions'] = array_values(array_filter($decisions['decisions'], fn($d) => $d['id'] !== $decId));
        saveJson($decisionsFile, $decisions);
        echo json_encode(['success' => true, 'decisions' => $decisions], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // ── EV DÜZENİ & ODA TEMİZLİK AKSİYONLARI ──────────────────────────────
    if ($action === 'clean_room') {
        $roomId = trim($input['room_id'] ?? '');
        $rooms = loadJson($roomsFile);
        if (!is_array($rooms) || !isset($rooms['rooms']) || empty($rooms['rooms'])) {
            $rooms = ['rooms' => getDefaultRooms()];
        }
        $found = false;
        $roomName = '';
        foreach ($rooms['rooms'] as &$r) {
            if ($r['id'] === $roomId) {
                $r['last_cleaned_at'] = date('Y-m-d H:i');
                $r['last_cleaned_by'] = [
                    'id' => $currentUser['id'],
                    'name' => $currentUser['name'],
                    'avatar' => $currentUser['avatar']
                ];
                if (!isset($r['history']) || !is_array($r['history'])) $r['history'] = [];
                array_unshift($r['history'], [
                    'date' => date('Y-m-d H:i'),
                    'by' => $currentUser['name']
                ]);
                $r['history'] = array_slice($r['history'], 0, 10);
                $found = true;
                $roomName = $r['name'];
                break;
            }
        }
        unset($r);
        if (!$found) {
            echo json_encode(['success' => false, 'message' => 'Oda bulunamadı!'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        saveJson($roomsFile, $rooms);
        broadcastPushNotification("✨ Oda Temizlendi!", "{$currentUser['name']} {$roomName} odasını temizledi! 🧼", $currentUser['id']);
        $h = loadJson($hiveFile);
        if (!is_array($h) || !isset($h['energy'])) $h = getDefaultHive();
        addHiveEnergy($h, 15, "{$roomName} odasını pırıl pırıl temizledi 🧼", $currentUser['name'], $currentUser['id']);
        saveJson($hiveFile, $h);
        echo json_encode(['success' => true, 'rooms' => $rooms], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'update_room_period') {
        $roomId = trim($input['room_id'] ?? '');
        $period = (int)($input['period_days'] ?? 0);
        if ($period < 1 || $period > 60) {
            echo json_encode(['success' => false, 'message' => 'Döngü 1-60 gün arasında olmalıdır!'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $rooms = loadJson($roomsFile);
        if (!is_array($rooms) || !isset($rooms['rooms'])) {
            $rooms = ['rooms' => getDefaultRooms()];
        }
        $found = false;
        foreach ($rooms['rooms'] as &$r) {
            if ($r['id'] === $roomId) {
                $r['period_days'] = $period;
                $found = true;
                break;
            }
        }
        unset($r);
        if (!$found) {
            echo json_encode(['success' => false, 'message' => 'Oda bulunamadı!'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        saveJson($roomsFile, $rooms);
        echo json_encode(['success' => true, 'rooms' => $rooms], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // ── KOVAN & OYUNLAŞTIRMA & MİKRO-FARK ETME AKSİYONLARI ───────────────
    if ($action === 'react_kudos') {
        $kudosId = trim($input['kudos_id'] ?? '');
        $emoji = trim($input['emoji'] ?? '💛');
        $hive = loadJson($hiveFile);
        if (!is_array($hive) || !isset($hive['energy'])) $hive = getDefaultHive();
        
        $actorName = '';
        $actionDesc = '';
        $actorId = '';
        if (isset($hive['recent_kudos']) && is_array($hive['recent_kudos'])) {
            foreach ($hive['recent_kudos'] as &$kd) {
                if ($kd['id'] === $kudosId) {
                    if (!isset($kd['reactions']) || !is_array($kd['reactions'])) $kd['reactions'] = [];
                    $kd['reactions'][] = [
                        'by' => $currentUser['name'],
                        'by_id' => $currentUser['id'],
                        'emoji' => $emoji,
                        'at' => date('Y-m-d H:i')
                    ];
                    $actorName = $kd['actor'] ?? '';
                    $actorId = $kd['actor_id'] ?? '';
                    $actionDesc = $kd['action'] ?? '';
                    break;
                }
            }
            unset($kd);
            saveJson($hiveFile, $hive);
        }

        if ($actorId && $actorId !== $currentUser['id']) {
            broadcastPushNotification(
                "{$emoji} {$currentUser['name']} sana sevgi gönderdi!",
                "{$actionDesc} için teşekkür etti ✨",
                $currentUser['id'],
                './',
                ['type' => 'kudos', 'emoji' => $emoji]
            );
        }

        echo json_encode(['success' => true, 'hive' => $hive], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'redeem_coupon') {
        $couponId = trim($input['coupon_id'] ?? '');
        $hive = loadJson($hiveFile);
        if (!is_array($hive) || !isset($hive['energy'])) $hive = getDefaultHive();

        $couponTitle = '';
        if (isset($hive['coupons']) && is_array($hive['coupons'])) {
            foreach ($hive['coupons'] as &$c) {
                if ($c['id'] === $couponId) {
                    $c['used'] = true;
                    $c['used_by'] = $currentUser['name'];
                    $c['used_at'] = date('Y-m-d H:i');
                    $couponTitle = $c['title'];
                    break;
                }
            }
            unset($c);
            saveJson($hiveFile, $hive);
        }

        if ($couponTitle) {
            broadcastPushNotification(
                "🎁 Kupon Kullanıldı!",
                "{$currentUser['name']}, '{$couponTitle}' kuponunu kullandı!",
                $currentUser['id']
            );
        }

        echo json_encode(['success' => true, 'hive' => $hive], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'add_coupon') {
        $title = trim($input['title'] ?? '');
        $desc = trim($input['description'] ?? '');
        if ($title === '') {
            echo json_encode(['success' => false, 'message' => 'Kupon başlığı boş olamaz!'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $hive = loadJson($hiveFile);
        if (!is_array($hive) || !isset($hive['energy'])) $hive = getDefaultHive();
        if (!isset($hive['coupons']) || !is_array($hive['coupons'])) $hive['coupons'] = [];

        $newC = [
            'id' => uniqid('coup_'),
            'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
            'description' => htmlspecialchars($desc, ENT_QUOTES, 'UTF-8'),
            'unlocked_at' => date('Y-m-d H:i'),
            'used' => false,
            'custom' => true
        ];
        array_unshift($hive['coupons'], $newC);
        saveJson($hiveFile, $hive);

        broadcastPushNotification("✨ Yeni Kupon Eklendi!", "{$currentUser['name']} '{$title}' kuponunu sandığa ekledi 🎁", $currentUser['id']);
        echo json_encode(['success' => true, 'hive' => $hive], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'spin_adventure') {
        $hive = loadJson($hiveFile);
        if (!is_array($hive) || !isset($hive['energy'])) $hive = getDefaultHive();

        $pool = getAdventurePool();
        $currentTitle = $hive['adventure']['title'] ?? '';
        $filtered = array_values(array_filter($pool, fn($a) => $a['title'] !== $currentTitle));
        $pick = !empty($filtered) ? $filtered[array_rand($filtered)] : $pool[array_rand($pool)];

        $hive['adventure'] = [
            'date' => date('Y-m-d'),
            'title' => $pick['title'],
            'description' => $pick['description'],
            'completed' => false,
            'completed_by' => null
        ];
        saveJson($hiveFile, $hive);

        echo json_encode(['success' => true, 'hive' => $hive], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'complete_adventure') {
        $hive = loadJson($hiveFile);
        if (!is_array($hive) || !isset($hive['energy'])) $hive = getDefaultHive();

        if (!empty($hive['adventure']) && empty($hive['adventure']['completed'])) {
            $hive['adventure']['completed'] = true;
            $hive['adventure']['completed_by'] = $currentUser['name'];
            $hive['adventure']['completed_at'] = date('Y-m-d H:i');
            addHiveEnergy($hive, 25, "Günün Arı Macerasını tamamladı 🎲", $currentUser['name'], $currentUser['id']);
            saveJson($hiveFile, $hive);

            broadcastPushNotification(
                "🎉 Günün Macerası Tamamlandı!",
                "{$currentUser['name']} Arı Macerasını tamamladı! Kovan +25 Enerji kazandı 🐝",
                $currentUser['id']
            );
        }

        echo json_encode(['success' => true, 'hive' => $hive], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // ── CANLI ORTAK MARKET & ALIŞVERİŞ AKSİYONLARI ────────────────────────
    if ($action === 'add_shopping_item') {
        $text = trim($input['text'] ?? '');
        $category = trim($input['category'] ?? 'diger');
        if ($text === '') {
            echo json_encode(['success' => false, 'message' => 'Ürün adı boş olamaz!'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $shopping = loadJson($shoppingFile);
        if (!is_array($shopping) || !isset($shopping['items'])) $shopping = getDefaultShopping();

        $newItem = [
            'id' => uniqid('shop_'),
            'text' => htmlspecialchars($text, ENT_QUOTES, 'UTF-8'),
            'category' => $category,
            'added_by' => $currentUser['name'],
            'added_at' => date('Y-m-d H:i'),
            'done' => false
        ];
        array_unshift($shopping['items'], $newItem);
        saveJson($shoppingFile, $shopping);

        echo json_encode(['success' => true, 'shopping' => $shopping], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'toggle_shopping_item') {
        $id = trim($input['id'] ?? '');
        $shopping = loadJson($shoppingFile);
        if (!is_array($shopping) || !isset($shopping['items'])) $shopping = getDefaultShopping();

        $itemText = '';
        $isDone = false;
        foreach ($shopping['items'] as &$it) {
            if ($it['id'] === $id) {
                $it['done'] = !$it['done'];
                $isDone = $it['done'];
                $itemText = $it['text'];
                if ($it['done']) {
                    $it['completed_by'] = $currentUser['name'];
                    $it['completed_at'] = date('Y-m-d H:i');
                } else {
                    unset($it['completed_by'], $it['completed_at']);
                }
                break;
            }
        }
        unset($it);
        saveJson($shoppingFile, $shopping);

        if ($isDone) {
            $h = loadJson($hiveFile);
            if (!is_array($h) || !isset($h['energy'])) $h = getDefaultHive();
            addHiveEnergy($h, 2, "Marketten '{$itemText}' aldı 🛒", $currentUser['name'], $currentUser['id']);
            saveJson($hiveFile, $h);
        }

        echo json_encode(['success' => true, 'shopping' => $shopping], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_shopping_item') {
        $id = trim($input['id'] ?? '');
        $shopping = loadJson($shoppingFile);
        if (!is_array($shopping) || !isset($shopping['items'])) $shopping = getDefaultShopping();

        $shopping['items'] = array_values(array_filter($shopping['items'], fn($it) => $it['id'] !== $id));
        saveJson($shoppingFile, $shopping);

        echo json_encode(['success' => true, 'shopping' => $shopping], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'clear_completed_shopping') {
        $shopping = loadJson($shoppingFile);
        if (!is_array($shopping) || !isset($shopping['items'])) $shopping = getDefaultShopping();

        $shopping['items'] = array_values(array_filter($shopping['items'], fn($it) => empty($it['done'])));
        saveJson($shoppingFile, $shopping);

        echo json_encode(['success' => true, 'shopping' => $shopping], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'notify_in_market') {
        broadcastPushNotification(
            "🛒 {$currentUser['name']} Şu An Markette!",
            "Ev için eksik bir şey varsa hemen listeye ekle veya haber ver!",
            $currentUser['id']
        );
        echo json_encode(['success' => true, 'message' => 'Markette olduğunuz eşinize bildirildi! 🛒'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // ── HIZLI HARCAMA (3 DOKUNUŞ) ─────────────────────────────────────────
    if ($action === 'quick_expense') {
        $amountRaw = trim($input['amount'] ?? '0');
        $amount = (float)str_replace(',', '.', $amountRaw);
        if ($amount <= 0) {
            echo json_encode(['success' => false, 'message' => 'Geçerli bir tutar giriniz!'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $category = trim($input['category'] ?? 'market');
        $payer = trim($input['payer'] ?? $currentUser['name']);
        if ($payer === 'member1') $payer = 'Deniz';
        if ($payer === 'member2') $payer = 'Ece';
        $title = trim($input['title'] ?? '');
        if ($title === '') {
            $catNames = [
                'market' => 'Hızlı Market',
                'yemek' => 'Dışarıda Yemek',
                'yakit' => 'Yakıt / Ulaşım',
                'araba' => 'Araç / Yakıt (34ABC123)',
                'ev' => 'Ev & Yaşam',
                'fatura' => 'Hızlı Fatura',
                'alisveris' => 'Giyim / Alışveriş',
                'medikal' => 'Sağlık & Eczane',
                'keyif' => 'Keyif & Kahve',
                'borc' => 'Borç / Kart Taksiti',
                'gelir' => 'Gelir / Ek Kazanç',
                'pazaryeri' => 'Pazaryeri (Trendyol/Hepsiburada)',
                'kredikarti' => 'Kredi Kartı Ödemesi',
                'ozel' => 'Özel Harcama'
            ];
            $title = $catNames[$category] ?? 'Hızlı Harcama';
        }

        $finance = loadJson($financeFile);
        if (!is_array($finance)) $finance = ['bills' => [], 'expenses' => []];
        if (!isset($finance['expenses']) || !is_array($finance['expenses'])) $finance['expenses'] = [];

        $newExp = [
            'id' => uniqid('exp_'),
            'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
            'amount' => $amount,
            'category' => $category,
            'paid_by' => $payer,
            'payer' => $payer,
            'date' => date('Y-m-d'),
            'created_at' => date('Y-m-d H:i')
        ];
        array_unshift($finance['expenses'], $newExp);
        saveJson($financeFile, $finance);

        $h = loadJson($hiveFile);
        if (!is_array($h) || !isset($h['energy'])) $h = getDefaultHive();
        addHiveEnergy($h, 5, "Harcama kaydetti: {$amount} ₺ 💳", $currentUser['name'], $currentUser['id']);
        saveJson($hiveFile, $h);

        broadcastPushNotification(
            "💳 Harcama Eklendi",
            "{$payer}: {$title} ({$amount} ₺)",
            $currentUser['id']
        );

        echo json_encode(['success' => true, 'finance' => $finance, 'hive' => $h], JSON_UNESCAPED_UNICODE);
        exit;
    }

    echo json_encode(['success' => false, 'message' => 'Geçersiz işlem!'], JSON_UNESCAPED_UNICODE);
    exit;
}
