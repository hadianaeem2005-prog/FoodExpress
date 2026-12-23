<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

function ensureReviewsTable(PDO $pdo): void
{
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS reviews (
            review_id INT AUTO_INCREMENT PRIMARY KEY,
            restaurant_id INT NOT NULL,
            user_id INT NOT NULL,
            reviewer_name VARCHAR(120) NOT NULL,
            rating TINYINT UNSIGNED NOT NULL,
            dish_name VARCHAR(120) DEFAULT NULL,
            comment TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_reviews_restaurant (restaurant_id, created_at),
            INDEX idx_reviews_user (user_id),
            CONSTRAINT fk_reviews_restaurant FOREIGN KEY (restaurant_id)
                REFERENCES restaurants(restaurant_id) ON DELETE CASCADE,
            CONSTRAINT fk_reviews_user FOREIGN KEY (user_id)
                REFERENCES users(user_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
}

try {
    $pdo = getDbConnection();
    ensureReviewsTable($pdo);
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method === 'GET') {
        $restaurantId = isset($_GET['restaurant_id']) ? (int) $_GET['restaurant_id'] : 0;

        // Fetch restaurant list with aggregated review stats
        $resStmt = $pdo->query(
            "SELECT
                r.restaurant_id AS id,
                r.name,
                r.cuisine,
                r.area_name,
                r.image_url,
                r.rating AS base_rating,
                COUNT(rv.review_id) AS review_count,
                COALESCE(ROUND(AVG(rv.rating), 1), r.rating) AS avg_rating
             FROM restaurants r
             LEFT JOIN reviews rv ON rv.restaurant_id = r.restaurant_id
             WHERE r.approval_status = 'Approved'
             GROUP BY r.restaurant_id, r.name, r.cuisine, r.area_name, r.image_url, r.rating
             ORDER BY avg_rating DESC, review_count DESC, r.name ASC"
        );
        $restaurants = array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'name' => $row['name'],
                'cuisine' => $row['cuisine'],
                'area_name' => $row['area_name'],
                'image_url' => $row['image_url'],
                'avg_rating' => (float) $row['avg_rating'],
                'review_count' => (int) $row['review_count'],
            ];
        }, $resStmt->fetchAll());

        // Fetch filtered or all reviews
        if ($restaurantId > 0) {
            $revStmt = $pdo->prepare(
                "SELECT
                    rv.review_id,
                    rv.restaurant_id,
                    r.name AS restaurant_name,
                    rv.user_id,
                    rv.reviewer_name,
                    rv.rating,
                    rv.dish_name,
                    rv.comment,
                    rv.created_at
                 FROM reviews rv
                 JOIN restaurants r ON r.restaurant_id = rv.restaurant_id
                 WHERE rv.restaurant_id = :restaurant_id
                 ORDER BY rv.created_at DESC, rv.review_id DESC"
            );
            $revStmt->execute(['restaurant_id' => $restaurantId]);

            $statsStmt = $pdo->prepare(
                "SELECT
                    COUNT(*) AS total_reviews,
                    COALESCE(ROUND(AVG(rating), 1), 0) AS avg_rating,
                    SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) AS r5,
                    SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) AS r4,
                    SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) AS r3,
                    SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) AS r2,
                    SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS r1
                 FROM reviews
                 WHERE restaurant_id = :restaurant_id"
            );
            $statsStmt->execute(['restaurant_id' => $restaurantId]);
        } else {
            $revStmt = $pdo->query(
                "SELECT
                    rv.review_id,
                    rv.restaurant_id,
                    r.name AS restaurant_name,
                    rv.user_id,
                    rv.reviewer_name,
                    rv.rating,
                    rv.dish_name,
                    rv.comment,
                    rv.created_at
                 FROM reviews rv
                 JOIN restaurants r ON r.restaurant_id = rv.restaurant_id
                 ORDER BY rv.created_at DESC, rv.review_id DESC
                 LIMIT 100"
            );

            $statsStmt = $pdo->query(
                "SELECT
                    COUNT(*) AS total_reviews,
                    COALESCE(ROUND(AVG(rating), 1), 0) AS avg_rating,
                    SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) AS r5,
                    SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) AS r4,
                    SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) AS r3,
                    SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) AS r2,
                    SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS r1
                 FROM reviews"
            );
        }

        $reviews = array_map(static function (array $row): array {
            return [
                'review_id' => (int) $row['review_id'],
                'restaurant_id' => (int) $row['restaurant_id'],
                'restaurant_name' => $row['restaurant_name'],
                'user_id' => (int) $row['user_id'],
                'reviewer_name' => $row['reviewer_name'],
                'rating' => (int) $row['rating'],
                'dish_name' => $row['dish_name'],
                'comment' => $row['comment'],
                'created_at' => $row['created_at'],
            ];
        }, $revStmt->fetchAll());

        $statsRow = $statsStmt->fetch() ?: [];

        sendJson([
            'reviews' => $reviews,
            'restaurants' => $restaurants,
            'summary' => [
                'total_reviews' => (int) ($statsRow['total_reviews'] ?? 0),
                'avg_rating' => (float) ($statsRow['avg_rating'] ?? 0),
                'distribution' => [
                    '5' => (int) ($statsRow['r5'] ?? 0),
                    '4' => (int) ($statsRow['r4'] ?? 0),
                    '3' => (int) ($statsRow['r3'] ?? 0),
                    '2' => (int) ($statsRow['r2'] ?? 0),
                    '1' => (int) ($statsRow['r1'] ?? 0),
                ],
            ],
        ]);
    }

    if ($method === 'POST') {
        $user = requireAuth($pdo);
        $body = readJsonBody();

        $restaurantId = isset($body['restaurant_id']) ? (int) $body['restaurant_id'] : 0;
        $rating = isset($body['rating']) ? (int) $body['rating'] : 0;
        $comment = trim((string) ($body['comment'] ?? ''));
        $dishName = trim((string) ($body['dish_name'] ?? ''));

        if ($restaurantId <= 0) {
            sendJson(['error' => 'Please select a restaurant to review.'], 400);
        }

        if ($rating < 1 || $rating > 5) {
            sendJson(['error' => 'Rating must be between 1 and 5 stars.'], 400);
        }

        if (mb_strlen($comment) < 3) {
            sendJson(['error' => 'Please write a short comment (at least 3 characters).'], 400);
        }

        if (mb_strlen($comment) > 1000) {
            sendJson(['error' => 'Review comment must be 1000 characters or fewer.'], 400);
        }

        if (mb_strlen($dishName) > 120) {
            $dishName = mb_substr($dishName, 0, 120);
        }

        $resCheck = $pdo->prepare(
            'SELECT restaurant_id, name FROM restaurants WHERE restaurant_id = :id LIMIT 1'
        );
        $resCheck->execute(['id' => $restaurantId]);
        $restaurant = $resCheck->fetch();

        if (!$restaurant) {
            sendJson(['error' => 'Selected restaurant was not found.'], 404);
        }

        $reviewerName = trim((string) ($user['full_name'] ?? 'Customer'));
        if ($reviewerName === '') {
            $reviewerName = 'Customer';
        }

        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare(
                'INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
                 VALUES (:restaurant_id, :user_id, :reviewer_name, :rating, :dish_name, :comment)'
            );
            $ins->execute([
                'restaurant_id' => $restaurantId,
                'user_id' => (int) $user['user_id'],
                'reviewer_name' => $reviewerName,
                'rating' => $rating,
                'dish_name' => $dishName !== '' ? $dishName : null,
                'comment' => $comment,
            ]);
            $newReviewId = (int) $pdo->lastInsertId();

            // Sync aggregate rating onto restaurants table
            $aggStmt = $pdo->prepare(
                'SELECT COUNT(*) AS cnt, ROUND(AVG(rating), 1) AS avg_rating
                 FROM reviews
                 WHERE restaurant_id = :id'
            );
            $aggStmt->execute(['id' => $restaurantId]);
            $agg = $aggStmt->fetch() ?: ['cnt' => 1, 'avg_rating' => $rating];

            $upd = $pdo->prepare('UPDATE restaurants SET rating = :rating WHERE restaurant_id = :id');
            $upd->execute([
                'rating' => (float) ($agg['avg_rating'] ?? $rating),
                'id' => $restaurantId,
            ]);

            $pdo->commit();
        } catch (Throwable $inner) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $inner;
        }

        $fetchNew = $pdo->prepare(
            'SELECT review_id, restaurant_id, user_id, reviewer_name, rating, dish_name, comment, created_at
             FROM reviews
             WHERE review_id = :id
             LIMIT 1'
        );
        $fetchNew->execute(['id' => $newReviewId]);
        $created = $fetchNew->fetch();

        sendJson([
            'ok' => true,
            'message' => 'Thank you! Your review has been published.',
            'review' => [
                'review_id' => (int) ($created['review_id'] ?? $newReviewId),
                'restaurant_id' => $restaurantId,
                'restaurant_name' => $restaurant['name'],
                'user_id' => (int) $user['user_id'],
                'reviewer_name' => $reviewerName,
                'rating' => $rating,
                'dish_name' => $dishName !== '' ? $dishName : null,
                'comment' => $comment,
                'created_at' => $created['created_at'] ?? date('Y-m-d H:i:s'),
            ],
            'restaurant_summary' => [
                'restaurant_id' => $restaurantId,
                'avg_rating' => (float) ($agg['avg_rating'] ?? $rating),
                'review_count' => (int) ($agg['cnt'] ?? 1),
            ],
        ], 201);
    }

    sendJson(['error' => 'Method not allowed'], 405);
} catch (Throwable $e) {
    sendJson(['error' => 'Database error', 'message' => $e->getMessage()], 500);
}
