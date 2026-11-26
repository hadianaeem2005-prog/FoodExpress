<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method !== 'GET') {
        sendJson(['error' => 'Method not allowed'], 405);
    }

    $user = requireAuth($pdo);
    $view = $_GET['view'] ?? 'list';
    $isOwnerView = $view === 'owner' || isset($_GET['owner']);

    if ($isOwnerView) {
        if (!in_array($user['role'], ['restaurant', 'admin'], true)) {
            sendJson(['error' => 'Forbidden: restaurant owner access required.'], 403);
        }

        if ($user['role'] === 'restaurant') {
            $resStmt = $pdo->prepare(
                'SELECT restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status
                 FROM restaurants
                 WHERE owner_id = :owner_id
                 ORDER BY restaurant_id ASC
                 LIMIT 1'
            );
            $resStmt->execute(['owner_id' => $user['user_id']]);
            $restaurant = $resStmt->fetch();
        } else {
            $restaurantId = isset($_GET['restaurant_id']) ? (int) $_GET['restaurant_id'] : 1;
            $resStmt = $pdo->prepare(
                'SELECT restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status
                 FROM restaurants
                 WHERE restaurant_id = :id
                 LIMIT 1'
            );
            $resStmt->execute(['id' => $restaurantId]);
            $restaurant = $resStmt->fetch();
        }

        if (!$restaurant) {
            sendJson(['error' => 'No restaurant is linked to this owner account yet.'], 404);
        }

        $restaurantId = (int) $restaurant['restaurant_id'];

        $statsStmt = $pdo->prepare(
            "SELECT
                COUNT(*) AS total_orders,
                COALESCE(SUM(CASE WHEN status != 'Cancelled' AND status != 'Rejected' THEN total_amount ELSE 0 END), 0) AS revenue,
                SUM(CASE WHEN status IN ('Placed', 'Confirmed', 'Preparing', 'Out for Delivery') THEN 1 ELSE 0 END) AS active_orders,
                SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) AS completed_orders
             FROM orders
             WHERE restaurant_id = :id"
        );
        $statsStmt->execute(['id' => $restaurantId]);
        $stats = $statsStmt->fetch() ?: [];

        $topStmt = $pdo->prepare(
            "SELECT
                mi.item_id,
                mi.name,
                COALESCE(SUM(oi.quantity), 0) AS units_sold,
                COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS revenue
             FROM menu_items mi
             LEFT JOIN order_items oi ON oi.item_id = mi.item_id
             LEFT JOIN orders o ON o.order_id = oi.order_id AND o.status NOT IN ('Cancelled', 'Rejected')
             WHERE mi.restaurant_id = :id
             GROUP BY mi.item_id, mi.name
             ORDER BY units_sold DESC, revenue DESC, mi.item_id ASC
             LIMIT 5"
        );
        $topStmt->execute(['id' => $restaurantId]);
        $topDishes = array_map(static function (array $row): array {
            return [
                'item_id' => (int) $row['item_id'],
                'name' => $row['name'],
                'units_sold' => (int) $row['units_sold'],
                'revenue' => (int) $row['revenue'],
            ];
        }, $topStmt->fetchAll());

        $recentStmt = $pdo->prepare(
            'SELECT o.order_id, u.full_name AS customer_name, o.total_amount, o.status, o.created_at
             FROM orders o
             JOIN users u ON u.user_id = o.customer_id
             WHERE o.restaurant_id = :id
             ORDER BY o.order_id DESC
             LIMIT 10'
        );
        $recentStmt->execute(['id' => $restaurantId]);
        $recentOrders = $recentStmt->fetchAll();

        sendJson([
            'restaurant' => $restaurant,
            'stats' => [
                'revenue' => (int) ($stats['revenue'] ?? 0),
                'total_orders' => (int) ($stats['total_orders'] ?? 0),
                'active_orders' => (int) ($stats['active_orders'] ?? 0),
                'completed_today' => (int) ($stats['completed_orders'] ?? 0),
                'avg_rating' => (float) ($restaurant['rating'] ?? 4.8),
                'rating' => (float) ($restaurant['rating'] ?? 4.8),
            ],
            'top_dishes' => $topDishes,
            'recent_orders' => $recentOrders,
        ]);
    }

    $stmt = $pdo->query(
        "SELECT
            restaurant_id AS id,
            name,
            cuisine,
            area_name,
            address,
            rating,
            delivery_time_mins,
            delivery_fee,
            is_open
         FROM restaurants
         WHERE approval_status = 'Approved'
         ORDER BY restaurant_id ASC"
    );

    $restaurants = $stmt->fetchAll();
    sendJson(['restaurants' => $restaurants]);
} catch (Throwable $e) {
    sendJson(['error' => 'Database error', 'message' => $e->getMessage()], 500);
}
