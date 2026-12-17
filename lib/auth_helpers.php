<?php

declare(strict_types=1);

use PHPMailer\PHPMailer\Exception as MailerException;
use PHPMailer\PHPMailer\PHPMailer;

require_once __DIR__ . '/../lib/PHPMailer/Exception.php';
require_once __DIR__ . '/../lib/PHPMailer/PHPMailer.php';
require_once __DIR__ . '/../lib/PHPMailer/SMTP.php';

function normalizePhoneNumber(string $raw): ?string
{
    $cleaned = preg_replace('/[\s\-\(\)\.]+/', '', trim($raw));
    if ($cleaned === null || $cleaned === '') {
        return null;
    }

    if (str_starts_with($cleaned, '00')) {
        $cleaned = '+' . substr($cleaned, 2);
    }

    // Normalize Pakistani mobile formats (03XXXXXXXXX or 923XXXXXXXXX -> +923XXXXXXXXX)
    if (preg_match('/^03\d{9}$/', $cleaned)) {
        return '+92' . substr($cleaned, 1);
    }
    if (preg_match('/^923\d{9}$/', $cleaned)) {
        return '+' . $cleaned;
    }

    if (preg_match('/^\+[1-9]\d{7,14}$/', $cleaned)) {
        return $cleaned;
    }

    if (preg_match('/^[1-9]\d{9,14}$/', $cleaned)) {
        return '+' . $cleaned;
    }

    return null;
}

function validatePasswordStrength(string $password): ?string
{
    if (strlen($password) < 8) {
        return 'Password must be at least 8 characters long.';
    }
    if (!preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        return 'Password must include both letters and numbers.';
    }
    return null;
}

function getClientIp(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
}

function checkRateLimit(PDO $pdo, string $identifier, string $type): void
{
    $stmt = $pdo->prepare(
        'SELECT failed_count, locked_until
         FROM auth_attempts
         WHERE identifier = :identifier AND ip_address = :ip AND attempt_type = :type
         LIMIT 1'
    );
    $stmt->execute([
        'identifier' => strtolower(trim($identifier)),
        'ip' => getClientIp(),
        'type' => $type,
    ]);
    $row = $stmt->fetch();

    if ($row && !empty($row['locked_until'])) {
        $lockedUntilTs = strtotime((string) $row['locked_until']);
        if ($lockedUntilTs !== false && $lockedUntilTs > time()) {
            $minutes = max(1, (int) ceil(($lockedUntilTs - time()) / 60));
            sendJson([
                'error' => "Too many failed attempts. Please wait {$minutes} minute(s) before trying again.",
            ], 429);
        }
    }
}

function recordFailedAttempt(
    PDO $pdo,
    string $identifier,
    string $type,
    int $maxAttempts = 5,
    int $lockMinutes = 15
): void {
    $normId = strtolower(trim($identifier));
    $ip = getClientIp();

    $stmt = $pdo->prepare(
        'SELECT attempt_id, failed_count, locked_until
         FROM auth_attempts
         WHERE identifier = :identifier AND ip_address = :ip AND attempt_type = :type
         LIMIT 1'
    );
    $stmt->execute([
        'identifier' => $normId,
        'ip' => $ip,
        'type' => $type,
    ]);
    $row = $stmt->fetch();

    $nextCount = 1;
    if ($row) {
        $wasLocked = !empty($row['locked_until']) && strtotime((string) $row['locked_until']) > time();
        $expiredLock = !empty($row['locked_until']) && strtotime((string) $row['locked_until']) <= time();
        $nextCount = $expiredLock ? 1 : ((int) $row['failed_count'] + 1);
        if ($wasLocked) {
            $nextCount = (int) $row['failed_count'];
        }
    }

    $lockedUntil = $nextCount >= $maxAttempts
        ? date('Y-m-d H:i:s', time() + ($lockMinutes * 60))
        : null;

    if ($row) {
        $upd = $pdo->prepare(
            'UPDATE auth_attempts
             SET failed_count = :cnt, locked_until = :locked_until
             WHERE attempt_id = :id'
        );
        $upd->execute([
            'cnt' => $nextCount,
            'locked_until' => $lockedUntil,
            'id' => (int) $row['attempt_id'],
        ]);
    } else {
        $ins = $pdo->prepare(
            'INSERT INTO auth_attempts (identifier, ip_address, attempt_type, failed_count, locked_until)
             VALUES (:identifier, :ip, :type, :cnt, :locked_until)'
        );
        $ins->execute([
            'identifier' => $normId,
            'ip' => $ip,
            'type' => $type,
            'cnt' => $nextCount,
            'locked_until' => $lockedUntil,
        ]);
    }
}

function clearFailedAttempts(PDO $pdo, string $identifier, string $type): void
{
    $stmt = $pdo->prepare(
        'DELETE FROM auth_attempts
         WHERE identifier = :identifier AND ip_address = :ip AND attempt_type = :type'
    );
    $stmt->execute([
        'identifier' => strtolower(trim($identifier)),
        'ip' => getClientIp(),
        'type' => $type,
    ]);
}

function sendAuthEmail(string $toEmail, string $toName, string $subject, string $htmlBody, string $textBody): void
{
    $smtpUser = trim((string) getSecret('smtp_username', ''));
    $smtpPass = trim((string) getSecret('smtp_app_password', ''));
    $smtpHost = trim((string) getSecret('smtp_host', 'smtp.gmail.com'));
    $smtpPort = (int) getSecret('smtp_port', 587);
    $fromName = trim((string) getSecret('smtp_from_name', 'FoodExpress'));

    if (
        $smtpUser === '' ||
        $smtpPass === '' ||
        str_contains($smtpUser, 'YOUR_GMAIL') ||
        str_contains($smtpPass, 'YOUR_16_CHAR')
    ) {
        sendJson([
            'error' => 'Gmail SMTP is not configured yet. Add your Gmail address and App Password in config/secrets.php.',
        ], 500);
    }

    $mail = new PHPMailer(true);
    try {
        $mail->isSMTP();
        $mail->Host = $smtpHost;
        $mail->SMTPAuth = true;
        $mail->Username = $smtpUser;
        $mail->Password = $smtpPass;
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port = $smtpPort;
        $mail->Timeout = 15;
        $mail->CharSet = 'UTF-8';

        $mail->setFrom($smtpUser, $fromName);
        $mail->addAddress($toEmail, $toName !== '' ? $toName : $toEmail);
        $mail->isHTML(true);
        $mail->Subject = $subject;
        $mail->Body = $htmlBody;
        $mail->AltBody = $textBody;

        $mail->send();
    } catch (MailerException $e) {
        sendJson([
            'error' => 'Could not send email via Gmail SMTP. Check your Gmail App Password and SMTP settings in config/secrets.php.',
            'details' => $e->getMessage(),
        ], 500);
    }
}

function issueAndSendAuthCode(
    PDO $pdo,
    int $userId,
    string $email,
    string $fullName,
    string $purpose
): void {
    // Enforce 60-second resend cooldown
    $recentStmt = $pdo->prepare(
        'SELECT created_at
         FROM auth_codes
         WHERE user_id = :uid AND purpose = :purpose AND used_at IS NULL
         ORDER BY code_id DESC
         LIMIT 1'
    );
    $recentStmt->execute(['uid' => $userId, 'purpose' => $purpose]);
    $recent = $recentStmt->fetch();
    if ($recent && !empty($recent['created_at'])) {
        $createdTs = strtotime((string) $recent['created_at']);
        if ($createdTs !== false && (time() - $createdTs) < 60) {
            $wait = 60 - (time() - $createdTs);
            sendJson([
                'error' => "Please wait {$wait} second(s) before requesting another code.",
            ], 429);
        }
    }

    $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $codeHash = password_hash($code, PASSWORD_DEFAULT);
    $expiresAt = date('Y-m-d H:i:s', time() + 600); // 10 minutes

    $invalidateStmt = $pdo->prepare(
        'UPDATE auth_codes SET used_at = NOW() WHERE user_id = :uid AND purpose = :purpose AND used_at IS NULL'
    );
    $invalidateStmt->execute(['uid' => $userId, 'purpose' => $purpose]);

    $insertStmt = $pdo->prepare(
        'INSERT INTO auth_codes (user_id, email, purpose, code_hash, expires_at)
         VALUES (:uid, :email, :purpose, :code_hash, :expires_at)'
    );
    $insertStmt->execute([
        'uid' => $userId,
        'email' => $email,
        'purpose' => $purpose,
        'code_hash' => $codeHash,
        'expires_at' => $expiresAt,
    ]);

    $safeName = htmlspecialchars($fullName !== '' ? $fullName : 'there', ENT_QUOTES, 'UTF-8');
    $isReset = $purpose === 'password_reset';
    $title = $isReset ? 'Reset Your FoodExpress Password' : 'Verify Your FoodExpress Email';
    $intro = $isReset
        ? 'Use this 6-digit code to reset your FoodExpress password:'
        : 'Use this 6-digit code to verify your FoodExpress account:';

    $htmlBody = "
        <div style=\"font-family:Segoe UI,Arial,sans-serif;background:#0f1012;color:#ffffff;padding:24px;border-radius:12px;max-width:480px;\">
            <h2 style=\"margin:0 0 12px 0;color:#CCFF00;\">FoodExpress</h2>
            <p style=\"margin:0 0 12px 0;\">Hi {$safeName},</p>
            <p style=\"margin:0 0 16px 0;color:#d1d5db;\">{$intro}</p>
            <div style=\"font-size:28px;font-weight:800;letter-spacing:6px;background:#18191c;border:1px solid #CCFF00;color:#CCFF00;padding:14px 20px;border-radius:10px;text-align:center;margin-bottom:16px;\">{$code}</div>
            <p style=\"margin:0;font-size:13px;color:#9ca3af;\">This code expires in <strong>10 minutes</strong>. If you did not request this, you can safely ignore this email.</p>
        </div>
    ";
    $textBody = "Hi {$fullName},\n\n{$intro}\n\nCode: {$code}\n\nThis code expires in 10 minutes.";

    sendAuthEmail($email, $fullName, $title, $htmlBody, $textBody);
}

function verifyAuthCode(PDO $pdo, string $email, string $purpose, string $code, int $maxAttempts = 5): array
{
    $normEmail = strtolower(trim($email));
    $rateKey = "{$purpose}:{$normEmail}";
    checkRateLimit($pdo, $rateKey, 'code');

    if (!preg_match('/^\d{6}$/', trim($code))) {
        recordFailedAttempt($pdo, $rateKey, 'code', $maxAttempts, 15);
        sendJson(['error' => 'Please enter a valid 6-digit code.'], 400);
    }

    $stmt = $pdo->prepare(
        'SELECT code_id, user_id, email, code_hash, expires_at, attempts
         FROM auth_codes
         WHERE email = :email AND purpose = :purpose AND used_at IS NULL
         ORDER BY code_id DESC
         LIMIT 1'
    );
    $stmt->execute(['email' => $normEmail, 'purpose' => $purpose]);
    $row = $stmt->fetch();

    if (!$row) {
        recordFailedAttempt($pdo, $rateKey, 'code', $maxAttempts, 15);
        sendJson(['error' => 'No active code found. Please request a new code.'], 400);
    }

    if ((int) $row['attempts'] >= $maxAttempts) {
        $pdo->prepare('UPDATE auth_codes SET used_at = NOW() WHERE code_id = :id')
            ->execute(['id' => (int) $row['code_id']]);
        sendJson(['error' => 'Too many wrong code attempts. Please request a new code.'], 429);
    }

    $expiresTs = strtotime((string) $row['expires_at']);
    if ($expiresTs === false || $expiresTs < time()) {
        $pdo->prepare('UPDATE auth_codes SET used_at = NOW() WHERE code_id = :id')
            ->execute(['id' => (int) $row['code_id']]);
        sendJson(['error' => 'This code has expired (10-minute limit). Please request a new code.'], 400);
    }

    if (!password_verify(trim($code), (string) $row['code_hash'])) {
        $newAttempts = (int) $row['attempts'] + 1;
        $invalidateSql = $newAttempts >= $maxAttempts
            ? 'UPDATE auth_codes SET attempts = :att, used_at = NOW() WHERE code_id = :id'
            : 'UPDATE auth_codes SET attempts = :att WHERE code_id = :id';
        $pdo->prepare($invalidateSql)->execute([
            'att' => $newAttempts,
            'id' => (int) $row['code_id'],
        ]);
        recordFailedAttempt($pdo, $rateKey, 'code', $maxAttempts, 15);

        $remaining = max(0, $maxAttempts - $newAttempts);
        $msg = $remaining > 0
            ? "Invalid code. {$remaining} attempt(s) remaining."
            : 'Too many wrong code attempts. Please request a new code.';
        sendJson(['error' => $msg], 400);
    }

    $pdo->prepare('UPDATE auth_codes SET used_at = NOW() WHERE code_id = :id')
        ->execute(['id' => (int) $row['code_id']]);
    clearFailedAttempts($pdo, $rateKey, 'code');

    return $row;
}

function getPublicGoogleClientId(): string
{
    $clientId = trim((string) getSecret('google_client_id', ''));
    if ($clientId === '' || str_contains($clientId, 'YOUR_GOOGLE_CLIENT_ID')) {
        return '';
    }
    return $clientId;
}

function verifyGoogleIdToken(string $idToken): array
{
    $expectedClientId = getPublicGoogleClientId();
    if ($expectedClientId === '') {
        sendJson([
            'error' => 'Google Sign-In is not configured yet. Add your Google Client ID in config/secrets.php.',
        ], 500);
    }

    $ch = curl_init('https://oauth2.googleapis.com/tokeninfo?id_token=' . rawurlencode($idToken));
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $response = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if ($response === false || $httpCode !== 200) {
        sendJson([
            'error' => 'Could not verify Google sign-in token.',
            'details' => $curlErr !== '' ? $curlErr : "HTTP {$httpCode}",
        ], 401);
    }

    $payload = json_decode($response, true);
    if (!is_array($payload)) {
        sendJson(['error' => 'Invalid Google token response.'], 401);
    }

    $aud = (string) ($payload['aud'] ?? '');
    $iss = (string) ($payload['iss'] ?? '');
    $exp = (int) ($payload['exp'] ?? 0);
    $email = strtolower(trim((string) ($payload['email'] ?? '')));
    $emailVerified = filter_var($payload['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);
    $sub = trim((string) ($payload['sub'] ?? ''));

    if (
        $aud !== $expectedClientId ||
        !in_array($iss, ['https://accounts.google.com', 'accounts.google.com'], true) ||
        $exp <= time() ||
        !$emailVerified ||
        $email === '' ||
        $sub === ''
    ) {
        sendJson(['error' => 'Google token failed security verification.'], 401);
    }

    return [
        'sub' => $sub,
        'email' => $email,
        'name' => trim((string) ($payload['name'] ?? explode('@', $email)[0])),
    ];
}
