<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/lib/auth_helpers.php';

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
        'csrf_token' => getCsrfToken(),
        'google_client_id' => getPublicGoogleClientId(),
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

function startAuthenticatedSession(PDO $pdo, int $userId): ?array
{
    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
    $_SESSION['extra_addresses'] = [];
    rotateCsrfToken();

    return getAuthenticatedUser($pdo);
}

function enforceRoleMatch(string $requestedRole, string $actualRole): void
{
    if ($requestedRole === '' || $requestedRole === $actualRole) {
        return;
    }

    $roleLabels = [
        'customer' => 'Customer',
        'restaurant' => 'Restaurant Owner',
        'rider' => 'Delivery Rider',
        'admin' => 'Administrator',
    ];
    $actualLabel = $roleLabels[$actualRole] ?? $actualRole;
    $requestedLabel = $roleLabels[$requestedRole] ?? $requestedRole;

    sendJson([
        'error' => "Role mismatch: this account is registered as {$actualLabel}, not {$requestedLabel}. Please select {$actualLabel} to sign in.",
    ], 403);
}

function createRoleProfileRecords(PDO $pdo, int $userId, string $role, string $fullName, string $address, array $body): void
{
    if ($role === 'rider') {
        $zone = trim((string) ($body['zone'] ?? 'Gulberg III, Lahore'));
        $vehicle = trim((string) ($body['vehicle_info'] ?? 'Honda CD-70'));
        $riderStmt = $pdo->prepare(
            "INSERT INTO riders (user_id, zone, vehicle_info, rating, is_online, approval_status)
             VALUES (:user_id, :zone, :vehicle_info, 4.9, 1, 'Approved')"
        );
        $riderStmt->execute([
            'user_id' => $userId,
            'zone' => $zone !== '' ? $zone : 'Gulberg III, Lahore',
            'vehicle_info' => $vehicle !== '' ? $vehicle : 'Honda CD-70',
        ]);
    }

    if ($role === 'restaurant') {
        $restaurantName = trim((string) ($body['restaurant_name'] ?? "{$fullName}'s Kitchen"));
        $cuisine = trim((string) ($body['cuisine'] ?? 'Fast Food & Grill'));
        $imageUrl = trim((string) ($body['image_url'] ?? ''));
        $resStmt = $pdo->prepare(
            "INSERT INTO restaurants (owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
             VALUES (:owner_id, :name, :cuisine, 'Lahore', :address, 4.5, 30, 150, 1, 'Approved', :image_url)"
        );
        $resStmt->execute([
            'owner_id' => $userId,
            'name' => $restaurantName !== '' ? $restaurantName : "{$fullName}'s Kitchen",
            'cuisine' => $cuisine !== '' ? $cuisine : 'Fast Food & Grill',
            'address' => $address !== '' ? $address : 'Lahore',
            'image_url' => $imageUrl !== '' ? $imageUrl : null,
        ]);
    }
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
            sendJson([
                'authenticated' => false,
                'user' => null,
                'csrf_token' => getCsrfToken(),
                'google_client_id' => getPublicGoogleClientId(),
            ]);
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

            session_start();
            $freshCsrf = rotateCsrfToken();

            sendJson([
                'ok' => true,
                'message' => 'Logged out',
                'csrf_token' => $freshCsrf,
            ]);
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
            $rawPhone = trim((string) ($body['phone'] ?? ''));
            $password = (string) ($body['password'] ?? '');
            $confirmPassword = array_key_exists('confirm_password', $body)
                ? (string) $body['confirm_password']
                : $password;
            $role = trim((string) ($body['role'] ?? 'customer'));
            $address = trim((string) ($body['delivery_address'] ?? $body['address'] ?? 'Lahore'));

            $allowedRoles = ['customer', 'restaurant', 'rider'];
            if (!in_array($role, $allowedRoles, true)) {
                sendJson(['error' => 'Invalid role selected for registration'], 400);
            }

            if ($fullName === '' || $email === '' || $rawPhone === '' || $password === '') {
                sendJson(['error' => 'Full name, email, phone number, and password are required'], 400);
            }

            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                sendJson(['error' => 'Please enter a valid email address'], 400);
            }

            $normalizedPhone = normalizePhoneNumber($rawPhone);
            if ($normalizedPhone === null) {
                sendJson(['error' => 'Please enter a valid phone number (e.g., 0300-1234567 or +923001234567)'], 400);
            }

            $pwErr = validatePasswordStrength($password);
            if ($pwErr !== null) {
                sendJson(['error' => $pwErr], 400);
            }

            if ($password !== $confirmPassword) {
                sendJson(['error' => 'Passwords do not match'], 400);
            }

            $dupStmt = $pdo->prepare(
                'SELECT email, phone_normalized
                 FROM users
                 WHERE email = :email OR phone_normalized = :phone_norm
                 LIMIT 1'
            );
            $dupStmt->execute([
                'email' => $email,
                'phone_norm' => $normalizedPhone,
            ]);
            $dup = $dupStmt->fetch();
            if ($dup) {
                $field = strtolower((string) ($dup['email'] ?? '')) === $email
                    ? 'email address'
                    : 'phone number';
                sendJson(['error' => "An account with this {$field} already exists"], 409);
            }

            $pdo->beginTransaction();
            try {
                $hash = password_hash($password, PASSWORD_DEFAULT);
                $insertStmt = $pdo->prepare(
                    "INSERT INTO users (full_name, email, phone, phone_normalized, password_hash, role, delivery_address, is_online, auth_provider, email_verified_at)
                     VALUES (:full_name, :email, :phone, :phone_normalized, :password_hash, :role, :delivery_address, 1, 'local', NULL)"
                );
                $insertStmt->execute([
                    'full_name' => $fullName,
                    'email' => $email,
                    'phone' => $rawPhone,
                    'phone_normalized' => $normalizedPhone,
                    'password_hash' => $hash,
                    'role' => $role,
                    'delivery_address' => $address !== '' ? $address : 'Lahore',
                ]);

                $newUserId = (int) $pdo->lastInsertId();
                createRoleProfileRecords($pdo, $newUserId, $role, $fullName, $address, $body);

                issueAndSendAuthCode($pdo, $newUserId, $email, $fullName, 'email_verify');

                $pdo->commit();
            } catch (Throwable $inner) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $inner;
            }

            sendJson([
                'ok' => true,
                'requires_verification' => true,
                'email' => $email,
                'message' => 'Account created! Enter the 6-digit verification code sent to your email.',
            ], 201);
        }

        if ($action === 'verify_email') {
            $email = strtolower(trim((string) ($body['email'] ?? '')));
            $code = trim((string) ($body['code'] ?? ''));

            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                sendJson(['error' => 'Please provide a valid email address'], 400);
            }

            $userStmt = $pdo->prepare('SELECT user_id, email_verified_at FROM users WHERE email = :email LIMIT 1');
            $userStmt->execute(['email' => $email]);
            $userRow = $userStmt->fetch();

            if (!$userRow) {
                sendJson(['error' => 'Account not found for this email'], 404);
            }

            if (!empty($userRow['email_verified_at'])) {
                $authUser = startAuthenticatedSession($pdo, (int) $userRow['user_id']);
                sendJson([
                    'ok' => true,
                    'already_verified' => true,
                    'message' => 'Email already verified.',
                    'user' => $authUser,
                    'csrf_token' => getCsrfToken(),
                ]);
            }

            verifyAuthCode($pdo, $email, 'email_verify', $code);

            $pdo->prepare('UPDATE users SET email_verified_at = NOW() WHERE user_id = :id')
                ->execute(['id' => (int) $userRow['user_id']]);

            $verifiedUser = startAuthenticatedSession($pdo, (int) $userRow['user_id']);

            sendJson([
                'ok' => true,
                'message' => 'Email verified successfully!',
                'user' => $verifiedUser,
                'csrf_token' => getCsrfToken(),
            ]);
        }

        if ($action === 'resend_code' || $action === 'forgot_password') {
            $email = strtolower(trim((string) ($body['email'] ?? '')));
            $purpose = $action === 'forgot_password'
                ? 'password_reset'
                : (trim((string) ($body['purpose'] ?? 'email_verify')) === 'password_reset'
                    ? 'password_reset'
                    : 'email_verify');

            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                sendJson(['error' => 'Please enter a valid email address'], 400);
            }

            checkRateLimit($pdo, "{$purpose}:{$email}", 'code');

            $userStmt = $pdo->prepare(
                'SELECT user_id, full_name, email, email_verified_at FROM users WHERE email = :email LIMIT 1'
            );
            $userStmt->execute(['email' => $email]);
            $targetUser = $userStmt->fetch();

            if ($targetUser) {
                if ($purpose === 'email_verify' && !empty($targetUser['email_verified_at'])) {
                    sendJson([
                        'ok' => true,
                        'already_verified' => true,
                        'message' => 'This email is already verified. You can sign in now.',
                    ]);
                }

                issueAndSendAuthCode(
                    $pdo,
                    (int) $targetUser['user_id'],
                    (string) $targetUser['email'],
                    (string) $targetUser['full_name'],
                    $purpose
                );
            }

            sendJson([
                'ok' => true,
                'message' => 'If an account exists for that email, a 6-digit code has been sent (valid for 10 minutes).',
            ]);
        }

        if ($action === 'reset_password') {
            $email = strtolower(trim((string) ($body['email'] ?? '')));
            $code = trim((string) ($body['code'] ?? ''));
            $newPassword = (string) ($body['password'] ?? '');
            $confirmPassword = array_key_exists('confirm_password', $body)
                ? (string) $body['confirm_password']
                : $newPassword;

            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                sendJson(['error' => 'Please enter a valid email address'], 400);
            }

            $pwErr = validatePasswordStrength($newPassword);
            if ($pwErr !== null) {
                sendJson(['error' => $pwErr], 400);
            }

            if ($newPassword !== $confirmPassword) {
                sendJson(['error' => 'Passwords do not match'], 400);
            }

            $codeRow = verifyAuthCode($pdo, $email, 'password_reset', $code);
            $newHash = password_hash($newPassword, PASSWORD_DEFAULT);

            $pdo->prepare(
                'UPDATE users
                 SET password_hash = :hash, email_verified_at = COALESCE(email_verified_at, NOW())
                 WHERE user_id = :id'
            )->execute([
                'hash' => $newHash,
                'id' => (int) $codeRow['user_id'],
            ]);

            clearFailedAttempts($pdo, $email, 'login');

            sendJson([
                'ok' => true,
                'message' => 'Password reset successfully. You can now sign in with your new password.',
            ]);
        }

        if ($action === 'google_login') {
            $credential = trim((string) ($body['credential'] ?? ''));
            $requestedRole = strtolower(trim((string) ($body['role'] ?? '')));

            if ($credential === '') {
                sendJson(['error' => 'Google credential token is required'], 400);
            }

            $googleUser = verifyGoogleIdToken($credential);
            $email = $googleUser['email'];
            $sub = $googleUser['sub'];

            $stmt = $pdo->prepare(
                'SELECT user_id, role, google_id, email_verified_at
                 FROM users
                 WHERE google_id = :sub OR email = :email
                 LIMIT 1'
            );
            $stmt->execute(['sub' => $sub, 'email' => $email]);
            $existing = $stmt->fetch();

            if ($existing) {
                $actualRole = strtolower((string) $existing['role']);
                enforceRoleMatch($requestedRole, $actualRole);

                $pdo->prepare(
                    'UPDATE users
                     SET google_id = COALESCE(google_id, :sub),
                         email_verified_at = COALESCE(email_verified_at, NOW())
                     WHERE user_id = :id'
                )->execute([
                    'sub' => $sub,
                    'id' => (int) $existing['user_id'],
                ]);

                $userId = (int) $existing['user_id'];
            } else {
                $signupRole = in_array($requestedRole, ['customer', 'restaurant', 'rider'], true)
                    ? $requestedRole
                    : 'customer';
                $fullName = $googleUser['name'] !== '' ? $googleUser['name'] : 'Google User';

                $pdo->beginTransaction();
                try {
                    $ins = $pdo->prepare(
                        "INSERT INTO users (full_name, email, phone, phone_normalized, password_hash, role, delivery_address, is_online, auth_provider, google_id, email_verified_at)
                         VALUES (:full_name, :email, '', NULL, NULL, :role, 'Lahore', 1, 'google', :google_id, NOW())"
                    );
                    $ins->execute([
                        'full_name' => $fullName,
                        'email' => $email,
                        'role' => $signupRole,
                        'google_id' => $sub,
                    ]);
                    $userId = (int) $pdo->lastInsertId();
                    createRoleProfileRecords($pdo, $userId, $signupRole, $fullName, 'Lahore', $body);
                    $pdo->commit();
                } catch (Throwable $inner) {
                    if ($pdo->inTransaction()) {
                        $pdo->rollBack();
                    }
                    throw $inner;
                }
            }

            $enrichedUser = startAuthenticatedSession($pdo, $userId);

            sendJson([
                'ok' => true,
                'message' => 'Signed in with Google',
                'user' => $enrichedUser,
                'csrf_token' => getCsrfToken(),
            ]);
        }

        // Default action: login (email OR phone + password)
        $identifier = trim((string) ($body['identifier'] ?? $body['email'] ?? ''));
        $password = (string) ($body['password'] ?? '');
        $requestedRole = strtolower(trim((string) ($body['role'] ?? '')));

        if ($identifier === '' || $password === '') {
            sendJson(['error' => 'Email or phone number and password are required'], 400);
        }

        $isEmailLogin = str_contains($identifier, '@');
        if ($isEmailLogin) {
            $lookupValue = strtolower($identifier);
            if (!filter_var($lookupValue, FILTER_VALIDATE_EMAIL)) {
                sendJson(['error' => 'Please enter a valid email address or phone number'], 400);
            }
            $rateKey = "email:{$lookupValue}";
        } else {
            $normalizedPhone = normalizePhoneNumber($identifier);
            if ($normalizedPhone === null) {
                sendJson(['error' => 'Please enter a valid email address or phone number'], 400);
            }
            $lookupValue = $normalizedPhone;
            $rateKey = "phone:{$lookupValue}";
        }

        checkRateLimit($pdo, $rateKey, 'login');

        $sql = $isEmailLogin
            ? 'SELECT user_id, full_name, email, phone, password_hash, role, delivery_address, is_online, auth_provider, email_verified_at
               FROM users WHERE email = :val LIMIT 1'
            : 'SELECT user_id, full_name, email, phone, password_hash, role, delivery_address, is_online, auth_provider, email_verified_at
               FROM users WHERE phone_normalized = :val OR phone = :raw_val LIMIT 1';
        $stmt = $pdo->prepare($sql);
        $params = ['val' => $lookupValue];
        if (!$isEmailLogin) {
            $params['raw_val'] = $identifier;
        }
        $stmt->execute($params);
        $user = $stmt->fetch();

        $storedHash = (string) ($user['password_hash'] ?? '');
        $validPassword = $user && $storedHash !== '' && password_verify($password, $storedHash);

        if (!$user || !$validPassword) {
            recordFailedAttempt($pdo, $rateKey, 'login', 5, 15);
            if ($user && $storedHash === '' && ($user['auth_provider'] ?? '') === 'google') {
                sendJson([
                    'error' => 'This account uses Google Sign-In. Click "Sign in with Google" or use Forgot Password to set a password.',
                ], 401);
            }
            sendJson(['error' => 'Invalid email/phone or password'], 401);
        }

        enforceRoleMatch($requestedRole, strtolower((string) $user['role']));

        if (empty($user['email_verified_at'])) {
            sendJson([
                'error' => 'Please verify your email address before signing in.',
                'requires_verification' => true,
                'email' => $user['email'],
            ], 403);
        }

        clearFailedAttempts($pdo, $rateKey, 'login');
        $enrichedUser = startAuthenticatedSession($pdo, (int) $user['user_id']);

        sendJson([
            'ok' => true,
            'message' => 'Login successful',
            'user' => $enrichedUser,
            'csrf_token' => getCsrfToken(),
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
    $rawMsg = $e->getMessage();
    $isConnRefused = str_contains($rawMsg, '2002') || stripos($rawMsg, 'refused') !== false;
    $friendlyMsg = $isConnRefused
        ? 'MySQL database is offline. Please start MySQL in the XAMPP Control Panel and try again.'
        : 'Database error';

    sendJson([
        'error' => $friendlyMsg,
        'message' => $rawMsg,
        'csrf_token' => getCsrfToken(),
    ], 500);
}
