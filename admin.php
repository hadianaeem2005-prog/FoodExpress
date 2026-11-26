<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method === 'GET') {
        $view = $_GET['view'] ?? 'dashboard';

        if ($view === 'orders') {
            $stmt = $pdo->query(
                'SELECT
                    o.order_id,
                    uc.full_name AS customer_name,
                    r.name AS restaurant_name,
                    ur.full_name AS rider_name,
                    o.total_amount,
                    o.status,
                    o.created_at
                 FROM orders o
                 JOIN users uc ON uc.user_id = o.customer_id
                 JOIN restaurants r ON r.restaurant_id = o.restaurant_id
                 LEFT JOIN riders rd ON rd.rider_id = o.rider_id
                 LEFT JOIN users ur ON ur.user_id = rd.user_id
                 ORDER BY o.order_id DESC'
            );
            sendJson(['orders' => $stmt->fetchAll()]);
        }

        if ($view === 'onboarding') {
            $resStmt = $pdo->query(
                "SELECT
                    restaurant_id AS id,
                    'restaurant' AS type,
                    name,
                    CONCAT(cuisine, ' • ', area_name) AS detail,
                    approval_status
                 FROM restaurants
                 WHERE approval_status = 'Pending'
                 ORDER BY restaurant_id ASC"
            );

            $riderStmt = $pdo->query(
                "SELECT
                    rd.rider_id AS id,
                    'rider' AS type,
                    u.full_name AS name,
                    CONCAT(rd.vehicle_info, ' • ', rd.zone) AS detail,
                    rd.approval_status
                 FROM riders rd
                 JOIN users u ON u.user_id = rd.user_id
                 WHERE rd.approval_status = 'Pending'
                 ORDER BY rd.rider_id ASC"
            );

            $applications = array_merge($resStmt->fetchAll(), $riderStmt->fetchAll());
            sendJson(['applications' => $applications]);
        }

        // Default: dashboard summary KPIs
        $gmvRow = $pdo->query(
            "SELECT COALESCE(SUM(total_amount), 0) AS gmv
             FROM orders
             WHERE status != 'Cancelled' AND status != 'Rejected'"
        )->fetch();

        $ordersRow = $pdo->query('SELECT COUNT(*) AS total_orders FROM orders')->fetch();
        $restaurantsRow = $pdo->query(
            "SELECT COUNT(*) AS active_restaurants
             FROM restaurants
             WHERE approval_status = 'Approved'"
        )->fetch();
        $ridersRow = $pdo->query(
            "SELECT COUNT(*) AS active_riders
             FROM riders
             WHERE approval_status = 'Approved' AND is_online = 1"
        )->fetch();

        sendJson([
            'kpis' => [
                'gmv' => (int) ($gmvRow['gmv'] ?? 0),
                'total_orders' => (int) ($ordersRow['total_orders'] ?? 0),
                'active_restaurants' => (int) ($restaurantsRow['active_restaurants'] ?? 0),
                'active_riders' => (int) ($ridersRow['active_riders'] ?? 0),
            ],
        ]);
    }

    if ($method === 'POST') {
        $body = readJsonBody();
        $type = strtolower(trim((string) ($body['type'] ?? '')));
        $id = isset($body['id']) ? (int) $body['id'] : 0;
        $decision = trim((string) ($body['decision'] ?? $body['status'] ?? ''));

        if ($id <= 0 || !in_array($type, ['restaurant', 'rider'], true)) {
            sendJson(['error' => 'Valid type (restaurant/rider) and id are required'], 400);
        }

        $normalizedDecision = match (strtolower($decision)) {
            'approve', 'approved' => 'Approved',
            'reject', 'rejected' => 'Rejected',
            default => '',
        };

        if ($normalizedDecision === '') {
            sendJson(['error' => 'Decision must be Approved or Rejected'], 400);
        }

        if ($type === 'restaurant') {
            $stmt = $pdo->prepare(
                'UPDATE restaurants SET approval_status = :status WHERE restaurant_id = :id'
            );
        } else {
            $stmt = $pdo->prepare(
                'UPDATE riders SET approval_status = :status WHERE rider_id = :id'
            );
        }

        $stmt->execute([
            'status' => $normalizedDecision,
            'id' => $id,
        ]);

        if ($stmt->rowCount() === 0) {
            sendJson(['error' => 'Application record not found'], 404);
        }

        sendJson([
            'ok' => true,
            'type' => $type,
            'id' => $id,
            'approval_status' => $normalizedDecision,
        ]);
    }

    sendJson(['error' => 'Method not allowed'], 405);
} catch (Throwable $e) {
    sendJson(['error' => 'Database error', 'message' => $e->getMessage()], 500);
}