<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    requireAuth($pdo, ['admin']);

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
            $restaurants = $pdo->query(
                'SELECT restaurant_id, name, cuisine, area_name, address, approval_status, image_url
                 FROM restaurants
                 ORDER BY restaurant_id DESC'
            )->fetchAll();

            $riders = $pdo->query(
                'SELECT rd.rider_id, u.full_name, rd.zone, rd.vehicle_info, rd.approval_status, rd.is_online
                 FROM riders rd
                 JOIN users u ON u.user_id = rd.user_id
                 ORDER BY rd.rider_id DESC'
            )->fetchAll();

            $pendingRestaurants = array_values(array_filter($restaurants, static function (array $r): bool {
                return ($r['approval_status'] ?? '') === 'Pending';
            }));
            $pendingRiders = array_values(array_filter($riders, static function (array $rd): bool {
                return ($rd['approval_status'] ?? '') === 'Pending';
            }));

            $applications = array_merge(
                array_map(static fn (array $r): array => [
                    'id' => (int) $r['restaurant_id'],
                    'type' => 'restaurant',
                    'name' => $r['name'],
                    'detail' => "{$r['cuisine']} • {$r['area_name']}",
                    'approval_status' => $r['approval_status'],
                ], $pendingRestaurants),
                array_map(static fn (array $rd): array => [
                    'id' => (int) $rd['rider_id'],
                    'type' => 'rider',
                    'name' => $rd['full_name'],
                    'detail' => "{$rd['vehicle_info']} • {$rd['zone']}",
                    'approval_status' => $rd['approval_status'],
                ], $pendingRiders)
            );

            sendJson([
                'restaurants' => $restaurants,
                'riders' => $riders,
                'applications' => $applications,
            ]);
        }

        // Default: dashboard summary KPIs & top restaurants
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
        $pendingResRow = $pdo->query(
            "SELECT COUNT(*) AS cnt FROM restaurants WHERE approval_status = 'Pending'"
        )->fetch();
        $pendingRiderRow = $pdo->query(
            "SELECT COUNT(*) AS cnt FROM riders WHERE approval_status = 'Pending'"
        )->fetch();

        $pendingApprovals = (int) ($pendingResRow['cnt'] ?? 0) + (int) ($pendingRiderRow['cnt'] ?? 0);

        $topRestaurantsStmt = $pdo->query(
            "SELECT
                r.restaurant_id,
                r.name,
                r.area_name,
                r.rating AS avg_rating,
                COUNT(o.order_id) AS total_orders,
                COALESCE(SUM(CASE WHEN o.status NOT IN ('Cancelled', 'Rejected') THEN o.total_amount ELSE 0 END), 0) AS gmv
             FROM restaurants r
             LEFT JOIN orders o ON o.restaurant_id = r.restaurant_id
             GROUP BY r.restaurant_id, r.name, r.area_name, r.rating
             ORDER BY gmv DESC, total_orders DESC, r.restaurant_id ASC"
        );
        $topRestaurants = array_map(static function (array $row): array {
            return [
                'restaurant_id' => (int) $row['restaurant_id'],
                'name' => $row['name'],
                'area_name' => $row['area_name'],
                'total_orders' => (int) $row['total_orders'],
                'gmv' => (int) $row['gmv'],
                'avg_rating' => (float) $row['avg_rating'],
            ];
        }, $topRestaurantsStmt->fetchAll());

        sendJson([
            'kpis' => [
                'gmv' => (int) ($gmvRow['gmv'] ?? 0),
                'total_orders' => (int) ($ordersRow['total_orders'] ?? 0),
                'active_restaurants' => (int) ($restaurantsRow['active_restaurants'] ?? 0),
                'active_riders' => (int) ($ridersRow['active_riders'] ?? 0),
                'pending_approvals' => $pendingApprovals,
            ],
            'pending_count' => $pendingApprovals,
            'top_restaurants' => $topRestaurants,
        ]);
    }

    if ($method === 'POST') {
        $body = readJsonBody();
        $action = trim((string) ($body['action'] ?? ''));

        if ($action === 'create_restaurant') {
            $name = trim((string) ($body['name'] ?? ''));
            $areaName = trim((string) ($body['area_name'] ?? $body['city'] ?? 'Lahore'));
            $address = trim((string) ($body['address'] ?? $areaName));
            $cuisine = trim((string) ($body['cuisine'] ?? 'Multi-Cuisine'));
            $imageUrl = trim((string) ($body['image_url'] ?? ''));

            if ($name === '') {
                sendJson(['error' => 'Restaurant name is required'], 400);
            }

            $stmt = $pdo->prepare(
                "INSERT INTO restaurants (owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
                 VALUES (NULL, :name, :cuisine, :area_name, :address, 4.6, 30, 150, 1, 'Pending', :image_url)"
            );
            $stmt->execute([
                'name' => $name,
                'cuisine' => $cuisine !== '' ? $cuisine : 'Multi-Cuisine',
                'area_name' => $areaName !== '' ? $areaName : 'Lahore',
                'address' => $address !== '' ? $address : 'Lahore',
                'image_url' => $imageUrl !== '' ? $imageUrl : null,
            ]);

            sendJson([
                'ok' => true,
                'restaurant_id' => (int) $pdo->lastInsertId(),
            ], 201);
        }

        if ($action === 'create_rider') {
            $fullName = trim((string) ($body['full_name'] ?? ''));
            $zone = trim((string) ($body['zone'] ?? 'Gulberg III, Lahore'));
            $vehicle = trim((string) ($body['vehicle_info'] ?? 'Honda CD-70'));

            if ($fullName === '') {
                sendJson(['error' => 'Rider full name is required'], 400);
            }

            $slug = strtolower((string) preg_replace('/[^a-z0-9]+/i', '.', $fullName));
            $email = trim($slug, '.') . '.' . random_int(100, 999) . '@rider.foodexpress.pk';
            $hash = password_hash('rider123', PASSWORD_DEFAULT);

            $pdo->beginTransaction();
            try {
                $userStmt = $pdo->prepare(
                    "INSERT INTO users (full_name, email, phone, password_hash, role, delivery_address, is_online)
                     VALUES (:full_name, :email, '0300-0000000', :hash, 'rider', :zone, 1)"
                );
                $userStmt->execute([
                    'full_name' => $fullName,
                    'email' => $email,
                    'hash' => $hash,
                    'zone' => $zone !== '' ? $zone : 'Lahore',
                ]);
                $newUserId = (int) $pdo->lastInsertId();

                $riderStmt = $pdo->prepare(
                    "INSERT INTO riders (user_id, zone, vehicle_info, rating, is_online, approval_status)
                     VALUES (:user_id, :zone, :vehicle_info, 4.9, 1, 'Pending')"
                );
                $riderStmt->execute([
                    'user_id' => $newUserId,
                    'zone' => $zone !== '' ? $zone : 'Lahore',
                    'vehicle_info' => $vehicle !== '' ? $vehicle : 'Honda CD-70',
                ]);
                $newRiderId = (int) $pdo->lastInsertId();

                $pdo->commit();
            } catch (Throwable $inner) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $inner;
            }

            sendJson([
                'ok' => true,
                'rider_id' => $newRiderId,
                'email' => $email,
            ], 201);
        }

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
