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

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method === 'GET') {
        $scope = $_GET['scope'] ?? 'history';

        if ($scope === 'tracking') {
            $orderId = normalizeOrderId($_GET['order_id'] ?? 0);

            if ($orderId > 0) {
                $stmt = $pdo->prepare(
                    'SELECT
                        o.order_id,
                        r.name AS restaurant_name,
                        r.area_name,
                        o.delivery_address,
                        o.payment_method,
                        o.total_amount,
                        o.status,
                        o.created_at,
                        ru.full_name AS rider_name,
                        rd.vehicle_info AS rider_vehicle
                     FROM orders o
                     JOIN restaurants r ON r.restaurant_id = o.restaurant_id
                     LEFT JOIN riders rd ON rd.rider_id = o.rider_id
                     LEFT JOIN users ru ON ru.user_id = rd.user_id
                     WHERE o.order_id = :order_id
                     LIMIT 1'
                );
                $stmt->execute(['order_id' => $orderId]);
                $order = $stmt->fetch();
            } else {
                $stmt = $pdo->query(
                    'SELECT
                        o.order_id,
                        r.name AS restaurant_name,
                        r.area_name,
                        o.delivery_address,
                        o.payment_method,
                        o.total_amount,
                        o.status,
                        o.created_at,
                        ru.full_name AS rider_name,
                        rd.vehicle_info AS rider_vehicle
                     FROM orders o
                     JOIN restaurants r ON r.restaurant_id = o.restaurant_id
                     LEFT JOIN riders rd ON rd.rider_id = o.rider_id
                     LEFT JOIN users ru ON ru.user_id = rd.user_id
                     ORDER BY o.order_id DESC
                     LIMIT 1'
                );
                $order = $stmt->fetch();
            }

            if (!$order) {
                sendJson(['error' => 'Order not found'], 404);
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
            $restaurantId = isset($_GET['restaurant_id']) ? (int) $_GET['restaurant_id'] : 1;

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
            $orders = $stmt->fetchAll();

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

            sendJson(['orders' => $orders]);
        }

        if ($scope === 'rider') {
            $stmt = $pdo->query(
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
                 ORDER BY o.order_id DESC"
            );
            sendJson(['orders' => $stmt->fetchAll()]);
        }

        // Default: order history
        $customerId = isset($_GET['customer_id']) ? (int) $_GET['customer_id'] : 0;
        if ($customerId > 0) {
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
            $stmt->execute(['customer_id' => $customerId]);
        } else {
            $stmt = $pdo->query(
                'SELECT
                    o.order_id,
                    r.name AS restaurant_name,
                    o.total_amount,
                    o.status,
                    o.created_at
                 FROM orders o
                 JOIN restaurants r ON r.restaurant_id = o.restaurant_id
                 ORDER BY o.order_id DESC'
            );
        }

        $orders = $stmt->fetchAll();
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

        sendJson(['orders' => $orders]);
    }

    if ($method === 'PATCH') {
        $body = readJsonBody();
        $orderId = normalizeOrderId($body['order_id'] ?? $body['id'] ?? 0);
        $status = trim((string) ($body['status'] ?? ''));

        if ($orderId <= 0 || !in_array($status, ALLOWED_ORDER_STATUSES, true)) {
            sendJson(['error' => 'Invalid order_id or status'], 400);
        }

        $stmt = $pdo->prepare('UPDATE orders SET status = :status WHERE order_id = :order_id');
        $stmt->execute([
            'status' => $status,
            'order_id' => $orderId,
        ]);

        if ($stmt->rowCount() === 0) {
            sendJson(['error' => 'Order not found'], 404);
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