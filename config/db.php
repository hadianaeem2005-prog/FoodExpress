<?php

declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

$allowedOrigin = $_SERVER['HTTP_ORIGIN'] ?? 'http://localhost:5173';
$isLocalhostOrigin = (bool) preg_match('/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/', $allowedOrigin);

if ($isLocalhostOrigin) {
    header("Access-Control-Allow-Origin: {$allowedOrigin}");
    header('Access-Control-Allow-Credentials: true');
}

header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$dbHost = getenv('DB_HOST') ?: '127.0.0.1';
$dbPort = getenv('DB_PORT') ?: '3306';
$dbName = getenv('DB_NAME') ?: 'food_express_db';
$dbUser = getenv('DB_USER') ?: 'root';
$dbPass = getenv('DB_PASS') ?: '';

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
        'SELECT user_id, full_name, email, phone, role, delivery_address, is_online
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
