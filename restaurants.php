<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method !== 'GET') {
        sendJson(['error' => 'Method not allowed'], 405);
    }

    $view = $_GET['view'] ?? 'list';

    if ($view === 'owner') {
        $restaurantId = isset($_GET['restaurant_id']) ? (int) $_GET['restaurant_id'] : 1;

        $resStmt = $pdo->prepare(
            'SELECT restaurant_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status
             FROM restaurants
             WHERE restaurant_id = :id
             LIMIT 1'
        );
        $resStmt->execute(['id' => $restaurantId]);
        $restaurant = $resStmt->fetch();

        if (!$restaurant) {
            sendJson(['error' => 'Restaurant not found'], 404);
        }

        $statsStmt = $pdo->prepare(
            "SELECT
                COUNT(*) AS total_orders,
                COALESCE(SUM(CASE WHEN status != 'Cancelled' AND status != 'Rejected' THEN total_amount ELSE 0 END), 0) AS revenue,
                SUM(CASE WHEN status IN ('Placed', 'Confirmed', 'Preparing', 'Out for Delivery') THEN 1 ELSE 0 END) AS active_orders
             FROM orders
             WHERE restaurant_id = :id"
        );
        $statsStmt->execute(['id' => $restaurantId]);
        $stats = $statsStmt->fetch() ?: [];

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
                'rating' => (float) ($restaurant['rating'] ?? 4.8),
            ],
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