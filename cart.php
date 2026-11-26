<?php

declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method !== 'POST') {
        sendJson(['error' => 'Method not allowed'], 405);
    }

    $user = requireAuth($pdo, ['customer']);
    $body = readJsonBody();
    $action = trim((string) ($body['action'] ?? 'place_order'));

    if ($action !== 'place_order') {
        sendJson(['error' => 'Unsupported cart action'], 400);
    }

    $items = $body['items'] ?? [];
    if (!is_array($items) || count($items) === 0) {
        sendJson(['error' => 'Your cart is empty'], 400);
    }

    $deliveryAddress = trim((string) ($body['delivery_address'] ?? $user['delivery_address'] ?? ''));
    if ($deliveryAddress === '') {
        sendJson(['error' => 'Delivery address is required'], 400);
    }

    $paymentMethod = trim((string) ($body['payment_method'] ?? 'Cash on Delivery'));
    $restaurantId = isset($body['restaurant_id']) ? (int) $body['restaurant_id'] : 0;

    $itemIds = [];
    $qtyByItemId = [];
    foreach ($items as $entry) {
        if (!is_array($entry)) {
            continue;
        }
        $itemId = (int) ($entry['item_id'] ?? $entry['id'] ?? 0);
        $qty = max(1, (int) ($entry['qty'] ?? $entry['quantity'] ?? 1));
        if ($itemId > 0) {
            $itemIds[] = $itemId;
            $qtyByItemId[$itemId] = ($qtyByItemId[$itemId] ?? 0) + $qty;
        }
    }

    if (count($itemIds) === 0) {
        sendJson(['error' => 'No valid menu items provided'], 400);
    }

    $placeholders = implode(',', array_fill(0, count($itemIds), '?'));
    $menuStmt = $pdo->prepare(
        "SELECT item_id, restaurant_id, price, is_available
         FROM menu_items
         WHERE item_id IN ({$placeholders})"
    );
    $menuStmt->execute(array_values(array_unique($itemIds)));
    $dbItems = $menuStmt->fetchAll();

    if (count($dbItems) === 0) {
        sendJson(['error' => 'Selected menu items were not found'], 404);
    }

    $resolvedRestaurantId = $restaurantId > 0 ? $restaurantId : (int) $dbItems[0]['restaurant_id'];
    $resStmt = $pdo->prepare(
        'SELECT restaurant_id, delivery_fee FROM restaurants WHERE restaurant_id = :id LIMIT 1'
    );
    $resStmt->execute(['id' => $resolvedRestaurantId]);
    $restaurant = $resStmt->fetch();
    if (!$restaurant) {
        sendJson(['error' => 'Selected restaurant not found'], 404);
    }

    $subtotal = 0;
    $orderLines = [];
    foreach ($dbItems as $dbItem) {
        $id = (int) $dbItem['item_id'];
        $qty = $qtyByItemId[$id] ?? 0;
        if ($qty <= 0) {
            continue;
        }
        $unitPrice = (int) $dbItem['price'];
        $subtotal += $unitPrice * $qty;
        $orderLines[] = [
            'item_id' => $id,
            'quantity' => $qty,
            'unit_price' => $unitPrice,
        ];
    }

    $deliveryFee = (int) ($restaurant['delivery_fee'] ?? 150);
    $totalAmount = $subtotal + $deliveryFee;

    $pdo->beginTransaction();
    try {
        $orderStmt = $pdo->prepare(
            "INSERT INTO orders (
                customer_id, restaurant_id, rider_id, delivery_address,
                payment_method, subtotal, delivery_fee, total_amount, status
             )
             VALUES (
                :customer_id, :restaurant_id, NULL, :delivery_address,
                :payment_method, :subtotal, :delivery_fee, :total_amount, 'Placed'
             )"
        );
        $orderStmt->execute([
            'customer_id' => $user['user_id'],
            'restaurant_id' => $resolvedRestaurantId,
            'delivery_address' => $deliveryAddress,
            'payment_method' => $paymentMethod !== '' ? $paymentMethod : 'Cash on Delivery',
            'subtotal' => $subtotal,
            'delivery_fee' => $deliveryFee,
            'total_amount' => $totalAmount,
        ]);

        $orderId = (int) $pdo->lastInsertId();

        $lineStmt = $pdo->prepare(
            'INSERT INTO order_items (order_id, item_id, quantity, unit_price)
             VALUES (:order_id, :item_id, :quantity, :unit_price)'
        );
        foreach ($orderLines as $line) {
            $lineStmt->execute([
                'order_id' => $orderId,
                'item_id' => $line['item_id'],
                'quantity' => $line['quantity'],
                'unit_price' => $line['unit_price'],
            ]);
        }

        $pdo->commit();
    } catch (Throwable $inner) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $inner;
    }

    sendJson([
        'ok' => true,
        'order_id' => $orderId,
        'subtotal' => $subtotal,
        'delivery_fee' => $deliveryFee,
        'total_amount' => $totalAmount,
        'status' => 'Placed',
    ], 201);
} catch (Throwable $e) {
    sendJson(['error' => 'Database error', 'message' => $e->getMessage()], 500);
}
