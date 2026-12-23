<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

function resolveOwnerRestaurantId(PDO $pdo, array $user, int $fallbackId = 0): int
{
    if ($user['role'] === 'restaurant') {
        $stmt = $pdo->prepare(
            'SELECT restaurant_id FROM restaurants WHERE owner_id = :owner_id ORDER BY restaurant_id ASC LIMIT 1'
        );
        $stmt->execute(['owner_id' => $user['user_id']]);
        $row = $stmt->fetch();
        if (!$row) {
            sendJson(['error' => 'No restaurant linked to your owner account'], 404);
        }
        return (int) $row['restaurant_id'];
    }

    return $fallbackId > 0 ? $fallbackId : 1;
}

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method === 'GET') {
        $user = requireAuth($pdo);
        $restaurantId = isset($_GET['restaurant_id']) ? (int) $_GET['restaurant_id'] : 0;

        if ($user['role'] === 'restaurant' && ($restaurantId <= 0 || ($_GET['scope'] ?? '') === 'owner')) {
            $restaurantId = resolveOwnerRestaurantId($pdo, $user);
        }

        $cols = [];
        try {
            $colRows = $pdo->query('SHOW COLUMNS FROM menu_items')->fetchAll();
            foreach ($colRows as $col) {
                if (isset($col['Field'])) {
                    $cols[(string) $col['Field']] = true;
                }
            }
        } catch (Throwable) {
            $cols = [];
        }

        $extraSelect = '';
        $extraSelect .= isset($cols['image_url']) ? ', image_url' : ', NULL AS image_url';
        $extraSelect .= isset($cols['prep_time_mins']) ? ', prep_time_mins' : ', 20 AS prep_time_mins';
        $extraSelect .= isset($cols['dietary_tags']) ? ', dietary_tags' : ", '' AS dietary_tags";
        $extraSelect .= isset($cols['is_popular']) ? ', is_popular' : ', 0 AS is_popular';

        if ($restaurantId > 0) {
            $stmt = $pdo->prepare(
                "SELECT item_id AS id, restaurant_id, name, category, description, price, is_available{$extraSelect}
                 FROM menu_items
                 WHERE restaurant_id = :restaurant_id
                 ORDER BY category ASC, item_id ASC"
            );
            $stmt->execute(['restaurant_id' => $restaurantId]);
        } else {
            $stmt = $pdo->query(
                "SELECT item_id AS id, restaurant_id, name, category, description, price, is_available{$extraSelect}
                 FROM menu_items
                 ORDER BY restaurant_id ASC, item_id ASC"
            );
        }

        sendJson(['items' => $stmt->fetchAll()]);
    }

    if ($method === 'POST') {
        $user = requireAuth($pdo, ['restaurant', 'admin']);
        $body = readJsonBody();
        $requestedRestaurantId = isset($body['restaurant_id']) ? (int) $body['restaurant_id'] : 0;
        $restaurantId = resolveOwnerRestaurantId($pdo, $user, $requestedRestaurantId);

        $name = trim((string) ($body['name'] ?? ''));
        $category = trim((string) ($body['category'] ?? 'Specials'));
        $description = trim((string) ($body['description'] ?? 'Freshly prepared item'));
        $price = isset($body['price']) ? (int) $body['price'] : 0;
        $isAvailable = isset($body['is_available']) ? (int) (bool) $body['is_available'] : 1;

        if ($restaurantId <= 0 || $name === '' || $price <= 0) {
            sendJson(['error' => 'restaurant_id, name, and positive price are required'], 400);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available)
             VALUES (:restaurant_id, :name, :category, :description, :price, :is_available)'
        );
        $stmt->execute([
            'restaurant_id' => $restaurantId,
            'name' => $name,
            'category' => $category !== '' ? $category : 'Specials',
            'description' => $description !== '' ? $description : 'Freshly prepared item',
            'price' => $price,
            'is_available' => $isAvailable,
        ]);

        $newId = (int) $pdo->lastInsertId();
        sendJson([
            'ok' => true,
            'item' => [
                'id' => $newId,
                'restaurant_id' => $restaurantId,
                'name' => $name,
                'category' => $category !== '' ? $category : 'Specials',
                'description' => $description !== '' ? $description : 'Freshly prepared item',
                'price' => $price,
                'is_available' => $isAvailable,
            ],
        ], 201);
    }

    if ($method === 'PATCH') {
        $user = requireAuth($pdo, ['restaurant', 'admin']);
        $body = readJsonBody();
        $itemId = isset($body['item_id']) ? (int) $body['item_id'] : (int) ($body['id'] ?? 0);

        if ($itemId <= 0) {
            sendJson(['error' => 'Valid item_id is required'], 400);
        }

        if ($user['role'] === 'restaurant') {
            $ownerRestaurantId = resolveOwnerRestaurantId($pdo, $user);
            $check = $pdo->prepare('SELECT restaurant_id FROM menu_items WHERE item_id = :id LIMIT 1');
            $check->execute(['id' => $itemId]);
            $existing = $check->fetch();
            if (!$existing) {
                sendJson(['error' => 'Menu item not found'], 404);
            }
            if ((int) $existing['restaurant_id'] !== $ownerRestaurantId) {
                sendJson(['error' => 'Forbidden: item belongs to another restaurant'], 403);
            }
        }

        $fields = [];
        $params = ['item_id' => $itemId];

        if (array_key_exists('price', $body)) {
            $price = (int) $body['price'];
            if ($price <= 0) {
                sendJson(['error' => 'Price must be greater than 0'], 400);
            }
            $fields[] = 'price = :price';
            $params['price'] = $price;
        }

        if (array_key_exists('is_available', $body)) {
            $fields[] = 'is_available = :is_available';
            $params['is_available'] = (int) (bool) $body['is_available'];
        }

        if (array_key_exists('name', $body) && trim((string) $body['name']) !== '') {
            $fields[] = 'name = :name';
            $params['name'] = trim((string) $body['name']);
        }

        if (array_key_exists('category', $body) && trim((string) $body['category']) !== '') {
            $fields[] = 'category = :category';
            $params['category'] = trim((string) $body['category']);
        }

        if (count($fields) === 0) {
            sendJson(['error' => 'No updatable fields provided'], 400);
        }

        $sql = 'UPDATE menu_items SET ' . implode(', ', $fields) . ' WHERE item_id = :item_id';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        sendJson(['ok' => true, 'id' => $itemId]);
    }

    if ($method === 'DELETE') {
        $user = requireAuth($pdo, ['restaurant', 'admin']);
        $body = readJsonBody();
        $itemId = isset($_GET['item_id'])
            ? (int) $_GET['item_id']
            : (int) ($body['item_id'] ?? $body['id'] ?? 0);

        if ($itemId <= 0) {
            sendJson(['error' => 'Valid item_id is required'], 400);
        }

        if ($user['role'] === 'restaurant') {
            $ownerRestaurantId = resolveOwnerRestaurantId($pdo, $user);
            $check = $pdo->prepare('SELECT restaurant_id FROM menu_items WHERE item_id = :id LIMIT 1');
            $check->execute(['id' => $itemId]);
            $existing = $check->fetch();
            if (!$existing) {
                sendJson(['error' => 'Menu item not found'], 404);
            }
            if ((int) $existing['restaurant_id'] !== $ownerRestaurantId) {
                sendJson(['error' => 'Forbidden: item belongs to another restaurant'], 403);
            }
        }

        $stmt = $pdo->prepare('DELETE FROM menu_items WHERE item_id = :item_id');
        $stmt->execute(['item_id' => $itemId]);

        if ($stmt->rowCount() === 0) {
            sendJson(['error' => 'Menu item not found'], 404);
        }

        sendJson(['ok' => true, 'deleted_id' => $itemId]);
    }

    sendJson(['error' => 'Method not allowed'], 405);
} catch (Throwable $e) {
    sendJson(['error' => 'Database error', 'message' => $e->getMessage()], 500);
}
