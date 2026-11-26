<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

const ALLOWED_ORDER_STATUSES = [
    'Placed',
    'Confirmed',
    'Preparing',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
    'Rejected',
];

function normalizeOrderId(mixed $rawId): int
{
    if (is_int($rawId)) {
        return $rawId;
    }

    $cleaned = preg_replace('/^FE-/i', '', trim((string) $rawId));
    return ctype_digit((string) $cleaned) ? (int) $cleaned : 0;
}

function attachOrderItems(PDO $pdo, array $orders): array
{
    $itemStmt = $pdo->prepare(
        'SELECT mi.name, oi.quantity
         FROM order_items oi
         JOIN menu_items mi ON mi.item_id = oi.item_id
         WHERE oi.order_id = :order_id'
    );

    foreach ($orders as &$row) {
        $itemStmt->execute(['order_id' => (int) $row['order_id']]);
        $row['items'] = $itemStmt->fetchAll();
    }
    unset($row);

    return $orders;
}

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $user = requireAuth($pdo);

    if ($method === 'GET') {
        $scope = $_GET['scope'] ?? '';
        if ($scope === '' && isset($_GET['order_id'])) {
            $scope = 'tracking';
        }
        if ($scope === '') {
            $scope = 'history';
        }

        if ($scope === 'tracking') {
            $orderId = normalizeOrderId($_GET['order_id'] ?? 0);
            $baseSelect =
                'SELECT
                    o.order_id,
                    o.customer_id,
                    o.restaurant_id,
                    r.name AS restaurant_name,
                    r.area_name,
                    o.delivery_address,
                    o.payment_method,
                    o.total_amount,
                    o.status,
                    o.created_at,
                    o.updated_at,
                    ru.full_name AS rider_name,
                    rd.vehicle_info AS rider_vehicle,
                    rd.zone AS rider_zone
                 FROM orders o
                 JOIN restaurants r ON r.restaurant_id = o.restaurant_id
                 LEFT JOIN riders rd ON rd.rider_id = o.rider_id
                 LEFT JOIN users ru ON ru.user_id = rd.user_id';

            if ($orderId > 0) {
                $stmt = $pdo->prepare("{$baseSelect} WHERE o.order_id = :order_id LIMIT 1");
                $stmt->execute(['order_id' => $orderId]);
                $order = $stmt->fetch();
            } elseif ($user['role'] === 'customer') {
                $stmt = $pdo->prepare("{$baseSelect} WHERE o.customer_id = :cid ORDER BY o.order_id DESC LIMIT 1");
                $stmt->execute(['cid' => $user['user_id']]);
                $order = $stmt->fetch();
            } else {
                $stmt = $pdo->query("{$baseSelect} ORDER BY o.order_id DESC LIMIT 1");
                $order = $stmt->fetch();
            }

            if (!$order) {
                sendJson(['error' => 'Order not found'], 404);
            }

            if ($user['role'] === 'customer' && (int) $order['customer_id'] !== $user['user_id']) {
                sendJson(['error' => 'Forbidden: you can only track your own orders'], 403);
            }
            if ($user['role'] === 'restaurant' && (int) $order['restaurant_id'] !== (int) ($user['restaurant_id'] ?? 0)) {
                sendJson(['error' => 'Forbidden: order belongs to another restaurant'], 403);
            }

            $itemsStmt = $pdo->prepare(
                'SELECT mi.name, oi.quantity, oi.unit_price
                 FROM order_items oi
                 JOIN menu_items mi ON mi.item_id = oi.item_id
                 WHERE oi.order_id = :order_id'
            );
            $itemsStmt->execute(['order_id' => (int) $order['order_id']]);
            $order['items'] = $itemsStmt->fetchAll();

            sendJson(['order' => $order]);
        }

        if ($scope === 'restaurant') {
            if (!in_array($user['role'], ['restaurant', 'admin'], true)) {
                sendJson(['error' => 'Forbidden: restaurant owner access required'], 403);
            }

            if ($user['role'] === 'restaurant') {
                $restaurantId = (int) ($user['restaurant_id'] ?? 0);
                if ($restaurantId <= 0) {
                    sendJson(['orders' => []]);
                }
            } else {
                $restaurantId = isset($_GET['restaurant_id']) ? (int) $_GET['restaurant_id'] : 1;
            }

            $stmt = $pdo->prepare(
                'SELECT
                    o.order_id,
                    u.full_name AS customer_name,
                    u.phone AS customer_phone,
                    o.delivery_address,
                    o.total_amount,
                    o.status,
                    o.created_at
                 FROM orders o
                 JOIN users u ON u.user_id = o.customer_id
                 WHERE o.restaurant_id = :restaurant_id
                 ORDER BY o.order_id DESC'
            );
            $stmt->execute(['restaurant_id' => $restaurantId]);
            $orders = attachOrderItems($pdo, $stmt->fetchAll());

            sendJson(['orders' => $orders]);
        }

        if ($scope === 'rider') {
            if (!in_array($user['role'], ['rider', 'admin'], true)) {
                sendJson(['error' => 'Forbidden: delivery rider access required'], 403);
            }

            $riderId = (int) ($user['rider_id'] ?? 0);
            $stmt = $pdo->prepare(
                "SELECT
                    o.order_id,
                    r.name AS restaurant_name,
                    r.address AS pickup_address,
                    u.full_name AS customer_name,
                    u.phone AS customer_phone,
                    o.delivery_address,
                    o.delivery_fee,
                    o.status
                 FROM orders o
                 JOIN restaurants r ON r.restaurant_id = o.restaurant_id
                 JOIN users u ON u.user_id = o.customer_id
                 WHERE o.status IN ('Confirmed', 'Preparing', 'Out for Delivery')
                    OR (o.rider_id = :rid AND o.status = 'Delivered')
                 ORDER BY o.order_id DESC"
            );
            $stmt->execute(['rid' => $riderId]);
            sendJson(['orders' => $stmt->fetchAll()]);
        }

        if ($scope === 'admin') {
            if ($user['role'] !== 'admin') {
                sendJson(['error' => 'Forbidden: admin access required'], 403);
            }

            $stmt = $pdo->query(
                'SELECT
                    o.order_id,
                    u.full_name AS customer_name,
                    r.name AS restaurant_name,
                    o.total_amount,
                    o.status,
                    o.created_at
                 FROM orders o
                 JOIN users u ON u.user_id = o.customer_id
                 JOIN restaurants r ON r.restaurant_id = o.restaurant_id
                 ORDER BY o.order_id DESC'
            );
            sendJson(['orders' => attachOrderItems($pdo, $stmt->fetchAll())]);
        }

        // Default: order history for logged-in customer (or all if admin)
        if ($user['role'] === 'admin') {
            $stmt = $pdo->query(
                'SELECT
                    o.order_id,
                    u.full_name AS customer_name,
                    r.name AS restaurant_name,
                    o.total_amount,
                    o.status,
                    o.created_at
                 FROM orders o
                 JOIN users u ON u.user_id = o.customer_id
                 JOIN restaurants r ON r.restaurant_id = o.restaurant_id
                 ORDER BY o.order_id DESC'
            );
            $orders = $stmt->fetchAll();
        } else {
            $stmt = $pdo->prepare(
                'SELECT
                    o.order_id,
                    r.name AS restaurant_name,
                    o.total_amount,
                    o.status,
                    o.created_at
                 FROM orders o
                 JOIN restaurants r ON r.restaurant_id = o.restaurant_id
                 WHERE o.customer_id = :customer_id
                 ORDER BY o.order_id DESC'
            );
            $stmt->execute(['customer_id' => $user['user_id']]);
            $orders = $stmt->fetchAll();
        }

        sendJson(['orders' => attachOrderItems($pdo, $orders)]);
    }

    if ($method === 'PATCH') {
        $body = readJsonBody();
        $orderId = normalizeOrderId($body['order_id'] ?? $body['id'] ?? 0);
        $status = trim((string) ($body['status'] ?? ''));

        if ($orderId <= 0 || !in_array($status, ALLOWED_ORDER_STATUSES, true)) {
            sendJson(['error' => 'Invalid order_id or status'], 400);
        }

        $checkStmt = $pdo->prepare(
            'SELECT order_id, customer_id, restaurant_id, rider_id, status FROM orders WHERE order_id = :id LIMIT 1'
        );
        $checkStmt->execute(['id' => $orderId]);
        $existing = $checkStmt->fetch();

        if (!$existing) {
            sendJson(['error' => 'Order not found'], 404);
        }

        $role = $user['role'];
        if ($role === 'customer') {
            if ((int) $existing['customer_id'] !== $user['user_id'] || $status !== 'Cancelled' || $existing['status'] !== 'Placed') {
                sendJson(['error' => 'Forbidden: customers can only cancel newly placed orders'], 403);
            }
        } elseif ($role === 'restaurant') {
            if ((int) $existing['restaurant_id'] !== (int) ($user['restaurant_id'] ?? 0)) {
                sendJson(['error' => 'Forbidden: order belongs to another restaurant'], 403);
            }
            if (!in_array($status, ['Confirmed', 'Preparing', 'Out for Delivery', 'Rejected'], true)) {
                sendJson(['error' => 'Invalid status update for restaurant owner'], 403);
            }
        } elseif ($role === 'rider') {
            if (!in_array($status, ['Out for Delivery', 'Delivered'], true)) {
                sendJson(['error' => 'Riders can only update status to Out for Delivery or Delivered'], 403);
            }
        } elseif ($role !== 'admin') {
            sendJson(['error' => 'Forbidden'], 403);
        }

        if ($role === 'rider' && !empty($user['rider_id'])) {
            $stmt = $pdo->prepare('UPDATE orders SET status = :status, rider_id = :rid WHERE order_id = :order_id');
            $stmt->execute([
                'status' => $status,
                'rid' => (int) $user['rider_id'],
                'order_id' => $orderId,
            ]);
        } else {
            $stmt = $pdo->prepare('UPDATE orders SET status = :status WHERE order_id = :order_id');
            $stmt->execute([
                'status' => $status,
                'order_id' => $orderId,
            ]);
        }

        sendJson([
            'ok' => true,
            'order_id' => $orderId,
            'status' => $status,
        ]);
    }

    sendJson(['error' => 'Method not allowed'], 405);
} catch (Throwable $e) {
    sendJson(['error' => 'Database error', 'message' => $e->getMessage()], 500);
}
