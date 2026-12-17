<?php

declare(strict_types=1);

function getAppSecrets(): array
{
    static $secrets = null;
    if (is_array($secrets)) {
        return $secrets;
    }

    $secretsPath = __DIR__ . DIRECTORY_SEPARATOR . 'secrets.php';
    $loaded = is_file($secretsPath) ? require $secretsPath : [];
    $secrets = is_array($loaded) ? $loaded : [];

    return $secrets;
}

function getSecret(string $key, mixed $default = ''): mixed
{
    $envMap = [
        'db_host' => 'DB_HOST',
        'db_port' => 'DB_PORT',
        'db_name' => 'DB_NAME',
        'db_user' => 'DB_USER',
        'db_pass' => 'DB_PASS',
        'smtp_host' => 'SMTP_HOST',
        'smtp_port' => 'SMTP_PORT',
        'smtp_username' => 'SMTP_USERNAME',
        'smtp_app_password' => 'SMTP_APP_PASSWORD',
        'smtp_from_name' => 'SMTP_FROM_NAME',
        'google_client_id' => 'GOOGLE_CLIENT_ID',
    ];

    if (isset($envMap[$key])) {
        $envVal = getenv($envMap[$key]);
        if ($envVal !== false && $envVal !== '') {
            return $envVal;
        }
    }

    $secrets = getAppSecrets();
    return array_key_exists($key, $secrets) ? $secrets[$key] : $default;
}

function isHttpsRequest(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') {
        return true;
    }
    if (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443) {
        return true;
    }
    $forwardedProto = strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''));
    return $forwardedProto === 'https';
}

if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');

    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'secure' => isHttpsRequest(),
        'samesite' => 'Lax',
    ]);
    session_start();
}

$requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigins = getSecret('allowed_origins', []);
$isLocalhostOrigin = (bool) preg_match('/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/', $requestOrigin);
$isConfiguredOrigin = is_array($allowedOrigins) && in_array($requestOrigin, $allowedOrigins, true);

if ($requestOrigin !== '' && ($isLocalhostOrigin || $isConfiguredOrigin)) {
    header("Access-Control-Allow-Origin: {$requestOrigin}");
    header('Access-Control-Allow-Credentials: true');
    header('Vary: Origin');
}

header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-CSRF-Token');
header('Content-Type: application/json; charset=utf-8');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function getCsrfToken(): string
{
    if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function rotateCsrfToken(): string
{
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf_token'];
}

function requireCsrfToken(): void
{
    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    if (!in_array($method, ['POST', 'PATCH', 'PUT', 'DELETE'], true)) {
        return;
    }

    $provided = trim((string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''));
    $expected = getCsrfToken();

    if ($provided === '' || !hash_equals($expected, $provided)) {
        sendJson([
            'error' => 'Invalid or missing security token (CSRF). Please refresh the page and try again.',
        ], 403);
    }
}

$dbHost = (string) getSecret('db_host', '127.0.0.1');
$dbPort = (string) getSecret('db_port', '3306');
$dbName = (string) getSecret('db_name', 'food_express_db');
$dbUser = (string) getSecret('db_user', 'root');
$dbPass = (string) getSecret('db_pass', '');

function getDbConnection(): PDO
{
    global $dbHost, $dbPort, $dbName, $dbUser, $dbPass;

    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = "mysql:host={$dbHost};port={$dbPort};dbname={$dbName};charset=utf8mb4";
    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    $pdo = new PDO($dsn, $dbUser, $dbPass, $options);
    return $pdo;
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }

    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function sendJson(mixed $data, int $statusCode = 200): void
{
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

requireCsrfToken();

function enrichUserContext(PDO $pdo, array $user): array
{
    $role = (string) ($user['role'] ?? 'customer');
    $userId = (int) ($user['user_id'] ?? 0);

    if ($role === 'restaurant' && $userId > 0) {
        $stmt = $pdo->prepare(
            'SELECT restaurant_id, name, cuisine, area_name, approval_status
             FROM restaurants
             WHERE owner_id = :owner_id
             ORDER BY restaurant_id ASC
             LIMIT 1'
        );
        $stmt->execute(['owner_id' => $userId]);
        $res = $stmt->fetch();
        if ($res) {
            $user['restaurant_id'] = (int) $res['restaurant_id'];
            $user['restaurant_name'] = $res['name'];
            $user['restaurant_approval_status'] = $res['approval_status'];
        }
    }

    if ($role === 'rider' && $userId > 0) {
        $stmt = $pdo->prepare(
            'SELECT rider_id, zone, vehicle_info, rating, is_online, approval_status
             FROM riders
             WHERE user_id = :user_id
             ORDER BY rider_id ASC
             LIMIT 1'
        );
        $stmt->execute(['user_id' => $userId]);
        $rider = $stmt->fetch();
        if ($rider) {
            $user['rider_id'] = (int) $rider['rider_id'];
            $user['zone'] = $rider['zone'];
            $user['vehicle_info'] = $rider['vehicle_info'];
            $user['rating'] = (float) $rider['rating'];
            $user['is_online'] = (int) $rider['is_online'];
            $user['rider_approval_status'] = $rider['approval_status'];
        }
    }

    return $user;
}

function getAuthenticatedUser(PDO $pdo): ?array
{
    $sessionUserId = $_SESSION['user_id'] ?? null;
    if (!is_int($sessionUserId) && !ctype_digit((string) $sessionUserId)) {
        return null;
    }

    $userId = (int) $sessionUserId;
    if ($userId <= 0) {
        return null;
    }

    $stmt = $pdo->prepare(
        'SELECT user_id, full_name, email, phone, role, delivery_address, is_online, auth_provider, email_verified_at
         FROM users
         WHERE user_id = :id
         LIMIT 1'
    );
    $stmt->execute(['id' => $userId]);
    $user = $stmt->fetch();

    if (!$user) {
        return null;
    }

    $user['user_id'] = (int) $user['user_id'];
    $user['is_online'] = (int) $user['is_online'];
    $user['email_verified'] = !empty($user['email_verified_at']);
    return enrichUserContext($pdo, $user);
}

function requireAuth(PDO $pdo, array $allowedRoles = []): array
{
    $user = getAuthenticatedUser($pdo);
    if (!$user) {
        sendJson(['error' => 'Authentication required. Please log in first.'], 401);
    }

    if (count($allowedRoles) > 0 && !in_array($user['role'], $allowedRoles, true)) {
        sendJson([
            'error' => 'Forbidden: your account role does not have access to this resource.',
        ], 403);
    }

    return $user;
}
