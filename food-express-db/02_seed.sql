USE food_express_db;

-- 1. Sample Users (password placeholder is for local dev testing)
INSERT INTO users (full_name, email, phone, password_hash, role, delivery_address, is_online)
VALUES
  ('Ayesha Tariq', 'ayesha@example.com', '0300-4129876', 'dev_hash_123', 'customer', 'House 42, Block B, Gulberg III, Lahore', 1),
  ('Bilal Ahmed', 'bilal@example.com', '0321-5567890', 'dev_hash_123', 'customer', 'Street 9, Model Town, Lahore', 1),
  ('Zainab Malik', 'zainab@example.com', '0333-9011223', 'dev_hash_123', 'customer', 'DHA Phase 5, Lahore', 1),
  ('Owner Cheezious', 'owner.cheezious@example.com', '0300-1112233', 'dev_hash_123', 'restaurant', 'Main Boulevard, Gulberg III, Lahore', 1),
  ('Hamza Khan', 'hamza.rider@example.com', '0301-7788990', 'dev_hash_123', 'rider', 'Gulberg III, Lahore', 1),
  ('Admin Lead', 'admin@foodexpress.pk', '0300-0000000', 'dev_hash_123', 'admin', 'Lahore HQ', 1);

-- 2. Sample Restaurants
INSERT INTO restaurants (
  owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status
)
VALUES
  (4, 'Cheezious & Burgers', 'Fast Food & Pizza', 'Gulberg III', 'Main Boulevard, Gulberg III, Lahore', 4.8, 30, 150, 1, 'Approved'),
  (NULL, 'Biryani Express', 'Pakistani & Rice', 'Gulberg II', 'MM Alam Road, Gulberg II, Lahore', 4.7, 35, 180, 1, 'Approved'),
  (NULL, 'Broadway Pizza', 'Pizza & Sides', 'Model Town', 'Model Town Link Road, Lahore', 4.9, 40, 200, 1, 'Approved'),
  (NULL, 'Karachi BBQ & Grill', 'BBQ & Grill', 'Model Town', 'Central Market, Model Town, Lahore', 4.6, 35, 160, 1, 'Pending');

-- 3. Sample Menu Items
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available)
VALUES
  (1, 'Crown Crust Pizza (Large)', 'Pizza', 'Cheesy stuffed crust with smoky chicken and special sauce', 1850, 1),
  (1, 'Double Zinger Crunch Burger', 'Burgers', 'Crispy double chicken fillet, cheddar slice, and garlic mayo', 690, 1),
  (1, 'Loaded Peri-Peri Fries', 'Sides', 'Crisp fries topped with spiced peri-peri drizzle and herbs', 450, 1),
  (1, 'Midnight Student Deal', 'Deals', '2 crunch burgers, regular fries, and 2 chilled drinks', 1150, 1),
  (1, 'Mint Margarita Pitcher', 'Drinks', 'Refreshing fresh mint and lime cooler', 380, 0),
  (2, 'Special Chicken Tikka Biryani', 'Rice', 'Aromatic basmati rice layered with spiced chicken tikka', 780, 1),
  (2, 'Raita & Kachumber Salad', 'Sides', 'Fresh yogurt raita and chopped salad bowl', 180, 1),
  (3, 'Oven Baked Wings (8 Pcs)', 'Sides', 'Tender wings baked with signature seasoning', 890, 1);

-- 4. Sample Riders
INSERT INTO riders (user_id, zone, vehicle_info, rating, is_online, approval_status)
VALUES
  (5, 'Gulberg III, Lahore', 'Honda CD-70 (LEB-4912)', 4.9, 1, 'Approved');

-- 5. Sample Orders
INSERT INTO orders (
  customer_id, restaurant_id, rider_id, delivery_address, payment_method, subtotal, delivery_fee, total_amount, status
)
VALUES
  (1, 1, 1, 'House 42, Block B, Gulberg III, Lahore', 'Cash on Delivery', 2300, 150, 2450, 'Placed'),
  (2, 1, 1, 'Street 9, Model Town, Lahore', 'Card / Online', 1380, 150, 1530, 'Confirmed'),
  (3, 2, 1, 'DHA Phase 5, Lahore', 'Cash on Delivery', 1120, 180, 1300, 'Out for Delivery'),
  (1, 3, 1, 'House 42, Block B, Gulberg III, Lahore', 'Cash on Delivery', 2030, 200, 2230, 'Delivered');

-- 6. Sample Order Items
INSERT INTO order_items (order_id, item_id, quantity, unit_price)
VALUES
  (1, 1, 1, 1850),
  (1, 3, 1, 450),
  (2, 2, 2, 690),
  (3, 6, 1, 780),
  (3, 7, 1, 180),
  (4, 8, 2, 890),
  (4, 3, 1, 450);