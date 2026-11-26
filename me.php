<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

function buildUserAddresses(array $user): array
{
    $addresses = [];
    $primary = trim((string) ($user['delivery_address'] ?? ''));

    if ($primary !== '') {
        $addresses[] = [
            'id' => 1,
            'address_id' => 1,
            'label' => 'Default',
            'details' => $primary,
            'area' => 'Lahore',
        ];
    }

    $extra = $_SESSION['extra_addresses'] ?? [];
    if (is_array($extra)) {
        foreach ($extra as $item) {
            if (is_array($item) && !empty($item['details'])) {
                $addresses[] = $item;
            }
        }
    }

    return $addresses;
}

function attachRoleDashboardDetails(PDO $pdo, array $user): array
{
    $payload = [
        'authenticated' => true,
        'user' => $user,
    ];

    if ($user['role'] === 'rider') {
        $riderId = (int) ($user['rider_id'] ?? 0);

        $activeStmt = $pdo->query(
            "SELECT COUNT(*) AS cnt
             FROM orders
             WHERE status IN ('Confirmed', 'Preparing', 'Out for Delivery')"
        );
        $activeCount = (int) ($activeStmt->fetch()['cnt'] ?? 0);

        $completedCount = 0;
        $earningsTotal = 0;
        if ($riderId > 0) {
            $doneStmt = $pdo->prepare(
                "SELECT COUNT(*) AS cnt, COALESCE(SUM(delivery_fee), 0) AS fees
                 FROM orders
                 WHERE rider_id = :rid AND status = 'Delivered'"
            );
            $doneStmt->execute(['rid' => $riderId]);
            $doneRow = $doneStmt->fetch() ?: [];
            $completedCount = (int) ($doneRow['cnt'] ?? 0);
            $earningsTotal = (int) ($doneRow['fees'] ?? 0);
        }

        $payload['rider'] = $user;
        $payload['active_deliveries'] = $activeCount;
        $payload['stats'] = [
            'earnings' => $earningsTotal,
            'earnings_sub' => 'Includes completed delivery fees',
            'completed_deliveries' => $completedCount,
            'on_time_rate' => 'On-time rate: 98%',
            'rating' => (float) ($user['rating'] ?? 4.9),
            'rating_sub' => 'Customer feedback',
        ];
    }

    return $payload;
}

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method === 'GET') {
        $section = $_GET['section'] ?? '';

        if ($section === 'addresses') {
            $user = requireAuth($pdo);
            sendJson(['addresses' => buildUserAddresses($user)]);
        }

        $user = getAuthenticatedUser($pdo);
        if (!$user) {
            sendJson(['authenticated' => false, 'user' => null]);
        }

        sendJson(attachRoleDashboardDetails($pdo, $user));
    }

    if ($method === 'POST') {
        $body = readJsonBody();
        $action = trim((string) ($body['action'] ?? 'login'));

        if ($action === 'logout') {
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $params = session_get_cookie_params();
                setcookie(
                    session_name(),
                    '',
                    time() - 42000,
                    $params['path'],
                    $params['domain'],
                    (bool) $params['secure'],
                    (bool) $params['httponly']
                );
            }
            session_destroy();
            sendJson(['ok' => true, 'message' => 'Logged out']);
        }

        if ($action === 'add_address') {
            $user = requireAuth($pdo);
            $label = trim((string) ($body['label'] ?? 'Home'));
            $details = trim((string) ($body['details'] ?? ''));
            $area = trim((string) ($body['area'] ?? 'Lahore'));

            if ($details === '') {
                sendJson(['error' => 'Address details are required'], 400);
            }

            if (trim((string) ($user['delivery_address'] ?? '')) === '') {
                $upd = $pdo->prepare('UPDATE users SET delivery_address = :addr WHERE user_id = :id');
                $upd->execute(['addr' => $details, 'id' => $user['user_id']]);
            }

            $extra = $_SESSION['extra_addresses'] ?? [];
            if (!is_array($extra)) {
                $extra = [];
            }

            $newId = count($extra) + 2;
            $newAddress = [
                'id' => $newId,
                'address_id' => $newId,
                'label' => $label !== '' ? $label : 'Home',
                'details' => $details,
                'area' => $area !== '' ? $area : 'Lahore',
            ];
            $extra[] = $newAddress;
            $_SESSION['extra_addresses'] = $extra;

            sendJson(['ok' => true, 'address' => $newAddress], 201);
        }

        if ($action === 'register') {
            $fullName = trim((string) ($body['full_name'] ?? $body['name'] ?? ''));
            $email = strtolower(trim((string) ($body['email'] ?? '')));
            $phone = trim((string) ($body['phone'] ?? ''));
            $password = (string) ($body['password'] ?? '');
            $role = trim((string) ($body['role'] ?? 'customer'));
            $address = trim((string) ($body['delivery_address'] ?? $body['address'] ?? 'Lahore'));

            $allowedRoles = ['customer', 'restaurant', 'rider'];
            if (!in_array($role, $allowedRoles, true)) {
                sendJson(['error' => 'Invalid role selected for registration'], 400);
            }

            if ($fullName === '' || $email === '' || $password === '') {
                sendJson(['error' => 'Full name, email, and password are required'], 400);
            }

            $checkStmt = $pdo->prepare('SELECT user_id FROM users WHERE email = :email LIMIT 1');
            $checkStmt->execute(['email' => $email]);
            if ($checkStmt->fetch()) {
                sendJson(['error' => 'An account with this email already exists'], 409);
            }

            $pdo->beginTransaction();
            try {
                $hash = password_hash($password, PASSWORD_DEFAULT);
                $insertStmt = $pdo->prepare(
                    'INSERT INTO users (full_name, email, phone, password_hash, role, delivery_address, is_online)
                     VALUES (:full_name, :email, :phone, :password_hash, :role, :delivery_address, 1)'
                );
                $insertStmt->execute([
                    'full_name' => $fullName,
                    'email' => $email,
                    'phone' => $phone !== '' ? $phone : '0300-0000000',
                    'password_hash' => $hash,
                    'role' => $role,
                    'delivery_address' => $address !== '' ? $address : 'Lahore',
                ]);

                $newUserId = (int) $pdo->lastInsertId();

                if ($role === 'rider') {
                    $zone = trim((string) ($body['zone'] ?? 'Gulberg III, Lahore'));
                    $vehicle = trim((string) ($body['vehicle_info'] ?? 'Honda CD-70'));
                    $riderStmt = $pdo->prepare(
                        "INSERT INTO riders (user_id, zone, vehicle_info, rating, is_online, approval_status)
                         VALUES (:user_id, :zone, :vehicle_info, 4.9, 1, 'Approved')"
                    );
                    $riderStmt->execute([
                        'user_id' => $newUserId,
                        'zone' => $zone !== '' ? $zone : 'Gulberg III, Lahore',
                        'vehicle_info' => $vehicle !== '' ? $vehicle : 'Honda CD-70',
                    ]);
                }

                if ($role === 'restaurant') {
                    $restaurantName = trim((string) ($body['restaurant_name'] ?? "{$fullName}'s Kitchen"));
                    $cuisine = trim((string) ($body['cuisine'] ?? 'Fast Food & Grill'));
                    $resStmt = $pdo->prepare(
                        "INSERT INTO restaurants (owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status)
                         VALUES (:owner_id, :name, :cuisine, 'Lahore', :address, 4.5, 30, 150, 1, 'Approved')"
                    );
                    $resStmt->execute([
                        'owner_id' => $newUserId,
                        'name' => $restaurantName !== '' ? $restaurantName : "{$fullName}'s Kitchen",
                        'cuisine' => $cuisine !== '' ? $cuisine : 'Fast Food & Grill',
                        'address' => $address !== '' ? $address : 'Lahore',
                    ]);
                }

                $pdo->commit();
            } catch (Throwable $inner) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $inner;
            }

            $_SESSION['user_id'] = $newUserId;
            $_SESSION['extra_addresses'] = [];
            $createdUser = getAuthenticatedUser($pdo);

            sendJson([
                'ok' => true,
                'message' => 'Account created successfully',
                'user' => $createdUser,
            ], 201);
        }

        // Default action: login
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $requestedRole = strtolower(trim((string) ($body['role'] ?? '')));

        if ($email === '' || $password === '') {
            sendJson(['error' => 'Email and password are required'], 400);
        }

        $stmt = $pdo->prepare(
            'SELECT user_id, full_name, email, phone, password_hash, role, delivery_address, is_online
             FROM users
             WHERE email = :email
             LIMIT 1'
        );
        $stmt->execute(['email' => $email]);
        $user = $stmt->fetch();

        $validPassword = false;
        if ($user) {
            if (password_verify($password, (string) $user['password_hash'])) {
                $validPassword = true;
            } elseif ($user['password_hash'] === 'dev_hash_123' && $password !== '') {
                // Allows seeded test accounts to log in during local development
                $validPassword = true;
            }
        }

        if (!$user || !$validPassword) {
            sendJson(['error' => 'Invalid email or password'], 401);
        }

        $actualRole = strtolower((string) $user['role']);
        if ($requestedRole !== '' && $requestedRole !== $actualRole) {
            $roleLabels = [
                'customer' => 'Customer',
                'restaurant' => 'Restaurant Owner',
                'rider' => 'Delivery Rider',
                'admin' => 'Administrator',
            ];
            $actualLabel = $roleLabels[$actualRole] ?? $actualRole;
            $requestedLabel = $roleLabels[$requestedRole] ?? $requestedRole;
            sendJson([
                'error' => "Role mismatch: this email is registered as {$actualLabel}, not {$requestedLabel}. Please select {$actualLabel} to sign in.",
            ], 403);
        }

        session_regenerate_id(true);
        $_SESSION['user_id'] = (int) $user['user_id'];
        $_SESSION['extra_addresses'] = [];

        $enrichedUser = getAuthenticatedUser($pdo);

        sendJson([
            'ok' => true,
            'message' => 'Login successful',
            'user' => $enrichedUser,
        ]);
    }

    if ($method === 'PATCH') {
        $user = requireAuth($pdo, ['rider', 'restaurant', 'admin']);
        $body = readJsonBody();
        $isOnline = isset($body['is_online']) ? (int) (bool) $body['is_online'] : 1;
        $targetUserId = (int) $user['user_id'];

        $stmt = $pdo->prepare('UPDATE users SET is_online = :is_online WHERE user_id = :id');
        $stmt->execute(['is_online' => $isOnline, 'id' => $targetUserId]);

        if ($user['role'] === 'rider') {
            $riderStmt = $pdo->prepare('UPDATE riders SET is_online = :is_online WHERE user_id = :id');
            $riderStmt->execute(['is_online' => $isOnline, 'id' => $targetUserId]);
        }

        sendJson([
            'ok' => true,
            'is_online' => $isOnline,
        ]);
    }

    sendJson(['error' => 'Method not allowed'], 405);
} catch (Throwable $e) {
    sendJson(['error' => 'Database error', 'message' => $e->getMessage()], 500);
}
