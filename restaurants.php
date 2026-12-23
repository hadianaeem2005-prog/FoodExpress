<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

function saveUploadedRestaurantImage(array $file): string
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        sendJson(['error' => 'Image upload failed. Please try another file.'], 400);
    }

    if (($file['size'] ?? 0) > 5 * 1024 * 1024) {
        sendJson(['error' => 'Image must be smaller than 5 MB.'], 400);
    }

    $tmpPath = (string) ($file['tmp_name'] ?? '');
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $tmpPath !== '' ? (string) $finfo->file($tmpPath) : '';

    $extMap = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    if (!isset($extMap[$mime])) {
        sendJson(['error' => 'Unsupported image type. Please upload JPG, PNG, WebP, or GIF.'], 400);
    }

    $uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'restaurants';

    if (!is_dir($uploadDir) && !mkdir($uploadDir, 0775, true) && !is_dir($uploadDir)) {
        sendJson(['error' => 'Failed to create upload directory.'], 500);
    }

    $filename = 'res_' . bin2hex(random_bytes(8)) . '.' . $extMap[$mime];
    $destPath = $uploadDir . DIRECTORY_SEPARATOR . $filename;

    if (!move_uploaded_file($tmpPath, $destPath)) {
        sendJson(['error' => 'Failed to save uploaded image.'], 500);
    }

    return '/uploads/restaurants/' . $filename;
}

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $user = requireAuth($pdo);

    // Add or update restaurant image
    if ($method === 'POST' || $method === 'PATCH') {
        if (!in_array($user['role'], ['restaurant', 'admin'], true)) {
            sendJson(['error' => 'Forbidden: restaurant owner or admin access required.'], 403);
        }

        $hasFile = isset($_FILES['image']) && is_array($_FILES['image']);
        $body = $hasFile ? $_POST : readJsonBody();

        $restaurantId = isset($body['restaurant_id']) ? (int) $body['restaurant_id'] : 0;
        $clearImage = !empty($body['clear_image']);

        if ($user['role'] === 'restaurant') {
            $ownerResId = (int) ($user['restaurant_id'] ?? 0);

            if ($ownerResId <= 0) {
                sendJson(['error' => 'No restaurant is linked to this owner account yet.'], 404);
            }

            if ($restaurantId > 0 && $restaurantId !== $ownerResId) {
                sendJson(['error' => 'Forbidden: you can only update your own restaurant image.'], 403);
            }

            $restaurantId = $ownerResId;
        }

        if ($restaurantId <= 0) {
            sendJson(['error' => 'Invalid restaurant ID.'], 400);
        }

        $imageUrl = null;

        if (!$clearImage) {
            $imageUrl = $hasFile
                ? saveUploadedRestaurantImage($_FILES['image'])
                : trim((string) ($body['image_url'] ?? ''));

            if ($imageUrl === '') {
                sendJson(['error' => 'Provide an image file or a valid image URL.'], 400);
            }
        }

        $upd = $pdo->prepare(
            'UPDATE restaurants SET image_url = :image_url WHERE restaurant_id = :id'
        );

        $upd->execute([
            'image_url' => $imageUrl,
            'id' => $restaurantId,
        ]);

        if ($upd->rowCount() === 0) {
            $existsStmt = $pdo->prepare(
                'SELECT restaurant_id FROM restaurants WHERE restaurant_id = :id LIMIT 1'
            );
            $existsStmt->execute(['id' => $restaurantId]);

            if (!$existsStmt->fetch()) {
                sendJson(['error' => 'Restaurant not found.'], 404);
            }
        }

        sendJson([
            'ok' => true,
            'restaurant_id' => $restaurantId,
            'image_url' => $imageUrl,
        ]);
    }

    if ($method !== 'GET') {
        sendJson(['error' => 'Method not allowed'], 405);
    }

    $view = $_GET['view'] ?? 'list';
    $isOwnerView = $view === 'owner' || isset($_GET['owner']);

    if ($isOwnerView) {
        if (!in_array($user['role'], ['restaurant', 'admin'], true)) {
            sendJson(['error' => 'Forbidden: restaurant owner access required.'], 403);
        }

        if ($user['role'] === 'restaurant') {
            $resStmt = $pdo->prepare(
                'SELECT restaurant_id, owner_id, name, cuisine, area_name, address,
                        rating, delivery_time_mins, delivery_fee, is_open,
                        approval_status, image_url
                 FROM restaurants
                 WHERE owner_id = :owner_id
                 ORDER BY restaurant_id ASC
                 LIMIT 1'
            );

            $resStmt->execute(['owner_id' => $user['user_id']]);
            $restaurant = $resStmt->fetch();
        } else {
            $restaurantId = isset($_GET['restaurant_id'])
                ? (int) $_GET['restaurant_id']
                : 1;

            $resStmt = $pdo->prepare(
                'SELECT restaurant_id, owner_id, name, cuisine, area_name, address,
                        rating, delivery_time_mins, delivery_fee, is_open,
                        approval_status, image_url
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
                COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Rejected')
                    THEN total_amount ELSE 0 END), 0) AS revenue,
                SUM(CASE WHEN status IN ('Placed', 'Confirmed', 'Preparing',
                    'Out for Delivery') THEN 1 ELSE 0 END) AS active_orders,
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
             LEFT JOIN orders o ON o.order_id = oi.order_id
                AND o.status NOT IN ('Cancelled', 'Rejected')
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
            'SELECT o.order_id, u.full_name AS customer_name,
                    o.total_amount, o.status, o.created_at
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

    $hasReviewsTable = false;
    try {
        $chk = $pdo->query("SHOW TABLES LIKE 'reviews'");
        $hasReviewsTable = (bool) $chk->fetchColumn();
    } catch (Throwable) {
        $hasReviewsTable = false;
    }

    if ($hasReviewsTable) {
        $stmt = $pdo->query(
            "SELECT
                r.restaurant_id AS id,
                r.name,
                r.cuisine,
                r.area_name,
                r.address,
                COALESCE(ROUND(AVG(rv.rating), 1), r.rating) AS rating,
                COALESCE(ROUND(AVG(rv.rating), 1), r.rating) AS avg_rating,
                COUNT(rv.review_id) AS review_count,
                r.delivery_time_mins,
                r.delivery_fee,
                r.is_open,
                r.image_url
             FROM restaurants r
             LEFT JOIN reviews rv ON rv.restaurant_id = r.restaurant_id
             WHERE r.approval_status = 'Approved'
             GROUP BY
                r.restaurant_id, r.name, r.cuisine, r.area_name, r.address,
                r.rating, r.delivery_time_mins, r.delivery_fee, r.is_open, r.image_url
             ORDER BY r.restaurant_id ASC"
        );
    } else {
        $stmt = $pdo->query(
            "SELECT
                restaurant_id AS id,
                name,
                cuisine,
                area_name,
                address,
                rating,
                rating AS avg_rating,
                0 AS review_count,
                delivery_time_mins,
                delivery_fee,
                is_open,
                image_url
             FROM restaurants
             WHERE approval_status = 'Approved'
             ORDER BY restaurant_id ASC"
        );
    }

    $restaurants = array_map(static function (array $row): array {
        $mins = (int) ($row['delivery_time_mins'] ?? 30);
        $low = max(10, $mins - 5);
        $high = $mins + 5;
        $row['id'] = (int) $row['id'];
        $row['rating'] = (float) ($row['rating'] ?? 4.5);
        $row['avg_rating'] = (float) ($row['avg_rating'] ?? $row['rating']);
        $row['review_count'] = (int) ($row['review_count'] ?? 0);
        $row['delivery_time_mins'] = $mins;
        $row['delivery_time'] = "{$low}-{$high} mins";
        $row['delivery_fee'] = (int) ($row['delivery_fee'] ?? 150);
        $row['is_open'] = (int) ($row['is_open'] ?? 1);
        return $row;
    }, $stmt->fetchAll());

    sendJson(['restaurants' => $restaurants]);
} catch (Throwable $e) {
    sendJson([
        'error' => 'Database error',
        'message' => $e->getMessage(),
    ], 500);
}