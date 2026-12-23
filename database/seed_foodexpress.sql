-- =============================================================================
-- FoodExpress Localhost Idempotent Seed & Schema Upgrade Script (MySQL/XAMPP)
-- Seeds 14 distinct restaurants, 140 expanded menu items (unique local images),
-- demo users (verified, password for ALL demo accounts: 123456), & 28 reviews.
-- Safe to re-run multiple times without duplicating rows.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS food_express_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE food_express_db;

-- 1. Ensure optional columns exist on menu_items (idempotent)
SET @col_check = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'menu_items' AND COLUMN_NAME = 'image_url'
);
SET @sql = IF(@col_check = 0, 'ALTER TABLE menu_items ADD COLUMN image_url VARCHAR(500) DEFAULT NULL AFTER is_available', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_check = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'menu_items' AND COLUMN_NAME = 'prep_time_mins'
);
SET @sql = IF(@col_check = 0, 'ALTER TABLE menu_items ADD COLUMN prep_time_mins INT NOT NULL DEFAULT 20 AFTER image_url', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_check = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'menu_items' AND COLUMN_NAME = 'dietary_tags'
);
SET @sql = IF(@col_check = 0, 'ALTER TABLE menu_items ADD COLUMN dietary_tags VARCHAR(200) NOT NULL DEFAULT "" AFTER prep_time_mins', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_check = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'menu_items' AND COLUMN_NAME = 'is_popular'
);
SET @sql = IF(@col_check = 0, 'ALTER TABLE menu_items ADD COLUMN is_popular TINYINT(1) NOT NULL DEFAULT 0 AFTER dietary_tags', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. Ensure reviews table exists (idempotent)
CREATE TABLE IF NOT EXISTS reviews (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Upsert verified demo users (Demo password for all accounts: 123456)
INSERT INTO users (full_name, email, phone, phone_normalized, password_hash, role, delivery_address, is_online, auth_provider, email_verified_at)
VALUES
  ('Ayesha Tariq', 'ayesha@example.com', '0300-4129876', '+923004129876', '$2y$12$7lJLkh2iRxumMmzw6qKTCuqbyOFyWIbgrwbHxbtIHf4zRJuN0ldwm', 'customer', 'House 42, Block B, Gulberg III, Lahore', 1, 'local', NOW()),
  ('Bilal Ahmed', 'bilal@example.com', '0321-5567890', '+923215567890', '$2y$12$7lJLkh2iRxumMmzw6qKTCuqbyOFyWIbgrwbHxbtIHf4zRJuN0ldwm', 'customer', 'Street 9, Model Town, Lahore', 1, 'local', NOW()),
  ('Zainab Malik', 'zainab@example.com', '0333-9011223', '+923339011223', '$2y$12$7lJLkh2iRxumMmzw6qKTCuqbyOFyWIbgrwbHxbtIHf4zRJuN0ldwm', 'customer', 'DHA Phase 5, Lahore', 1, 'local', NOW()),
  ('Owner Ember Kitchen', 'owner.cheezious@example.com', '0300-1112233', '+923001112233', '$2y$12$7lJLkh2iRxumMmzw6qKTCuqbyOFyWIbgrwbHxbtIHf4zRJuN0ldwm', 'restaurant', 'Main Boulevard, Gulberg III, Lahore', 1, 'local', NOW()),
  ('Hamza Khan', 'hamza.rider@example.com', '0301-7788990', '+923017788990', '$2y$12$7lJLkh2iRxumMmzw6qKTCuqbyOFyWIbgrwbHxbtIHf4zRJuN0ldwm', 'rider', 'Gulberg III, Lahore', 1, 'local', NOW()),
  ('Admin Lead', 'admin@foodexpress.pk', '0300-0000000', '+923000000000', '$2y$12$7lJLkh2iRxumMmzw6qKTCuqbyOFyWIbgrwbHxbtIHf4zRJuN0ldwm', 'admin', 'Lahore HQ', 1, 'local', NOW())
ON DUPLICATE KEY UPDATE
  password_hash = VALUES(password_hash),
  email_verified_at = COALESCE(email_verified_at, NOW()),
  phone_normalized = COALESCE(phone_normalized, VALUES(phone_normalized));

-- Store resolved user IDs safely
SET @u_ayesha := (SELECT user_id FROM users WHERE email = 'ayesha@example.com' LIMIT 1);
SET @u_bilal  := (SELECT user_id FROM users WHERE email = 'bilal@example.com' LIMIT 1);
SET @u_zainab := (SELECT user_id FROM users WHERE email = 'zainab@example.com' LIMIT 1);
SET @u_owner  := (SELECT user_id FROM users WHERE email = 'owner.cheezious@example.com' LIMIT 1);
SET @u_rider  := (SELECT user_id FROM users WHERE email = 'hamza.rider@example.com' LIMIT 1);

-- Ensure rider profile exists for Hamza
INSERT INTO riders (user_id, zone, vehicle_info, rating, is_online, approval_status)
SELECT @u_rider, 'Gulberg III, Lahore', 'Honda CD-70 (LEB-4912)', 4.9, 1, 'Approved'
WHERE @u_rider IS NOT NULL AND NOT EXISTS (SELECT 1 FROM riders WHERE user_id = @u_rider);

-- 4. Seed 14 distinct Approved restaurants with unique local images
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (1, @u_owner, 'Ember Smash Burgers', 'Burgers & American', 'Gulberg III', 'Main Boulevard, Gulberg III, Lahore', 4.7, 25, 140, 1, 'Approved', '/assets/images/restaurants/ember-smash-burgers.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (2, NULL, 'Napoli Woodfire', 'Pizza & Italian', 'MM Alam Road', '48-C MM Alam Road, Gulberg II, Lahore', 4.7, 32, 160, 1, 'Approved', '/assets/images/restaurants/napoli-woodfire.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (3, NULL, 'Karakoram Biryani House', 'Biryani & Desi', 'Model Town', 'Link Road, Block C, Model Town, Lahore', 4.7, 30, 150, 1, 'Approved', '/assets/images/restaurants/karakoram-biryani-house.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (4, NULL, 'Kuro Sushi Bar', 'Sushi & Japanese', 'DHA Phase 5', 'Sector M Commercial, DHA Phase 5, Lahore', 4.7, 35, 200, 1, 'Approved', '/assets/images/restaurants/kuro-sushi-bar.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (5, NULL, 'Akari Ramen House', 'Ramen & Noodles', 'Gulberg II', 'Main Market, Gulberg II, Lahore', 4.7, 32, 170, 1, 'Approved', '/assets/images/restaurants/akari-ramen-house.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (6, NULL, 'Smokehouse BBQ Co.', 'BBQ & Grill', 'Johar Town', 'G-1 Market Road, Johar Town, Lahore', 4.7, 38, 180, 1, 'Approved', '/assets/images/restaurants/smokehouse-bbq-co.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (7, NULL, 'Verde Grain & Bowls', 'Bowls & Healthy', 'DHA Phase 6', 'Main Boulevard, DHA Phase 6, Lahore', 4.7, 26, 140, 1, 'Approved', '/assets/images/restaurants/verde-grain-bowls.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (8, NULL, 'Velour Dessert Atelier', 'Desserts & Bakery', 'Gulberg III', 'Hali Road, Gulberg III, Lahore', 4.7, 24, 130, 1, 'Approved', '/assets/images/restaurants/velour-dessert-atelier.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (9, NULL, 'Roast & Ritual Cafe', 'Cafe & Coffee', 'Liberty Market', 'Roundabout Block A, Liberty Market, Lahore', 4.7, 22, 120, 1, 'Approved', '/assets/images/restaurants/roast-and-ritual-cafe.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (10, NULL, 'Spice Route Karahi', 'Pakistani & Karahi', 'Fortress Stadium', 'Food Street Lane, Fortress Stadium, Lahore', 4.7, 36, 170, 1, 'Approved', '/assets/images/restaurants/spice-route-karahi.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (11, NULL, 'Bao & Wok Kitchen', 'Chinese & Asian', 'Cavalry Ground', 'Commercial Area, Cavalry Ground, Lahore', 4.7, 30, 160, 1, 'Approved', '/assets/images/restaurants/bao-and-wok-kitchen.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (12, NULL, 'Saffron Taco Lab', 'Tacos & Mexican', 'DHA Phase 4', 'Commercial Sector FF, DHA Phase 4, Lahore', 4.7, 27, 150, 1, 'Approved', '/assets/images/restaurants/saffron-taco-lab.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (13, NULL, 'Cedar Mezze Grill', 'Mediterranean & Wraps', 'Cantt', 'Sarwar Road, Cantt, Lahore', 4.7, 29, 150, 1, 'Approved', '/assets/images/restaurants/cedar-mezze-grill.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);
INSERT INTO restaurants (restaurant_id, owner_id, name, cuisine, area_name, address, rating, delivery_time_mins, delivery_fee, is_open, approval_status, image_url)
VALUES (14, NULL, 'Golden Crisp Chicken', 'Crispy Chicken & Fast Food', 'Faisal Town', 'Main Boulevard, Faisal Town, Lahore', 4.7, 23, 120, 1, 'Approved', '/assets/images/restaurants/golden-crisp-chicken.jpg')
ON DUPLICATE KEY UPDATE owner_id = COALESCE(VALUES(owner_id), owner_id), name = VALUES(name), cuisine = VALUES(cuisine), area_name = VALUES(area_name), address = VALUES(address), delivery_time_mins = VALUES(delivery_time_mins), delivery_fee = VALUES(delivery_fee), is_open = 1, approval_status = 'Approved', image_url = VALUES(image_url);

-- 5. Seed 140 expanded menu items (10 per restaurant across Starters, Mains, Sides, Drinks, Desserts)
-- Clean upsert by (restaurant_id, name) so re-running never duplicates menu items.

-- Menu for Ember Smash Burgers (ID 1)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 1, 'Crispy Jalapeño Poppers', 'Starters', 'Cheddar-stuffed jalapeños in crisp panko crumb with chipotle ranch.', 540, 1, '/assets/images/items/ember-smash-burgers-01.jpg', 12, 'Vegetarian,Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 1 AND name = 'Crispy Jalapeño Poppers');
UPDATE menu_items SET category = 'Starters', description = 'Cheddar-stuffed jalapeños in crisp panko crumb with chipotle ranch.', price = 540, image_url = '/assets/images/items/ember-smash-burgers-01.jpg', prep_time_mins = 12, dietary_tags = 'Vegetarian,Spicy', is_popular = 0 WHERE restaurant_id = 1 AND name = 'Crispy Jalapeño Poppers';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 1, 'Smoked Wings (6 Pcs)', 'Starters', 'Dry-rubbed chicken wings glazed with honey hickory BBQ.', 690, 1, '/assets/images/items/ember-smash-burgers-02.jpg', 15, 'Halal,High Protein', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 1 AND name = 'Smoked Wings (6 Pcs)');
UPDATE menu_items SET category = 'Starters', description = 'Dry-rubbed chicken wings glazed with honey hickory BBQ.', price = 690, image_url = '/assets/images/items/ember-smash-burgers-02.jpg', prep_time_mins = 15, dietary_tags = 'Halal,High Protein', is_popular = 1 WHERE restaurant_id = 1 AND name = 'Smoked Wings (6 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 1, 'Double Ember Smash Burger', 'Mains', 'Two seared prime beef patties, aged cheddar, charred onions, house sauce.', 890, 1, '/assets/images/items/ember-smash-burgers-03.jpg', 16, 'Halal,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 1 AND name = 'Double Ember Smash Burger');
UPDATE menu_items SET category = 'Mains', description = 'Two seared prime beef patties, aged cheddar, charred onions, house sauce.', price = 890, image_url = '/assets/images/items/ember-smash-burgers-03.jpg', prep_time_mins = 16, dietary_tags = 'Halal,Chef Special', is_popular = 1 WHERE restaurant_id = 1 AND name = 'Double Ember Smash Burger';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 1, 'Truffle Mushroom Swiss', 'Mains', 'Juicy beef patty topped with garlic roasted mushrooms and melted Swiss.', 980, 1, '/assets/images/items/ember-smash-burgers-04.jpg', 18, 'Halal', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 1 AND name = 'Truffle Mushroom Swiss');
UPDATE menu_items SET category = 'Mains', description = 'Juicy beef patty topped with garlic roasted mushrooms and melted Swiss.', price = 980, image_url = '/assets/images/items/ember-smash-burgers-04.jpg', prep_time_mins = 18, dietary_tags = 'Halal', is_popular = 0 WHERE restaurant_id = 1 AND name = 'Truffle Mushroom Swiss';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 1, 'Buttermilk Nash Chicken', 'Mains', 'Crispy spicy chicken thigh, slaw, pickles, and smoky mayo on brioche.', 820, 1, '/assets/images/items/ember-smash-burgers-05.jpg', 16, 'Halal,Spicy', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 1 AND name = 'Buttermilk Nash Chicken');
UPDATE menu_items SET category = 'Mains', description = 'Crispy spicy chicken thigh, slaw, pickles, and smoky mayo on brioche.', price = 820, image_url = '/assets/images/items/ember-smash-burgers-05.jpg', prep_time_mins = 16, dietary_tags = 'Halal,Spicy', is_popular = 1 WHERE restaurant_id = 1 AND name = 'Buttermilk Nash Chicken';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 1, 'Loaded Truffle Fries', 'Sides', 'Double-fried russet fries tossed with parmesan, parsley, and truffle oil.', 480, 1, '/assets/images/items/ember-smash-burgers-06.jpg', 10, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 1 AND name = 'Loaded Truffle Fries');
UPDATE menu_items SET category = 'Sides', description = 'Double-fried russet fries tossed with parmesan, parsley, and truffle oil.', price = 480, image_url = '/assets/images/items/ember-smash-burgers-06.jpg', prep_time_mins = 10, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 1 AND name = 'Loaded Truffle Fries';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 1, 'Beer-Battered Onion Rings', 'Sides', 'Thick sweet onion rings fried golden and served with smoked dip.', 420, 1, '/assets/images/items/ember-smash-burgers-07.jpg', 10, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 1 AND name = 'Beer-Battered Onion Rings');
UPDATE menu_items SET category = 'Sides', description = 'Thick sweet onion rings fried golden and served with smoked dip.', price = 420, image_url = '/assets/images/items/ember-smash-burgers-07.jpg', prep_time_mins = 10, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 1 AND name = 'Beer-Battered Onion Rings';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 1, 'Salted Caramel Thick Shake', 'Drinks', 'Velvety vanilla bean ice cream blended with burnt caramel drizzle.', 520, 1, '/assets/images/items/ember-smash-burgers-08.jpg', 6, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 1 AND name = 'Salted Caramel Thick Shake');
UPDATE menu_items SET category = 'Drinks', description = 'Velvety vanilla bean ice cream blended with burnt caramel drizzle.', price = 520, image_url = '/assets/images/items/ember-smash-burgers-08.jpg', prep_time_mins = 6, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 1 AND name = 'Salted Caramel Thick Shake';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 1, 'Craft Mint Lime Fizz', 'Drinks', 'Fresh muddled mint, lime juice, and sparkling soda over crushed ice.', 320, 1, '/assets/images/items/ember-smash-burgers-09.jpg', 5, 'Vegan,Refreshing', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 1 AND name = 'Craft Mint Lime Fizz');
UPDATE menu_items SET category = 'Drinks', description = 'Fresh muddled mint, lime juice, and sparkling soda over crushed ice.', price = 320, image_url = '/assets/images/items/ember-smash-burgers-09.jpg', prep_time_mins = 5, dietary_tags = 'Vegan,Refreshing', is_popular = 0 WHERE restaurant_id = 1 AND name = 'Craft Mint Lime Fizz';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 1, 'Warm Skillet Brownie', 'Desserts', 'Fudgy dark chocolate brownie topped with vanilla gelato and fudge.', 590, 1, '/assets/images/items/ember-smash-burgers-10.jpg', 10, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 1 AND name = 'Warm Skillet Brownie');
UPDATE menu_items SET category = 'Desserts', description = 'Fudgy dark chocolate brownie topped with vanilla gelato and fudge.', price = 590, image_url = '/assets/images/items/ember-smash-burgers-10.jpg', prep_time_mins = 10, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 1 AND name = 'Warm Skillet Brownie';

-- Menu for Napoli Woodfire (ID 2)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 2, 'Garlic Herb Knots', 'Starters', 'Stone-baked dough knots brushed with roasted garlic butter and oregano.', 460, 1, '/assets/images/items/napoli-woodfire-01.jpg', 12, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 2 AND name = 'Garlic Herb Knots');
UPDATE menu_items SET category = 'Starters', description = 'Stone-baked dough knots brushed with roasted garlic butter and oregano.', price = 460, image_url = '/assets/images/items/napoli-woodfire-01.jpg', prep_time_mins = 12, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 2 AND name = 'Garlic Herb Knots';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 2, 'Burrata Bruschetta', 'Starters', 'Charred sourdough with heirloom tomatoes, basil oil, and creamy burrata.', 740, 1, '/assets/images/items/napoli-woodfire-02.jpg', 10, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 2 AND name = 'Burrata Bruschetta');
UPDATE menu_items SET category = 'Starters', description = 'Charred sourdough with heirloom tomatoes, basil oil, and creamy burrata.', price = 740, image_url = '/assets/images/items/napoli-woodfire-02.jpg', prep_time_mins = 10, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 2 AND name = 'Burrata Bruschetta';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 2, 'Woodfire Margherita DOC', 'Mains', 'San Marzano tomatoes, fior di latte mozzarella, fresh basil, olive oil.', 1590, 1, '/assets/images/items/napoli-woodfire-03.jpg', 18, 'Vegetarian,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 2 AND name = 'Woodfire Margherita DOC');
UPDATE menu_items SET category = 'Mains', description = 'San Marzano tomatoes, fior di latte mozzarella, fresh basil, olive oil.', price = 1590, image_url = '/assets/images/items/napoli-woodfire-03.jpg', prep_time_mins = 18, dietary_tags = 'Vegetarian,Chef Special', is_popular = 1 WHERE restaurant_id = 2 AND name = 'Woodfire Margherita DOC';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 2, 'Diavola Pepperoni Pizza', 'Mains', 'Spicy beef pepperoni cups, mozzarella, chili honey drizzle on blistered crust.', 1890, 1, '/assets/images/items/napoli-woodfire-04.jpg', 20, 'Halal,Spicy', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 2 AND name = 'Diavola Pepperoni Pizza');
UPDATE menu_items SET category = 'Mains', description = 'Spicy beef pepperoni cups, mozzarella, chili honey drizzle on blistered crust.', price = 1890, image_url = '/assets/images/items/napoli-woodfire-04.jpg', prep_time_mins = 20, dietary_tags = 'Halal,Spicy', is_popular = 1 WHERE restaurant_id = 2 AND name = 'Diavola Pepperoni Pizza';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 2, 'Truffle Chicken Alfredo', 'Mains', 'Ribbon fettuccine in silky parmesan cream with grilled herb chicken.', 1450, 1, '/assets/images/items/napoli-woodfire-05.jpg', 20, 'Halal', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 2 AND name = 'Truffle Chicken Alfredo');
UPDATE menu_items SET category = 'Mains', description = 'Ribbon fettuccine in silky parmesan cream with grilled herb chicken.', price = 1450, image_url = '/assets/images/items/napoli-woodfire-05.jpg', prep_time_mins = 20, dietary_tags = 'Halal', is_popular = 0 WHERE restaurant_id = 2 AND name = 'Truffle Chicken Alfredo';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 2, 'Rosemary Focaccia Strip', 'Sides', 'Crisp wood-fired flatbread finished with sea salt and rosemary oil.', 420, 1, '/assets/images/items/napoli-woodfire-06.jpg', 10, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 2 AND name = 'Rosemary Focaccia Strip');
UPDATE menu_items SET category = 'Sides', description = 'Crisp wood-fired flatbread finished with sea salt and rosemary oil.', price = 420, image_url = '/assets/images/items/napoli-woodfire-06.jpg', prep_time_mins = 10, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 2 AND name = 'Rosemary Focaccia Strip';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 2, 'Roasted Caesar Side Salad', 'Sides', 'Crisp romaine, shaved parmesan, garlic croutons, tangy house dressing.', 540, 1, '/assets/images/items/napoli-woodfire-07.jpg', 8, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 2 AND name = 'Roasted Caesar Side Salad');
UPDATE menu_items SET category = 'Sides', description = 'Crisp romaine, shaved parmesan, garlic croutons, tangy house dressing.', price = 540, image_url = '/assets/images/items/napoli-woodfire-07.jpg', prep_time_mins = 8, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 2 AND name = 'Roasted Caesar Side Salad';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 2, 'Blood Orange Pellegrino', 'Drinks', 'Chilled Italian sparkling citrus soda served with fresh orange wheel.', 390, 1, '/assets/images/items/napoli-woodfire-08.jpg', 4, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 2 AND name = 'Blood Orange Pellegrino');
UPDATE menu_items SET category = 'Drinks', description = 'Chilled Italian sparkling citrus soda served with fresh orange wheel.', price = 390, image_url = '/assets/images/items/napoli-woodfire-08.jpg', prep_time_mins = 4, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 2 AND name = 'Blood Orange Pellegrino';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 2, 'Iced Peach Espresso Tonic', 'Drinks', 'Bright peach infusion layered over crisp tonic and dark roast shot.', 480, 1, '/assets/images/items/napoli-woodfire-09.jpg', 5, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 2 AND name = 'Iced Peach Espresso Tonic');
UPDATE menu_items SET category = 'Drinks', description = 'Bright peach infusion layered over crisp tonic and dark roast shot.', price = 480, image_url = '/assets/images/items/napoli-woodfire-09.jpg', prep_time_mins = 5, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 2 AND name = 'Iced Peach Espresso Tonic';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 2, 'Classic Tiramisu Jar', 'Desserts', 'Espresso-soaked savoiardi layered with whipped mascarpone and cocoa.', 690, 1, '/assets/images/items/napoli-woodfire-10.jpg', 6, 'Vegetarian', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 2 AND name = 'Classic Tiramisu Jar');
UPDATE menu_items SET category = 'Desserts', description = 'Espresso-soaked savoiardi layered with whipped mascarpone and cocoa.', price = 690, image_url = '/assets/images/items/napoli-woodfire-10.jpg', prep_time_mins = 6, dietary_tags = 'Vegetarian', is_popular = 1 WHERE restaurant_id = 2 AND name = 'Classic Tiramisu Jar';

-- Menu for Karakoram Biryani House (ID 3)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 3, 'Crisp Chicken Samosa (4 Pcs)', 'Starters', 'Flaky handmade pastry stuffed with spiced minced chicken and herbs.', 420, 1, '/assets/images/items/karakoram-biryani-house-01.jpg', 12, 'Halal,Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 3 AND name = 'Crisp Chicken Samosa (4 Pcs)');
UPDATE menu_items SET category = 'Starters', description = 'Flaky handmade pastry stuffed with spiced minced chicken and herbs.', price = 420, image_url = '/assets/images/items/karakoram-biryani-house-01.jpg', prep_time_mins = 12, dietary_tags = 'Halal,Spicy', is_popular = 0 WHERE restaurant_id = 3 AND name = 'Crisp Chicken Samosa (4 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 3, 'Seekh Kebab Bites', 'Starters', 'Charcoal-grilled minced beef skewers with mint chutney.', 650, 1, '/assets/images/items/karakoram-biryani-house-02.jpg', 14, 'Halal,High Protein', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 3 AND name = 'Seekh Kebab Bites');
UPDATE menu_items SET category = 'Starters', description = 'Charcoal-grilled minced beef skewers with mint chutney.', price = 650, image_url = '/assets/images/items/karakoram-biryani-house-02.jpg', prep_time_mins = 14, dietary_tags = 'Halal,High Protein', is_popular = 1 WHERE restaurant_id = 3 AND name = 'Seekh Kebab Bites';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 3, 'Royal Chicken Dum Biryani', 'Mains', 'Aged basmati steamed with saffron, caramelized onion, and tender chicken.', 790, 1, '/assets/images/items/karakoram-biryani-house-03.jpg', 22, 'Halal,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 3 AND name = 'Royal Chicken Dum Biryani');
UPDATE menu_items SET category = 'Mains', description = 'Aged basmati steamed with saffron, caramelized onion, and tender chicken.', price = 790, image_url = '/assets/images/items/karakoram-biryani-house-03.jpg', prep_time_mins = 22, dietary_tags = 'Halal,Chef Special', is_popular = 1 WHERE restaurant_id = 3 AND name = 'Royal Chicken Dum Biryani';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 3, 'Sindhi Mutton Biryani', 'Mains', 'Slow-cooked mutton chunks layered with tangy plum masala and potatoes.', 1290, 1, '/assets/images/items/karakoram-biryani-house-04.jpg', 28, 'Halal,Spicy', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 3 AND name = 'Sindhi Mutton Biryani');
UPDATE menu_items SET category = 'Mains', description = 'Slow-cooked mutton chunks layered with tangy plum masala and potatoes.', price = 1290, image_url = '/assets/images/items/karakoram-biryani-house-04.jpg', prep_time_mins = 28, dietary_tags = 'Halal,Spicy', is_popular = 1 WHERE restaurant_id = 3 AND name = 'Sindhi Mutton Biryani';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 3, 'Smoky Tikka Matka Biryani', 'Mains', 'Clay-pot sealed biryani finished with live charcoal aroma.', 890, 1, '/assets/images/items/karakoram-biryani-house-05.jpg', 24, 'Halal,Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 3 AND name = 'Smoky Tikka Matka Biryani');
UPDATE menu_items SET category = 'Mains', description = 'Clay-pot sealed biryani finished with live charcoal aroma.', price = 890, image_url = '/assets/images/items/karakoram-biryani-house-05.jpg', prep_time_mins = 24, dietary_tags = 'Halal,Spicy', is_popular = 0 WHERE restaurant_id = 3 AND name = 'Smoky Tikka Matka Biryani';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 3, 'Zeera Mint Raita', 'Sides', 'Thick chilled yogurt whisked with roasted cumin and fresh mint.', 180, 1, '/assets/images/items/karakoram-biryani-house-06.jpg', 5, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 3 AND name = 'Zeera Mint Raita');
UPDATE menu_items SET category = 'Sides', description = 'Thick chilled yogurt whisked with roasted cumin and fresh mint.', price = 180, image_url = '/assets/images/items/karakoram-biryani-house-06.jpg', prep_time_mins = 5, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 3 AND name = 'Zeera Mint Raita';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 3, 'Kachumber Crunch Salad', 'Sides', 'Diced cucumber, red onion, tomato, cilantro, and lime chaat masala.', 220, 1, '/assets/images/items/karakoram-biryani-house-07.jpg', 5, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 3 AND name = 'Kachumber Crunch Salad');
UPDATE menu_items SET category = 'Sides', description = 'Diced cucumber, red onion, tomato, cilantro, and lime chaat masala.', price = 220, image_url = '/assets/images/items/karakoram-biryani-house-07.jpg', prep_time_mins = 5, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 3 AND name = 'Kachumber Crunch Salad';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 3, 'Traditional Mango Lassi', 'Drinks', 'Sweet blended Alphonso mango pulp with chilled creamy yogurt.', 380, 1, '/assets/images/items/karakoram-biryani-house-08.jpg', 5, 'Vegetarian,GF', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 3 AND name = 'Traditional Mango Lassi');
UPDATE menu_items SET category = 'Drinks', description = 'Sweet blended Alphonso mango pulp with chilled creamy yogurt.', price = 380, image_url = '/assets/images/items/karakoram-biryani-house-08.jpg', prep_time_mins = 5, dietary_tags = 'Vegetarian,GF', is_popular = 1 WHERE restaurant_id = 3 AND name = 'Traditional Mango Lassi';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 3, 'Kashmiri Pink Chai', 'Drinks', 'Slow-brewed cardamom milk tea topped with crushed pistachios.', 320, 1, '/assets/images/items/karakoram-biryani-house-09.jpg', 7, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 3 AND name = 'Kashmiri Pink Chai');
UPDATE menu_items SET category = 'Drinks', description = 'Slow-brewed cardamom milk tea topped with crushed pistachios.', price = 320, image_url = '/assets/images/items/karakoram-biryani-house-09.jpg', prep_time_mins = 7, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 3 AND name = 'Kashmiri Pink Chai';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 3, 'Warm Gulab Jamun (3 Pcs)', 'Desserts', 'Soft khoya dumplings steeped in rose-cardamom sugar syrup.', 360, 1, '/assets/images/items/karakoram-biryani-house-10.jpg', 6, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 3 AND name = 'Warm Gulab Jamun (3 Pcs)');
UPDATE menu_items SET category = 'Desserts', description = 'Soft khoya dumplings steeped in rose-cardamom sugar syrup.', price = 360, image_url = '/assets/images/items/karakoram-biryani-house-10.jpg', prep_time_mins = 6, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 3 AND name = 'Warm Gulab Jamun (3 Pcs)';

-- Menu for Kuro Sushi Bar (ID 4)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 4, 'Sea Salt Edamame', 'Starters', 'Steamed young soybeans dusted with flaky Maldon sea salt.', 480, 1, '/assets/images/items/kuro-sushi-bar-01.jpg', 8, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 4 AND name = 'Sea Salt Edamame');
UPDATE menu_items SET category = 'Starters', description = 'Steamed young soybeans dusted with flaky Maldon sea salt.', price = 480, image_url = '/assets/images/items/kuro-sushi-bar-01.jpg', prep_time_mins = 8, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 4 AND name = 'Sea Salt Edamame';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 4, 'Crispy Prawn Tempura (5 Pcs)', 'Starters', 'Feather-light battered tiger prawns with warm tentsuyu dip.', 1090, 1, '/assets/images/items/kuro-sushi-bar-02.jpg', 14, 'Halal', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 4 AND name = 'Crispy Prawn Tempura (5 Pcs)');
UPDATE menu_items SET category = 'Starters', description = 'Feather-light battered tiger prawns with warm tentsuyu dip.', price = 1090, image_url = '/assets/images/items/kuro-sushi-bar-02.jpg', prep_time_mins = 14, dietary_tags = 'Halal', is_popular = 1 WHERE restaurant_id = 4 AND name = 'Crispy Prawn Tempura (5 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 4, 'Dragon Roll (8 Pcs)', 'Mains', 'Tempura prawn, cucumber, topped with avocado and unagi glaze.', 1690, 1, '/assets/images/items/kuro-sushi-bar-03.jpg', 18, 'Halal,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 4 AND name = 'Dragon Roll (8 Pcs)');
UPDATE menu_items SET category = 'Mains', description = 'Tempura prawn, cucumber, topped with avocado and unagi glaze.', price = 1690, image_url = '/assets/images/items/kuro-sushi-bar-03.jpg', prep_time_mins = 18, dietary_tags = 'Halal,Chef Special', is_popular = 1 WHERE restaurant_id = 4 AND name = 'Dragon Roll (8 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 4, 'Spicy Salmon Crunch (8 Pcs)', 'Mains', 'Fresh salmon, spicy kewpie mayo, cucumber, and crispy tempura flakes.', 1790, 1, '/assets/images/items/kuro-sushi-bar-04.jpg', 18, 'Halal,Spicy', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 4 AND name = 'Spicy Salmon Crunch (8 Pcs)');
UPDATE menu_items SET category = 'Mains', description = 'Fresh salmon, spicy kewpie mayo, cucumber, and crispy tempura flakes.', price = 1790, image_url = '/assets/images/items/kuro-sushi-bar-04.jpg', prep_time_mins = 18, dietary_tags = 'Halal,Spicy', is_popular = 1 WHERE restaurant_id = 4 AND name = 'Spicy Salmon Crunch (8 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 4, 'Chicken Katsu Curry Box', 'Mains', 'Crispy panko chicken cutlet, jasmine rice, and rich Japanese curry.', 1390, 1, '/assets/images/items/kuro-sushi-bar-05.jpg', 20, 'Halal', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 4 AND name = 'Chicken Katsu Curry Box');
UPDATE menu_items SET category = 'Mains', description = 'Crispy panko chicken cutlet, jasmine rice, and rich Japanese curry.', price = 1390, image_url = '/assets/images/items/kuro-sushi-bar-05.jpg', prep_time_mins = 20, dietary_tags = 'Halal', is_popular = 0 WHERE restaurant_id = 4 AND name = 'Chicken Katsu Curry Box';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 4, 'Miso Tofu Soup', 'Sides', 'Savory dashi broth with silken tofu, wakame seaweed, and scallions.', 420, 1, '/assets/images/items/kuro-sushi-bar-06.jpg', 8, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 4 AND name = 'Miso Tofu Soup');
UPDATE menu_items SET category = 'Sides', description = 'Savory dashi broth with silken tofu, wakame seaweed, and scallions.', price = 420, image_url = '/assets/images/items/kuro-sushi-bar-06.jpg', prep_time_mins = 8, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 4 AND name = 'Miso Tofu Soup';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 4, 'Sesame Seaweed Salad', 'Sides', 'Chilled marinated wakame dressed with toasted sesame oil.', 560, 1, '/assets/images/items/kuro-sushi-bar-07.jpg', 6, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 4 AND name = 'Sesame Seaweed Salad');
UPDATE menu_items SET category = 'Sides', description = 'Chilled marinated wakame dressed with toasted sesame oil.', price = 560, image_url = '/assets/images/items/kuro-sushi-bar-07.jpg', prep_time_mins = 6, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 4 AND name = 'Sesame Seaweed Salad';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 4, 'Yuzu Sparkling Cooler', 'Drinks', 'Bright Japanese yuzu citrus over sparkling mineral water.', 460, 1, '/assets/images/items/kuro-sushi-bar-08.jpg', 4, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 4 AND name = 'Yuzu Sparkling Cooler');
UPDATE menu_items SET category = 'Drinks', description = 'Bright Japanese yuzu citrus over sparkling mineral water.', price = 460, image_url = '/assets/images/items/kuro-sushi-bar-08.jpg', prep_time_mins = 4, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 4 AND name = 'Yuzu Sparkling Cooler';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 4, 'Iced Matcha Oat Latte', 'Drinks', 'Ceremonial-grade Kyoto matcha whisked cold over silky oat milk.', 590, 1, '/assets/images/items/kuro-sushi-bar-09.jpg', 5, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 4 AND name = 'Iced Matcha Oat Latte');
UPDATE menu_items SET category = 'Drinks', description = 'Ceremonial-grade Kyoto matcha whisked cold over silky oat milk.', price = 590, image_url = '/assets/images/items/kuro-sushi-bar-09.jpg', prep_time_mins = 5, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 4 AND name = 'Iced Matcha Oat Latte';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 4, 'Mochi Ice Cream Trio', 'Desserts', 'Soft rice dough shells filled with mango, matcha, and vanilla cream.', 680, 1, '/assets/images/items/kuro-sushi-bar-10.jpg', 4, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 4 AND name = 'Mochi Ice Cream Trio');
UPDATE menu_items SET category = 'Desserts', description = 'Soft rice dough shells filled with mango, matcha, and vanilla cream.', price = 680, image_url = '/assets/images/items/kuro-sushi-bar-10.jpg', prep_time_mins = 4, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 4 AND name = 'Mochi Ice Cream Trio';

-- Menu for Akari Ramen House (ID 5)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 5, 'Pan-Seared Chicken Gyoza', 'Starters', 'Six lacy-bottom dumplings filled with ginger chicken and scallions.', 690, 1, '/assets/images/items/akari-ramen-house-01.jpg', 12, 'Halal', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 5 AND name = 'Pan-Seared Chicken Gyoza');
UPDATE menu_items SET category = 'Starters', description = 'Six lacy-bottom dumplings filled with ginger chicken and scallions.', price = 690, image_url = '/assets/images/items/akari-ramen-house-01.jpg', prep_time_mins = 12, dietary_tags = 'Halal', is_popular = 1 WHERE restaurant_id = 5 AND name = 'Pan-Seared Chicken Gyoza';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 5, 'Karaage Bites', 'Starters', 'Soy-marinated Japanese fried chicken with yuzu pepper mayo.', 760, 1, '/assets/images/items/akari-ramen-house-02.jpg', 14, 'Halal', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 5 AND name = 'Karaage Bites');
UPDATE menu_items SET category = 'Starters', description = 'Soy-marinated Japanese fried chicken with yuzu pepper mayo.', price = 760, image_url = '/assets/images/items/akari-ramen-house-02.jpg', prep_time_mins = 14, dietary_tags = 'Halal', is_popular = 0 WHERE restaurant_id = 5 AND name = 'Karaage Bites';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 5, 'Spicy Miso Chicken Ramen', 'Mains', 'Rich roasted miso broth, springy noodles, ajitama egg, charred chicken.', 1290, 1, '/assets/images/items/akari-ramen-house-03.jpg', 20, 'Halal,Spicy,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 5 AND name = 'Spicy Miso Chicken Ramen');
UPDATE menu_items SET category = 'Mains', description = 'Rich roasted miso broth, springy noodles, ajitama egg, charred chicken.', price = 1290, image_url = '/assets/images/items/akari-ramen-house-03.jpg', prep_time_mins = 20, dietary_tags = 'Halal,Spicy,Chef Special', is_popular = 1 WHERE restaurant_id = 5 AND name = 'Spicy Miso Chicken Ramen';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 5, 'Black Garlic Beef Ramen', 'Mains', 'Deep savory broth, sliced beef brisket, bok choy, and sesame oil.', 1490, 1, '/assets/images/items/akari-ramen-house-04.jpg', 22, 'Halal', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 5 AND name = 'Black Garlic Beef Ramen');
UPDATE menu_items SET category = 'Mains', description = 'Deep savory broth, sliced beef brisket, bok choy, and sesame oil.', price = 1490, image_url = '/assets/images/items/akari-ramen-house-04.jpg', prep_time_mins = 22, dietary_tags = 'Halal', is_popular = 1 WHERE restaurant_id = 5 AND name = 'Black Garlic Beef Ramen';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 5, 'Creamy Sesame Tan Tan Veg', 'Mains', 'Nutty chili sesame broth loaded with shiitake mushrooms and tofu.', 1150, 1, '/assets/images/items/akari-ramen-house-05.jpg', 18, 'Vegan,Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 5 AND name = 'Creamy Sesame Tan Tan Veg');
UPDATE menu_items SET category = 'Mains', description = 'Nutty chili sesame broth loaded with shiitake mushrooms and tofu.', price = 1150, image_url = '/assets/images/items/akari-ramen-house-05.jpg', prep_time_mins = 18, dietary_tags = 'Vegan,Spicy', is_popular = 0 WHERE restaurant_id = 5 AND name = 'Creamy Sesame Tan Tan Veg';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 5, 'Ajitama Soy Eggs (2 Pcs)', 'Sides', 'Jammy soft-boiled eggs marinated overnight in sweet soy.', 320, 1, '/assets/images/items/akari-ramen-house-06.jpg', 4, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 5 AND name = 'Ajitama Soy Eggs (2 Pcs)');
UPDATE menu_items SET category = 'Sides', description = 'Jammy soft-boiled eggs marinated overnight in sweet soy.', price = 320, image_url = '/assets/images/items/akari-ramen-house-06.jpg', prep_time_mins = 4, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 5 AND name = 'Ajitama Soy Eggs (2 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 5, 'Garlic Chili Crisp Bok Choy', 'Sides', 'Wok-charred baby bok choy tossed with toasted garlic and chili.', 490, 1, '/assets/images/items/akari-ramen-house-07.jpg', 8, 'Vegan,Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 5 AND name = 'Garlic Chili Crisp Bok Choy');
UPDATE menu_items SET category = 'Sides', description = 'Wok-charred baby bok choy tossed with toasted garlic and chili.', price = 490, image_url = '/assets/images/items/akari-ramen-house-07.jpg', prep_time_mins = 8, dietary_tags = 'Vegan,Spicy', is_popular = 0 WHERE restaurant_id = 5 AND name = 'Garlic Chili Crisp Bok Choy';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 5, 'Lychee Jasmine Iced Tea', 'Drinks', 'Fragrant cold-brew jasmine tea infused with chilled lychee syrup.', 410, 1, '/assets/images/items/akari-ramen-house-08.jpg', 4, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 5 AND name = 'Lychee Jasmine Iced Tea');
UPDATE menu_items SET category = 'Drinks', description = 'Fragrant cold-brew jasmine tea infused with chilled lychee syrup.', price = 410, image_url = '/assets/images/items/akari-ramen-house-08.jpg', prep_time_mins = 4, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 5 AND name = 'Lychee Jasmine Iced Tea';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 5, 'Ginger Honey Lemonade', 'Drinks', 'Zesty fresh lemon blended with raw ginger root and wildflower honey.', 360, 1, '/assets/images/items/akari-ramen-house-09.jpg', 4, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 5 AND name = 'Ginger Honey Lemonade');
UPDATE menu_items SET category = 'Drinks', description = 'Zesty fresh lemon blended with raw ginger root and wildflower honey.', price = 360, image_url = '/assets/images/items/akari-ramen-house-09.jpg', prep_time_mins = 4, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 5 AND name = 'Ginger Honey Lemonade';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 5, 'Black Sesame Panna Cotta', 'Desserts', 'Silky toasted sesame cream topped with light honey caramel.', 620, 1, '/assets/images/items/akari-ramen-house-10.jpg', 6, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 5 AND name = 'Black Sesame Panna Cotta');
UPDATE menu_items SET category = 'Desserts', description = 'Silky toasted sesame cream topped with light honey caramel.', price = 620, image_url = '/assets/images/items/akari-ramen-house-10.jpg', prep_time_mins = 6, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 5 AND name = 'Black Sesame Panna Cotta';

-- Menu for Smokehouse BBQ Co. (ID 6)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 6, 'Charcoal Malai Boti Skewers', 'Starters', 'Creamy spiced chicken cubes seared over glowing embers.', 780, 1, '/assets/images/items/smokehouse-bbq-co-01.jpg', 16, 'Halal,GF', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 6 AND name = 'Charcoal Malai Boti Skewers');
UPDATE menu_items SET category = 'Starters', description = 'Creamy spiced chicken cubes seared over glowing embers.', price = 780, image_url = '/assets/images/items/smokehouse-bbq-co-01.jpg', prep_time_mins = 16, dietary_tags = 'Halal,GF', is_popular = 1 WHERE restaurant_id = 6 AND name = 'Charcoal Malai Boti Skewers';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 6, 'Smoked Brisket Nachos', 'Starters', 'Tortilla chips piled with pulled brisket, cheddar, jalapeños, salsa.', 950, 1, '/assets/images/items/smokehouse-bbq-co-02.jpg', 14, 'Halal,Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 6 AND name = 'Smoked Brisket Nachos');
UPDATE menu_items SET category = 'Starters', description = 'Tortilla chips piled with pulled brisket, cheddar, jalapeños, salsa.', price = 950, image_url = '/assets/images/items/smokehouse-bbq-co-02.jpg', prep_time_mins = 14, dietary_tags = 'Halal,Spicy', is_popular = 0 WHERE restaurant_id = 6 AND name = 'Smoked Brisket Nachos';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 6, '12-Hour Beef Brisket Platter', 'Mains', 'Low-and-slow oak-smoked brisket with pickles and bourbon-free BBQ.', 2150, 1, '/assets/images/items/smokehouse-bbq-co-03.jpg', 22, 'Halal,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 6 AND name = '12-Hour Beef Brisket Platter');
UPDATE menu_items SET category = 'Mains', description = 'Low-and-slow oak-smoked brisket with pickles and bourbon-free BBQ.', price = 2150, image_url = '/assets/images/items/smokehouse-bbq-co-03.jpg', prep_time_mins = 22, dietary_tags = 'Halal,Chef Special', is_popular = 1 WHERE restaurant_id = 6 AND name = '12-Hour Beef Brisket Platter';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 6, 'Peshawari Chops (4 Pcs)', 'Mains', 'Tender lamb chops marinated in black pepper, ginger, and lemon.', 1950, 1, '/assets/images/items/smokehouse-bbq-co-04.jpg', 24, 'Halal,GF', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 6 AND name = 'Peshawari Chops (4 Pcs)');
UPDATE menu_items SET category = 'Mains', description = 'Tender lamb chops marinated in black pepper, ginger, and lemon.', price = 1950, image_url = '/assets/images/items/smokehouse-bbq-co-04.jpg', prep_time_mins = 24, dietary_tags = 'Halal,GF', is_popular = 1 WHERE restaurant_id = 6 AND name = 'Peshawari Chops (4 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 6, 'Mixed Grill Family Tray', 'Mains', 'Malai boti, beef seekh, lamb chops, tikka quarter, and garlic naan.', 2890, 1, '/assets/images/items/smokehouse-bbq-co-05.jpg', 28, 'Halal,High Protein', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 6 AND name = 'Mixed Grill Family Tray');
UPDATE menu_items SET category = 'Mains', description = 'Malai boti, beef seekh, lamb chops, tikka quarter, and garlic naan.', price = 2890, image_url = '/assets/images/items/smokehouse-bbq-co-05.jpg', prep_time_mins = 28, dietary_tags = 'Halal,High Protein', is_popular = 0 WHERE restaurant_id = 6 AND name = 'Mixed Grill Family Tray';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 6, 'Smoky Cornbread Muffins', 'Sides', 'Golden honey-butter cornbread baked fresh in cast iron.', 360, 1, '/assets/images/items/smokehouse-bbq-co-06.jpg', 10, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 6 AND name = 'Smoky Cornbread Muffins');
UPDATE menu_items SET category = 'Sides', description = 'Golden honey-butter cornbread baked fresh in cast iron.', price = 360, image_url = '/assets/images/items/smokehouse-bbq-co-06.jpg', prep_time_mins = 10, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 6 AND name = 'Smoky Cornbread Muffins';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 6, 'Charred Corn Elote Cup', 'Sides', 'Fire-roasted kernels tossed with lime crema, paprika, and cheese.', 440, 1, '/assets/images/items/smokehouse-bbq-co-07.jpg', 10, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 6 AND name = 'Charred Corn Elote Cup');
UPDATE menu_items SET category = 'Sides', description = 'Fire-roasted kernels tossed with lime crema, paprika, and cheese.', price = 440, image_url = '/assets/images/items/smokehouse-bbq-co-07.jpg', prep_time_mins = 10, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 6 AND name = 'Charred Corn Elote Cup';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 6, 'Smoked Peach Iced Tea', 'Drinks', 'Bold black tea shaken with roasted peach purée and lemon.', 390, 1, '/assets/images/items/smokehouse-bbq-co-08.jpg', 4, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 6 AND name = 'Smoked Peach Iced Tea');
UPDATE menu_items SET category = 'Drinks', description = 'Bold black tea shaken with roasted peach purée and lemon.', price = 390, image_url = '/assets/images/items/smokehouse-bbq-co-08.jpg', prep_time_mins = 4, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 6 AND name = 'Smoked Peach Iced Tea';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 6, 'Classic Fresh Lime Soda', 'Drinks', 'Sparkling chilled soda with fresh lime juice and a pinch of salt.', 260, 1, '/assets/images/items/smokehouse-bbq-co-09.jpg', 3, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 6 AND name = 'Classic Fresh Lime Soda');
UPDATE menu_items SET category = 'Drinks', description = 'Sparkling chilled soda with fresh lime juice and a pinch of salt.', price = 260, image_url = '/assets/images/items/smokehouse-bbq-co-09.jpg', prep_time_mins = 3, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 6 AND name = 'Classic Fresh Lime Soda';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 6, 'Cinnamon Apple Crumble', 'Desserts', 'Baked spiced apples beneath crisp buttery oat streusel.', 580, 1, '/assets/images/items/smokehouse-bbq-co-10.jpg', 8, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 6 AND name = 'Cinnamon Apple Crumble');
UPDATE menu_items SET category = 'Desserts', description = 'Baked spiced apples beneath crisp buttery oat streusel.', price = 580, image_url = '/assets/images/items/smokehouse-bbq-co-10.jpg', prep_time_mins = 8, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 6 AND name = 'Cinnamon Apple Crumble';

-- Menu for Verde Grain & Bowls (ID 7)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 7, 'Whipped Hummus & Crudités', 'Starters', 'Creamy chickpea tahini dip with rainbow carrots and pita chips.', 520, 1, '/assets/images/items/verde-grain-bowls-01.jpg', 8, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 7 AND name = 'Whipped Hummus & Crudités');
UPDATE menu_items SET category = 'Starters', description = 'Creamy chickpea tahini dip with rainbow carrots and pita chips.', price = 520, image_url = '/assets/images/items/verde-grain-bowls-01.jpg', prep_time_mins = 8, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 7 AND name = 'Whipped Hummus & Crudités';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 7, 'Roasted Tomato Basil Soup', 'Starters', 'Slow-roasted heirloom tomatoes blended smooth with fresh basil.', 490, 1, '/assets/images/items/verde-grain-bowls-02.jpg', 10, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 7 AND name = 'Roasted Tomato Basil Soup');
UPDATE menu_items SET category = 'Starters', description = 'Slow-roasted heirloom tomatoes blended smooth with fresh basil.', price = 490, image_url = '/assets/images/items/verde-grain-bowls-02.jpg', prep_time_mins = 10, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 7 AND name = 'Roasted Tomato Basil Soup';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 7, 'Harissa Salmon Power Bowl', 'Mains', 'Baked salmon, tricolor quinoa, avocado, greens, lemon tahini.', 1490, 1, '/assets/images/items/verde-grain-bowls-03.jpg', 18, 'Halal,GF,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 7 AND name = 'Harissa Salmon Power Bowl');
UPDATE menu_items SET category = 'Mains', description = 'Baked salmon, tricolor quinoa, avocado, greens, lemon tahini.', price = 1490, image_url = '/assets/images/items/verde-grain-bowls-03.jpg', prep_time_mins = 18, dietary_tags = 'Halal,GF,Chef Special', is_popular = 1 WHERE restaurant_id = 7 AND name = 'Harissa Salmon Power Bowl';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 7, 'Grilled Chicken Pesto Bowl', 'Mains', 'Herb chicken breast, farro, roasted zucchini, cherry tomatoes, pesto.', 1120, 1, '/assets/images/items/verde-grain-bowls-04.jpg', 16, 'Halal,High Protein', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 7 AND name = 'Grilled Chicken Pesto Bowl');
UPDATE menu_items SET category = 'Mains', description = 'Herb chicken breast, farro, roasted zucchini, cherry tomatoes, pesto.', price = 1120, image_url = '/assets/images/items/verde-grain-bowls-04.jpg', prep_time_mins = 16, dietary_tags = 'Halal,High Protein', is_popular = 1 WHERE restaurant_id = 7 AND name = 'Grilled Chicken Pesto Bowl';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 7, 'Crispy Falafel Mezze Bowl', 'Mains', 'Herbed falafel, tabbouleh, pickled turnip, roasted eggplant, hummus.', 920, 1, '/assets/images/items/verde-grain-bowls-05.jpg', 15, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 7 AND name = 'Crispy Falafel Mezze Bowl');
UPDATE menu_items SET category = 'Mains', description = 'Herbed falafel, tabbouleh, pickled turnip, roasted eggplant, hummus.', price = 920, image_url = '/assets/images/items/verde-grain-bowls-05.jpg', prep_time_mins = 15, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 7 AND name = 'Crispy Falafel Mezze Bowl';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 7, 'Garlic Herb Sweet Potatoes', 'Sides', 'Oven-roasted sweet potato wedges with rosemary sea salt.', 420, 1, '/assets/images/items/verde-grain-bowls-06.jpg', 12, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 7 AND name = 'Garlic Herb Sweet Potatoes');
UPDATE menu_items SET category = 'Sides', description = 'Oven-roasted sweet potato wedges with rosemary sea salt.', price = 420, image_url = '/assets/images/items/verde-grain-bowls-06.jpg', prep_time_mins = 12, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 7 AND name = 'Garlic Herb Sweet Potatoes';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 7, 'Avocado Quinoa Side Cup', 'Sides', 'Fluffy quinoa tossed with diced avocado, lime, and cilantro.', 460, 1, '/assets/images/items/verde-grain-bowls-07.jpg', 6, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 7 AND name = 'Avocado Quinoa Side Cup');
UPDATE menu_items SET category = 'Sides', description = 'Fluffy quinoa tossed with diced avocado, lime, and cilantro.', price = 460, image_url = '/assets/images/items/verde-grain-bowls-07.jpg', prep_time_mins = 6, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 7 AND name = 'Avocado Quinoa Side Cup';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 7, 'Green Detox Cold-Press', 'Drinks', 'Fresh kale, cucumber, green apple, celery, and lemon juice.', 520, 1, '/assets/images/items/verde-grain-bowls-08.jpg', 4, 'Vegan,GF', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 7 AND name = 'Green Detox Cold-Press');
UPDATE menu_items SET category = 'Drinks', description = 'Fresh kale, cucumber, green apple, celery, and lemon juice.', price = 520, image_url = '/assets/images/items/verde-grain-bowls-08.jpg', prep_time_mins = 4, dietary_tags = 'Vegan,GF', is_popular = 1 WHERE restaurant_id = 7 AND name = 'Green Detox Cold-Press';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 7, 'Strawberry Chia Cooler', 'Drinks', 'Light sparkling water with crushed berries and soaked chia seeds.', 410, 1, '/assets/images/items/verde-grain-bowls-09.jpg', 4, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 7 AND name = 'Strawberry Chia Cooler');
UPDATE menu_items SET category = 'Drinks', description = 'Light sparkling water with crushed berries and soaked chia seeds.', price = 410, image_url = '/assets/images/items/verde-grain-bowls-09.jpg', prep_time_mins = 4, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 7 AND name = 'Strawberry Chia Cooler';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 7, 'Berry Chia Parfait', 'Desserts', 'Vanilla Greek yogurt layered with berry compote and nut granola.', 540, 1, '/assets/images/items/verde-grain-bowls-10.jpg', 5, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 7 AND name = 'Berry Chia Parfait');
UPDATE menu_items SET category = 'Desserts', description = 'Vanilla Greek yogurt layered with berry compote and nut granola.', price = 540, image_url = '/assets/images/items/verde-grain-bowls-10.jpg', prep_time_mins = 5, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 7 AND name = 'Berry Chia Parfait';

-- Menu for Velour Dessert Atelier (ID 8)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 8, 'Warm Butter Croissant', 'Starters', 'Flaky 27-layer French pastry baked fresh every morning.', 420, 1, '/assets/images/items/velour-dessert-atelier-01.jpg', 8, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 8 AND name = 'Warm Butter Croissant');
UPDATE menu_items SET category = 'Starters', description = 'Flaky 27-layer French pastry baked fresh every morning.', price = 420, image_url = '/assets/images/items/velour-dessert-atelier-01.jpg', prep_time_mins = 8, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 8 AND name = 'Warm Butter Croissant';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 8, 'Pistachio Almond Biscotti', 'Starters', 'Twice-baked crisp Italian cookies studded with roasted nuts.', 480, 1, '/assets/images/items/velour-dessert-atelier-02.jpg', 5, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 8 AND name = 'Pistachio Almond Biscotti');
UPDATE menu_items SET category = 'Starters', description = 'Twice-baked crisp Italian cookies studded with roasted nuts.', price = 480, image_url = '/assets/images/items/velour-dessert-atelier-02.jpg', prep_time_mins = 5, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 8 AND name = 'Pistachio Almond Biscotti';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 8, 'San Sebastian Cheesecake', 'Mains', 'Caramelized Basque burnt cheesecake with warm Belgian milk chocolate.', 990, 1, '/assets/images/items/velour-dessert-atelier-03.jpg', 8, 'Vegetarian,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 8 AND name = 'San Sebastian Cheesecake');
UPDATE menu_items SET category = 'Mains', description = 'Caramelized Basque burnt cheesecake with warm Belgian milk chocolate.', price = 990, image_url = '/assets/images/items/velour-dessert-atelier-03.jpg', prep_time_mins = 8, dietary_tags = 'Vegetarian,Chef Special', is_popular = 1 WHERE restaurant_id = 8 AND name = 'San Sebastian Cheesecake';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 8, 'Triple Chocolate Fudge Cake', 'Mains', 'Rich dark cocoa sponge finished with glossy ganache layers.', 850, 1, '/assets/images/items/velour-dessert-atelier-04.jpg', 8, 'Vegetarian', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 8 AND name = 'Triple Chocolate Fudge Cake');
UPDATE menu_items SET category = 'Mains', description = 'Rich dark cocoa sponge finished with glossy ganache layers.', price = 850, image_url = '/assets/images/items/velour-dessert-atelier-04.jpg', prep_time_mins = 8, dietary_tags = 'Vegetarian', is_popular = 1 WHERE restaurant_id = 8 AND name = 'Triple Chocolate Fudge Cake';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 8, 'Lotus Biscoff Tres Leches', 'Mains', 'Three-milk soaked sponge topped with whipped cream and Biscoff spread.', 890, 1, '/assets/images/items/velour-dessert-atelier-05.jpg', 8, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 8 AND name = 'Lotus Biscoff Tres Leches');
UPDATE menu_items SET category = 'Mains', description = 'Three-milk soaked sponge topped with whipped cream and Biscoff spread.', price = 890, image_url = '/assets/images/items/velour-dessert-atelier-05.jpg', prep_time_mins = 8, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 8 AND name = 'Lotus Biscoff Tres Leches';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 8, 'Salted Caramel Macarons (4)', 'Sides', 'Crisp almond meringue shells with smooth caramel buttercream.', 720, 1, '/assets/images/items/velour-dessert-atelier-06.jpg', 4, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 8 AND name = 'Salted Caramel Macarons (4)');
UPDATE menu_items SET category = 'Sides', description = 'Crisp almond meringue shells with smooth caramel buttercream.', price = 720, image_url = '/assets/images/items/velour-dessert-atelier-06.jpg', prep_time_mins = 4, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 8 AND name = 'Salted Caramel Macarons (4)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 8, 'Mini Cinnamon Churros', 'Sides', 'Crisp golden dough batons rolled in cinnamon sugar with dip.', 540, 1, '/assets/images/items/velour-dessert-atelier-07.jpg', 10, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 8 AND name = 'Mini Cinnamon Churros');
UPDATE menu_items SET category = 'Sides', description = 'Crisp golden dough batons rolled in cinnamon sugar with dip.', price = 540, image_url = '/assets/images/items/velour-dessert-atelier-07.jpg', prep_time_mins = 10, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 8 AND name = 'Mini Cinnamon Churros';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 8, 'Belgian Hot Chocolate', 'Drinks', 'Thick melted dark couverture whisked with steamed whole milk.', 560, 1, '/assets/images/items/velour-dessert-atelier-08.jpg', 6, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 8 AND name = 'Belgian Hot Chocolate');
UPDATE menu_items SET category = 'Drinks', description = 'Thick melted dark couverture whisked with steamed whole milk.', price = 560, image_url = '/assets/images/items/velour-dessert-atelier-08.jpg', prep_time_mins = 6, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 8 AND name = 'Belgian Hot Chocolate';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 8, 'Iced Vanilla Bean Latte', 'Drinks', 'Double espresso chilled over milk and Madagascar vanilla syrup.', 490, 1, '/assets/images/items/velour-dessert-atelier-09.jpg', 5, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 8 AND name = 'Iced Vanilla Bean Latte');
UPDATE menu_items SET category = 'Drinks', description = 'Double espresso chilled over milk and Madagascar vanilla syrup.', price = 490, image_url = '/assets/images/items/velour-dessert-atelier-09.jpg', prep_time_mins = 5, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 8 AND name = 'Iced Vanilla Bean Latte';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 8, 'Lemon Meringue Tartlet', 'Desserts', 'Tangy lemon curd in buttery shell topped with torched meringue.', 640, 1, '/assets/images/items/velour-dessert-atelier-10.jpg', 6, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 8 AND name = 'Lemon Meringue Tartlet');
UPDATE menu_items SET category = 'Desserts', description = 'Tangy lemon curd in buttery shell topped with torched meringue.', price = 640, image_url = '/assets/images/items/velour-dessert-atelier-10.jpg', prep_time_mins = 6, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 8 AND name = 'Lemon Meringue Tartlet';

-- Menu for Roast & Ritual Cafe (ID 9)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 9, 'Avocado Sourdough Toast', 'Starters', 'Crushed lemon avocado, chili flakes, and sesame on grilled toast.', 790, 1, '/assets/images/items/roast-and-ritual-cafe-01.jpg', 10, 'Vegan', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 9 AND name = 'Avocado Sourdough Toast');
UPDATE menu_items SET category = 'Starters', description = 'Crushed lemon avocado, chili flakes, and sesame on grilled toast.', price = 790, image_url = '/assets/images/items/roast-and-ritual-cafe-01.jpg', prep_time_mins = 10, dietary_tags = 'Vegan', is_popular = 1 WHERE restaurant_id = 9 AND name = 'Avocado Sourdough Toast';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 9, 'Cheesy Spinach Omelette', 'Starters', 'Fluffy three-egg fold with sautéed spinach and aged cheddar.', 680, 1, '/assets/images/items/roast-and-ritual-cafe-02.jpg', 12, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 9 AND name = 'Cheesy Spinach Omelette');
UPDATE menu_items SET category = 'Starters', description = 'Fluffy three-egg fold with sautéed spinach and aged cheddar.', price = 680, image_url = '/assets/images/items/roast-and-ritual-cafe-02.jpg', prep_time_mins = 12, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 9 AND name = 'Cheesy Spinach Omelette';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 9, 'Chicken Pesto Panini', 'Mains', 'Pressed ciabatta with grilled chicken, basil pesto, and mozzarella.', 1050, 1, '/assets/images/items/roast-and-ritual-cafe-03.jpg', 14, 'Halal,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 9 AND name = 'Chicken Pesto Panini');
UPDATE menu_items SET category = 'Mains', description = 'Pressed ciabatta with grilled chicken, basil pesto, and mozzarella.', price = 1050, image_url = '/assets/images/items/roast-and-ritual-cafe-03.jpg', prep_time_mins = 14, dietary_tags = 'Halal,Chef Special', is_popular = 1 WHERE restaurant_id = 9 AND name = 'Chicken Pesto Panini';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 9, 'Smoked Turkey Club', 'Mains', 'Triple-decker toasted sourdough with smoked turkey, egg, and greens.', 1120, 1, '/assets/images/items/roast-and-ritual-cafe-04.jpg', 15, 'Halal', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 9 AND name = 'Smoked Turkey Club');
UPDATE menu_items SET category = 'Mains', description = 'Triple-decker toasted sourdough with smoked turkey, egg, and greens.', price = 1120, image_url = '/assets/images/items/roast-and-ritual-cafe-04.jpg', prep_time_mins = 15, dietary_tags = 'Halal', is_popular = 0 WHERE restaurant_id = 9 AND name = 'Smoked Turkey Club';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 9, 'Berry Brioche French Toast', 'Mains', 'Thick cinnamon brioche with maple syrup and fresh berries.', 890, 1, '/assets/images/items/roast-and-ritual-cafe-05.jpg', 14, 'Vegetarian', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 9 AND name = 'Berry Brioche French Toast');
UPDATE menu_items SET category = 'Mains', description = 'Thick cinnamon brioche with maple syrup and fresh berries.', price = 890, image_url = '/assets/images/items/roast-and-ritual-cafe-05.jpg', prep_time_mins = 14, dietary_tags = 'Vegetarian', is_popular = 1 WHERE restaurant_id = 9 AND name = 'Berry Brioche French Toast';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 9, 'Herb Potato Hash Browns', 'Sides', 'Crisp golden shredded potatoes seasoned with thyme and sea salt.', 380, 1, '/assets/images/items/roast-and-ritual-cafe-06.jpg', 10, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 9 AND name = 'Herb Potato Hash Browns');
UPDATE menu_items SET category = 'Sides', description = 'Crisp golden shredded potatoes seasoned with thyme and sea salt.', price = 380, image_url = '/assets/images/items/roast-and-ritual-cafe-06.jpg', prep_time_mins = 10, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 9 AND name = 'Herb Potato Hash Browns';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 9, 'Seasonal Fruit Cup', 'Sides', 'Fresh cut melon, kiwi, berries, and honey mint glaze.', 420, 1, '/assets/images/items/roast-and-ritual-cafe-07.jpg', 5, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 9 AND name = 'Seasonal Fruit Cup');
UPDATE menu_items SET category = 'Sides', description = 'Fresh cut melon, kiwi, berries, and honey mint glaze.', price = 420, image_url = '/assets/images/items/roast-and-ritual-cafe-07.jpg', prep_time_mins = 5, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 9 AND name = 'Seasonal Fruit Cup';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 9, 'Spanish Iced Latte', 'Drinks', 'Bold double espresso poured over chilled milk and condensed cream.', 540, 1, '/assets/images/items/roast-and-ritual-cafe-08.jpg', 4, 'Vegetarian', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 9 AND name = 'Spanish Iced Latte');
UPDATE menu_items SET category = 'Drinks', description = 'Bold double espresso poured over chilled milk and condensed cream.', price = 540, image_url = '/assets/images/items/roast-and-ritual-cafe-08.jpg', prep_time_mins = 4, dietary_tags = 'Vegetarian', is_popular = 1 WHERE restaurant_id = 9 AND name = 'Spanish Iced Latte';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 9, 'Hazelnut Cold Brew', 'Drinks', '18-hour slow-steeped dark roast with roasted hazelnut syrup.', 510, 1, '/assets/images/items/roast-and-ritual-cafe-09.jpg', 4, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 9 AND name = 'Hazelnut Cold Brew');
UPDATE menu_items SET category = 'Drinks', description = '18-hour slow-steeped dark roast with roasted hazelnut syrup.', price = 510, image_url = '/assets/images/items/roast-and-ritual-cafe-09.jpg', prep_time_mins = 4, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 9 AND name = 'Hazelnut Cold Brew';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 9, 'Dark Choco Chip Cookie', 'Desserts', 'Thick bakery-style sea-salted cookie with molten chocolate chunks.', 390, 1, '/assets/images/items/roast-and-ritual-cafe-10.jpg', 6, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 9 AND name = 'Dark Choco Chip Cookie');
UPDATE menu_items SET category = 'Desserts', description = 'Thick bakery-style sea-salted cookie with molten chocolate chunks.', price = 390, image_url = '/assets/images/items/roast-and-ritual-cafe-10.jpg', prep_time_mins = 6, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 9 AND name = 'Dark Choco Chip Cookie';

-- Menu for Spice Route Karahi (ID 10)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 10, 'Aloo Pakora Platter', 'Starters', 'Crispy gram-flour fritters with spiced potatoes, onion, and chutney.', 390, 1, '/assets/images/items/spice-route-karahi-01.jpg', 12, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 10 AND name = 'Aloo Pakora Platter');
UPDATE menu_items SET category = 'Starters', description = 'Crispy gram-flour fritters with spiced potatoes, onion, and chutney.', price = 390, image_url = '/assets/images/items/spice-route-karahi-01.jpg', prep_time_mins = 12, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 10 AND name = 'Aloo Pakora Platter';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 10, 'Chapli Kebab (2 Pcs)', 'Starters', 'Pan-seared spiced beef patties with crushed coriander and tomato.', 680, 1, '/assets/images/items/spice-route-karahi-02.jpg', 15, 'Halal,Spicy', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 10 AND name = 'Chapli Kebab (2 Pcs)');
UPDATE menu_items SET category = 'Starters', description = 'Pan-seared spiced beef patties with crushed coriander and tomato.', price = 680, image_url = '/assets/images/items/spice-route-karahi-02.jpg', prep_time_mins = 15, dietary_tags = 'Halal,Spicy', is_popular = 1 WHERE restaurant_id = 10 AND name = 'Chapli Kebab (2 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 10, 'Desi Chicken Shinwari Karahi', 'Mains', 'Bone-in chicken wok-tossed with fresh tomatoes, green chili, ginger.', 1890, 1, '/assets/images/items/spice-route-karahi-03.jpg', 26, 'Halal,Spicy,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 10 AND name = 'Desi Chicken Shinwari Karahi');
UPDATE menu_items SET category = 'Mains', description = 'Bone-in chicken wok-tossed with fresh tomatoes, green chili, ginger.', price = 1890, image_url = '/assets/images/items/spice-route-karahi-03.jpg', prep_time_mins = 26, dietary_tags = 'Halal,Spicy,Chef Special', is_popular = 1 WHERE restaurant_id = 10 AND name = 'Desi Chicken Shinwari Karahi';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 10, 'Mutton Makhni Handi', 'Mains', 'Slow-simmered mutton in buttery tomato-cashew cream gravy.', 2450, 1, '/assets/images/items/spice-route-karahi-04.jpg', 30, 'Halal', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 10 AND name = 'Mutton Makhni Handi');
UPDATE menu_items SET category = 'Mains', description = 'Slow-simmered mutton in buttery tomato-cashew cream gravy.', price = 2450, image_url = '/assets/images/items/spice-route-karahi-04.jpg', prep_time_mins = 30, dietary_tags = 'Halal', is_popular = 1 WHERE restaurant_id = 10 AND name = 'Mutton Makhni Handi';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 10, 'Daal Makhni Tadka', 'Mains', 'Overnight black lentils finished with smoked ghee and cream swirl.', 890, 1, '/assets/images/items/spice-route-karahi-05.jpg', 20, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 10 AND name = 'Daal Makhni Tadka');
UPDATE menu_items SET category = 'Mains', description = 'Overnight black lentils finished with smoked ghee and cream swirl.', price = 890, image_url = '/assets/images/items/spice-route-karahi-05.jpg', prep_time_mins = 20, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 10 AND name = 'Daal Makhni Tadka';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 10, 'Garlic Roghni Naan (2 Pcs)', 'Sides', 'Tandoor-baked leavened flatbread brushed with garlic butter.', 260, 1, '/assets/images/items/spice-route-karahi-06.jpg', 8, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 10 AND name = 'Garlic Roghni Naan (2 Pcs)');
UPDATE menu_items SET category = 'Sides', description = 'Tandoor-baked leavened flatbread brushed with garlic butter.', price = 260, image_url = '/assets/images/items/spice-route-karahi-06.jpg', prep_time_mins = 8, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 10 AND name = 'Garlic Roghni Naan (2 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 10, 'Pudina Chutney & Pickles', 'Sides', 'Refreshing green mint-coriander chutney with mixed desi achar.', 190, 1, '/assets/images/items/spice-route-karahi-07.jpg', 4, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 10 AND name = 'Pudina Chutney & Pickles');
UPDATE menu_items SET category = 'Sides', description = 'Refreshing green mint-coriander chutney with mixed desi achar.', price = 190, image_url = '/assets/images/items/spice-route-karahi-07.jpg', prep_time_mins = 4, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 10 AND name = 'Pudina Chutney & Pickles';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 10, 'Salted Zeera Lassi', 'Drinks', 'Chilled savory yogurt drink seasoned with roasted cumin and black salt.', 320, 1, '/assets/images/items/spice-route-karahi-08.jpg', 4, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 10 AND name = 'Salted Zeera Lassi');
UPDATE menu_items SET category = 'Drinks', description = 'Chilled savory yogurt drink seasoned with roasted cumin and black salt.', price = 320, image_url = '/assets/images/items/spice-route-karahi-08.jpg', prep_time_mins = 4, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 10 AND name = 'Salted Zeera Lassi';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 10, 'Rose Rooh Afza Sharbat', 'Drinks', 'Traditional chilled rose milk refresher topped with basil seeds.', 290, 1, '/assets/images/items/spice-route-karahi-09.jpg', 4, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 10 AND name = 'Rose Rooh Afza Sharbat');
UPDATE menu_items SET category = 'Drinks', description = 'Traditional chilled rose milk refresher topped with basil seeds.', price = 290, image_url = '/assets/images/items/spice-route-karahi-09.jpg', prep_time_mins = 4, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 10 AND name = 'Rose Rooh Afza Sharbat';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 10, 'Shahi Kheer Bowl', 'Desserts', 'Slow-reduced cardamom rice pudding garnished with almonds and silver.', 460, 1, '/assets/images/items/spice-route-karahi-10.jpg', 6, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 10 AND name = 'Shahi Kheer Bowl');
UPDATE menu_items SET category = 'Desserts', description = 'Slow-reduced cardamom rice pudding garnished with almonds and silver.', price = 460, image_url = '/assets/images/items/spice-route-karahi-10.jpg', prep_time_mins = 6, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 10 AND name = 'Shahi Kheer Bowl';

-- Menu for Bao & Wok Kitchen (ID 11)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 11, 'Crispy Spring Rolls (4 Pcs)', 'Starters', 'Glass-noodle and cabbage rolls served with sweet chili dip.', 490, 1, '/assets/images/items/bao-and-wok-kitchen-01.jpg', 10, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 11 AND name = 'Crispy Spring Rolls (4 Pcs)');
UPDATE menu_items SET category = 'Starters', description = 'Glass-noodle and cabbage rolls served with sweet chili dip.', price = 490, image_url = '/assets/images/items/bao-and-wok-kitchen-01.jpg', prep_time_mins = 10, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 11 AND name = 'Crispy Spring Rolls (4 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 11, 'Fluffy Chicken Gua Bao (2)', 'Starters', 'Steamed pillowy buns stuffed with glazed chicken and pickled slaw.', 760, 1, '/assets/images/items/bao-and-wok-kitchen-02.jpg', 14, 'Halal', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 11 AND name = 'Fluffy Chicken Gua Bao (2)');
UPDATE menu_items SET category = 'Starters', description = 'Steamed pillowy buns stuffed with glazed chicken and pickled slaw.', price = 760, image_url = '/assets/images/items/bao-and-wok-kitchen-02.jpg', prep_time_mins = 14, dietary_tags = 'Halal', is_popular = 1 WHERE restaurant_id = 11 AND name = 'Fluffy Chicken Gua Bao (2)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 11, 'Kung Pao Chicken Wok', 'Mains', 'Diced chicken, roasted peanuts, bell peppers, dried red chilies.', 1290, 1, '/assets/images/items/bao-and-wok-kitchen-03.jpg', 18, 'Halal,Spicy,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 11 AND name = 'Kung Pao Chicken Wok');
UPDATE menu_items SET category = 'Mains', description = 'Diced chicken, roasted peanuts, bell peppers, dried red chilies.', price = 1290, image_url = '/assets/images/items/bao-and-wok-kitchen-03.jpg', prep_time_mins = 18, dietary_tags = 'Halal,Spicy,Chef Special', is_popular = 1 WHERE restaurant_id = 11 AND name = 'Kung Pao Chicken Wok';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 11, 'Mongolian Crispy Beef', 'Mains', 'Caramelized crispy beef strips with scallions over steamed rice.', 1490, 1, '/assets/images/items/bao-and-wok-kitchen-04.jpg', 20, 'Halal', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 11 AND name = 'Mongolian Crispy Beef');
UPDATE menu_items SET category = 'Mains', description = 'Caramelized crispy beef strips with scallions over steamed rice.', price = 1490, image_url = '/assets/images/items/bao-and-wok-kitchen-04.jpg', prep_time_mins = 20, dietary_tags = 'Halal', is_popular = 1 WHERE restaurant_id = 11 AND name = 'Mongolian Crispy Beef';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 11, 'Egg Fried Rice Special', 'Mains', 'High-flame wok-tossed jasmine rice with egg, peas, and soy sesame.', 790, 1, '/assets/images/items/bao-and-wok-kitchen-05.jpg', 14, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 11 AND name = 'Egg Fried Rice Special');
UPDATE menu_items SET category = 'Mains', description = 'High-flame wok-tossed jasmine rice with egg, peas, and soy sesame.', price = 790, image_url = '/assets/images/items/bao-and-wok-kitchen-05.jpg', prep_time_mins = 14, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 11 AND name = 'Egg Fried Rice Special';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 11, 'Hot & Sour Soup Bowl', 'Sides', 'Bold peppery broth with tofu ribbons, mushrooms, and bamboo shoots.', 520, 1, '/assets/images/items/bao-and-wok-kitchen-06.jpg', 10, 'Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 11 AND name = 'Hot & Sour Soup Bowl');
UPDATE menu_items SET category = 'Sides', description = 'Bold peppery broth with tofu ribbons, mushrooms, and bamboo shoots.', price = 520, image_url = '/assets/images/items/bao-and-wok-kitchen-06.jpg', prep_time_mins = 10, dietary_tags = 'Spicy', is_popular = 0 WHERE restaurant_id = 11 AND name = 'Hot & Sour Soup Bowl';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 11, 'Chili Oil Cucumber Smash', 'Sides', 'Chilled crushed cucumbers drenched in black vinegar and chili oil.', 410, 1, '/assets/images/items/bao-and-wok-kitchen-07.jpg', 6, 'Vegan,Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 11 AND name = 'Chili Oil Cucumber Smash');
UPDATE menu_items SET category = 'Sides', description = 'Chilled crushed cucumbers drenched in black vinegar and chili oil.', price = 410, image_url = '/assets/images/items/bao-and-wok-kitchen-07.jpg', prep_time_mins = 6, dietary_tags = 'Vegan,Spicy', is_popular = 0 WHERE restaurant_id = 11 AND name = 'Chili Oil Cucumber Smash';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 11, 'Mango Passion Spritz', 'Drinks', 'Tropical mango and tart passion fruit topped with crisp soda.', 420, 1, '/assets/images/items/bao-and-wok-kitchen-08.jpg', 4, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 11 AND name = 'Mango Passion Spritz');
UPDATE menu_items SET category = 'Drinks', description = 'Tropical mango and tart passion fruit topped with crisp soda.', price = 420, image_url = '/assets/images/items/bao-and-wok-kitchen-08.jpg', prep_time_mins = 4, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 11 AND name = 'Mango Passion Spritz';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 11, 'Iced Oolong Citrus Tea', 'Drinks', 'Smooth roasted oolong chilled with sweet orange peel.', 380, 1, '/assets/images/items/bao-and-wok-kitchen-09.jpg', 4, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 11 AND name = 'Iced Oolong Citrus Tea');
UPDATE menu_items SET category = 'Drinks', description = 'Smooth roasted oolong chilled with sweet orange peel.', price = 380, image_url = '/assets/images/items/bao-and-wok-kitchen-09.jpg', prep_time_mins = 4, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 11 AND name = 'Iced Oolong Citrus Tea';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 11, 'Honey Sesame Banana Bites', 'Desserts', 'Crisp caramelized banana tossed in warm honey and toasted sesame.', 510, 1, '/assets/images/items/bao-and-wok-kitchen-10.jpg', 8, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 11 AND name = 'Honey Sesame Banana Bites');
UPDATE menu_items SET category = 'Desserts', description = 'Crisp caramelized banana tossed in warm honey and toasted sesame.', price = 510, image_url = '/assets/images/items/bao-and-wok-kitchen-10.jpg', prep_time_mins = 8, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 11 AND name = 'Honey Sesame Banana Bites';

-- Menu for Saffron Taco Lab (ID 12)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 12, 'Fresh Guacamole & Totopos', 'Starters', 'Chunky lime avocado smashed fresh with warm salted corn chips.', 680, 1, '/assets/images/items/saffron-taco-lab-01.jpg', 8, 'Vegan,GF', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 12 AND name = 'Fresh Guacamole & Totopos');
UPDATE menu_items SET category = 'Starters', description = 'Chunky lime avocado smashed fresh with warm salted corn chips.', price = 680, image_url = '/assets/images/items/saffron-taco-lab-01.jpg', prep_time_mins = 8, dietary_tags = 'Vegan,GF', is_popular = 1 WHERE restaurant_id = 12 AND name = 'Fresh Guacamole & Totopos';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 12, 'Loaded Queso Fundido', 'Starters', 'Melted Oaxaca-style cheese with roasted poblanos and tortilla scoops.', 740, 1, '/assets/images/items/saffron-taco-lab-02.jpg', 12, 'Vegetarian,Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 12 AND name = 'Loaded Queso Fundido');
UPDATE menu_items SET category = 'Starters', description = 'Melted Oaxaca-style cheese with roasted poblanos and tortilla scoops.', price = 740, image_url = '/assets/images/items/saffron-taco-lab-02.jpg', prep_time_mins = 12, dietary_tags = 'Vegetarian,Spicy', is_popular = 0 WHERE restaurant_id = 12 AND name = 'Loaded Queso Fundido';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 12, 'Birria Beef Tacos (3 Pcs)', 'Mains', 'Slow-braised spiced beef folded with melted cheese and dipping broth.', 1390, 1, '/assets/images/items/saffron-taco-lab-03.jpg', 18, 'Halal,Spicy,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 12 AND name = 'Birria Beef Tacos (3 Pcs)');
UPDATE menu_items SET category = 'Mains', description = 'Slow-braised spiced beef folded with melted cheese and dipping broth.', price = 1390, image_url = '/assets/images/items/saffron-taco-lab-03.jpg', prep_time_mins = 18, dietary_tags = 'Halal,Spicy,Chef Special', is_popular = 1 WHERE restaurant_id = 12 AND name = 'Birria Beef Tacos (3 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 12, 'Chipotle Chicken Burrito', 'Mains', 'Loaded flour tortilla with smoky chicken, black beans, rice, crema.', 1190, 1, '/assets/images/items/saffron-taco-lab-04.jpg', 16, 'Halal,Spicy', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 12 AND name = 'Chipotle Chicken Burrito');
UPDATE menu_items SET category = 'Mains', description = 'Loaded flour tortilla with smoky chicken, black beans, rice, crema.', price = 1190, image_url = '/assets/images/items/saffron-taco-lab-04.jpg', prep_time_mins = 16, dietary_tags = 'Halal,Spicy', is_popular = 1 WHERE restaurant_id = 12 AND name = 'Chipotle Chicken Burrito';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 12, 'Charred Corn & Bean Quesadilla', 'Mains', 'Toasted tortilla filled with smoky corn, pinto beans, and cheddar.', 920, 1, '/assets/images/items/saffron-taco-lab-05.jpg', 14, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 12 AND name = 'Charred Corn & Bean Quesadilla');
UPDATE menu_items SET category = 'Mains', description = 'Toasted tortilla filled with smoky corn, pinto beans, and cheddar.', price = 920, image_url = '/assets/images/items/saffron-taco-lab-05.jpg', prep_time_mins = 14, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 12 AND name = 'Charred Corn & Bean Quesadilla';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 12, 'Cilantro Lime Rice Cup', 'Sides', 'Bright fluffy rice finished with fresh lime zest and cilantro.', 360, 1, '/assets/images/items/saffron-taco-lab-06.jpg', 8, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 12 AND name = 'Cilantro Lime Rice Cup');
UPDATE menu_items SET category = 'Sides', description = 'Bright fluffy rice finished with fresh lime zest and cilantro.', price = 360, image_url = '/assets/images/items/saffron-taco-lab-06.jpg', prep_time_mins = 8, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 12 AND name = 'Cilantro Lime Rice Cup';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 12, 'Pico de Gallo & Salsa Verde', 'Sides', 'House duo of fresh tomato salsa and roasted tomatillo verde.', 290, 1, '/assets/images/items/saffron-taco-lab-07.jpg', 5, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 12 AND name = 'Pico de Gallo & Salsa Verde');
UPDATE menu_items SET category = 'Sides', description = 'House duo of fresh tomato salsa and roasted tomatillo verde.', price = 290, image_url = '/assets/images/items/saffron-taco-lab-07.jpg', prep_time_mins = 5, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 12 AND name = 'Pico de Gallo & Salsa Verde';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 12, 'Hibiscus Agua Fresca', 'Drinks', 'Chilled floral hibiscus tea sweetened lightly with lime.', 380, 1, '/assets/images/items/saffron-taco-lab-08.jpg', 4, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 12 AND name = 'Hibiscus Agua Fresca');
UPDATE menu_items SET category = 'Drinks', description = 'Chilled floral hibiscus tea sweetened lightly with lime.', price = 380, image_url = '/assets/images/items/saffron-taco-lab-08.jpg', prep_time_mins = 4, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 12 AND name = 'Hibiscus Agua Fresca';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 12, 'Creamy Cinnamon Horchata', 'Drinks', 'Silky chilled rice-cinnamon drink poured over ice.', 420, 1, '/assets/images/items/saffron-taco-lab-09.jpg', 5, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 12 AND name = 'Creamy Cinnamon Horchata');
UPDATE menu_items SET category = 'Drinks', description = 'Silky chilled rice-cinnamon drink poured over ice.', price = 420, image_url = '/assets/images/items/saffron-taco-lab-09.jpg', prep_time_mins = 5, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 12 AND name = 'Creamy Cinnamon Horchata';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 12, 'Dulce de Leche Churros', 'Desserts', 'Crisp Spanish churros served warm with caramel dipping sauce.', 590, 1, '/assets/images/items/saffron-taco-lab-10.jpg', 9, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 12 AND name = 'Dulce de Leche Churros');
UPDATE menu_items SET category = 'Desserts', description = 'Crisp Spanish churros served warm with caramel dipping sauce.', price = 590, image_url = '/assets/images/items/saffron-taco-lab-10.jpg', prep_time_mins = 9, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 12 AND name = 'Dulce de Leche Churros';

-- Menu for Cedar Mezze Grill (ID 13)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 13, 'Smoky Baba Ghanoush', 'Starters', 'Charred eggplant purée swirled with olive oil, lemon, and pomegranate.', 560, 1, '/assets/images/items/cedar-mezze-grill-01.jpg', 10, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 13 AND name = 'Smoky Baba Ghanoush');
UPDATE menu_items SET category = 'Starters', description = 'Charred eggplant purée swirled with olive oil, lemon, and pomegranate.', price = 560, image_url = '/assets/images/items/cedar-mezze-grill-01.jpg', prep_time_mins = 10, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 13 AND name = 'Smoky Baba Ghanoush';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 13, 'Spinach & Feta Sambousek', 'Starters', 'Crisp golden pastry pockets stuffed with herbed feta and greens.', 590, 1, '/assets/images/items/cedar-mezze-grill-02.jpg', 12, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 13 AND name = 'Spinach & Feta Sambousek');
UPDATE menu_items SET category = 'Starters', description = 'Crisp golden pastry pockets stuffed with herbed feta and greens.', price = 590, image_url = '/assets/images/items/cedar-mezze-grill-02.jpg', prep_time_mins = 12, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 13 AND name = 'Spinach & Feta Sambousek';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 13, 'Chargrilled Chicken Shawarma', 'Mains', 'Garlic toum, pickled turnip, and tender spit-roast chicken in warm pita.', 890, 1, '/assets/images/items/cedar-mezze-grill-03.jpg', 15, 'Halal,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 13 AND name = 'Chargrilled Chicken Shawarma');
UPDATE menu_items SET category = 'Mains', description = 'Garlic toum, pickled turnip, and tender spit-roast chicken in warm pita.', price = 890, image_url = '/assets/images/items/cedar-mezze-grill-03.jpg', prep_time_mins = 15, dietary_tags = 'Halal,Chef Special', is_popular = 1 WHERE restaurant_id = 13 AND name = 'Chargrilled Chicken Shawarma';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 13, 'Lamb Kofta Platter', 'Mains', 'Juicy spiced lamb kofta skewers with saffron rice and grilled tomato.', 1590, 1, '/assets/images/items/cedar-mezze-grill-04.jpg', 22, 'Halal,GF', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 13 AND name = 'Lamb Kofta Platter');
UPDATE menu_items SET category = 'Mains', description = 'Juicy spiced lamb kofta skewers with saffron rice and grilled tomato.', price = 1590, image_url = '/assets/images/items/cedar-mezze-grill-04.jpg', prep_time_mins = 22, dietary_tags = 'Halal,GF', is_popular = 1 WHERE restaurant_id = 13 AND name = 'Lamb Kofta Platter';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 13, 'Halloumi & Fattoush Plate', 'Mains', 'Golden seared halloumi over sumac greens with toasted pita chips.', 1080, 1, '/assets/images/items/cedar-mezze-grill-05.jpg', 14, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 13 AND name = 'Halloumi & Fattoush Plate');
UPDATE menu_items SET category = 'Mains', description = 'Golden seared halloumi over sumac greens with toasted pita chips.', price = 1080, image_url = '/assets/images/items/cedar-mezze-grill-05.jpg', prep_time_mins = 14, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 13 AND name = 'Halloumi & Fattoush Plate';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 13, 'Garlic Toum & Pita Basket', 'Sides', 'Warm fluffy pita breads served with whipped Lebanese garlic sauce.', 340, 1, '/assets/images/items/cedar-mezze-grill-06.jpg', 6, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 13 AND name = 'Garlic Toum & Pita Basket');
UPDATE menu_items SET category = 'Sides', description = 'Warm fluffy pita breads served with whipped Lebanese garlic sauce.', price = 340, image_url = '/assets/images/items/cedar-mezze-grill-06.jpg', prep_time_mins = 6, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 13 AND name = 'Garlic Toum & Pita Basket';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 13, 'Herb Tabbouleh Salad', 'Sides', 'Bright parsley, mint, tomato, and bulgur tossed in lemon olive oil.', 440, 1, '/assets/images/items/cedar-mezze-grill-07.jpg', 7, 'Vegan', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 13 AND name = 'Herb Tabbouleh Salad');
UPDATE menu_items SET category = 'Sides', description = 'Bright parsley, mint, tomato, and bulgur tossed in lemon olive oil.', price = 440, image_url = '/assets/images/items/cedar-mezze-grill-07.jpg', prep_time_mins = 7, dietary_tags = 'Vegan', is_popular = 0 WHERE restaurant_id = 13 AND name = 'Herb Tabbouleh Salad';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 13, 'Fresh Pomegranate Mint Cooler', 'Drinks', 'Ruby pomegranate juice muddled with mint and sparkling fizz.', 430, 1, '/assets/images/items/cedar-mezze-grill-08.jpg', 4, 'Vegan,GF', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 13 AND name = 'Fresh Pomegranate Mint Cooler');
UPDATE menu_items SET category = 'Drinks', description = 'Ruby pomegranate juice muddled with mint and sparkling fizz.', price = 430, image_url = '/assets/images/items/cedar-mezze-grill-08.jpg', prep_time_mins = 4, dietary_tags = 'Vegan,GF', is_popular = 1 WHERE restaurant_id = 13 AND name = 'Fresh Pomegranate Mint Cooler';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 13, 'Classic Mint Lemonade', 'Drinks', 'Zesty crushed whole-lemon refresher blended silky with fresh mint.', 340, 1, '/assets/images/items/cedar-mezze-grill-09.jpg', 4, 'Vegan,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 13 AND name = 'Classic Mint Lemonade');
UPDATE menu_items SET category = 'Drinks', description = 'Zesty crushed whole-lemon refresher blended silky with fresh mint.', price = 340, image_url = '/assets/images/items/cedar-mezze-grill-09.jpg', prep_time_mins = 4, dietary_tags = 'Vegan,GF', is_popular = 0 WHERE restaurant_id = 13 AND name = 'Classic Mint Lemonade';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 13, 'Pistachio Baklava (3 Pcs)', 'Desserts', 'Crisp honeyed phyllo layers packed with roasted green pistachios.', 650, 1, '/assets/images/items/cedar-mezze-grill-10.jpg', 5, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 13 AND name = 'Pistachio Baklava (3 Pcs)');
UPDATE menu_items SET category = 'Desserts', description = 'Crisp honeyed phyllo layers packed with roasted green pistachios.', price = 650, image_url = '/assets/images/items/cedar-mezze-grill-10.jpg', prep_time_mins = 5, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 13 AND name = 'Pistachio Baklava (3 Pcs)';

-- Menu for Golden Crisp Chicken (ID 14)
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 14, 'Garlic Parm Chicken Bites', 'Starters', 'Popcorn chicken bites tossed in warm garlic butter and parmesan.', 580, 1, '/assets/images/items/golden-crisp-chicken-01.jpg', 12, 'Halal', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 14 AND name = 'Garlic Parm Chicken Bites');
UPDATE menu_items SET category = 'Starters', description = 'Popcorn chicken bites tossed in warm garlic butter and parmesan.', price = 580, image_url = '/assets/images/items/golden-crisp-chicken-01.jpg', prep_time_mins = 12, dietary_tags = 'Halal', is_popular = 0 WHERE restaurant_id = 14 AND name = 'Garlic Parm Chicken Bites';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 14, 'Spicy Korean Tenders (4)', 'Starters', 'Crisp buttermilk tenders brushed with sweet-spicy gochujang glaze.', 790, 1, '/assets/images/items/golden-crisp-chicken-02.jpg', 14, 'Halal,Spicy', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 14 AND name = 'Spicy Korean Tenders (4)');
UPDATE menu_items SET category = 'Starters', description = 'Crisp buttermilk tenders brushed with sweet-spicy gochujang glaze.', price = 790, image_url = '/assets/images/items/golden-crisp-chicken-02.jpg', prep_time_mins = 14, dietary_tags = 'Halal,Spicy', is_popular = 1 WHERE restaurant_id = 14 AND name = 'Spicy Korean Tenders (4)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 14, 'Golden Crunch Box (3 Pcs)', 'Mains', 'Three double-breaded bone-in pieces with garlic dip, slaw, and roll.', 1150, 1, '/assets/images/items/golden-crisp-chicken-03.jpg', 18, 'Halal,Chef Special', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 14 AND name = 'Golden Crunch Box (3 Pcs)');
UPDATE menu_items SET category = 'Mains', description = 'Three double-breaded bone-in pieces with garlic dip, slaw, and roll.', price = 1150, image_url = '/assets/images/items/golden-crisp-chicken-03.jpg', prep_time_mins = 18, dietary_tags = 'Halal,Chef Special', is_popular = 1 WHERE restaurant_id = 14 AND name = 'Golden Crunch Box (3 Pcs)';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 14, 'Honey Butter Chicken Stack', 'Mains', 'Crispy breast fillet, pickles, house slaw, and warm honey butter.', 860, 1, '/assets/images/items/golden-crisp-chicken-04.jpg', 15, 'Halal', 1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 14 AND name = 'Honey Butter Chicken Stack');
UPDATE menu_items SET category = 'Mains', description = 'Crispy breast fillet, pickles, house slaw, and warm honey butter.', price = 860, image_url = '/assets/images/items/golden-crisp-chicken-04.jpg', prep_time_mins = 15, dietary_tags = 'Halal', is_popular = 1 WHERE restaurant_id = 14 AND name = 'Honey Butter Chicken Stack';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 14, 'Fiery Peri-Peri Wrap', 'Mains', 'Crunchy tenders, spicy peri-peri sauce, lettuce, cheddar in tortilla.', 740, 1, '/assets/images/items/golden-crisp-chicken-05.jpg', 13, 'Halal,Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 14 AND name = 'Fiery Peri-Peri Wrap');
UPDATE menu_items SET category = 'Mains', description = 'Crunchy tenders, spicy peri-peri sauce, lettuce, cheddar in tortilla.', price = 740, image_url = '/assets/images/items/golden-crisp-chicken-05.jpg', prep_time_mins = 13, dietary_tags = 'Halal,Spicy', is_popular = 0 WHERE restaurant_id = 14 AND name = 'Fiery Peri-Peri Wrap';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 14, 'Creamy Homestyle Coleslaw', 'Sides', 'Crisp shaved cabbage and carrot tossed in tangy sweet mayo.', 260, 1, '/assets/images/items/golden-crisp-chicken-06.jpg', 5, 'Vegetarian,GF', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 14 AND name = 'Creamy Homestyle Coleslaw');
UPDATE menu_items SET category = 'Sides', description = 'Crisp shaved cabbage and carrot tossed in tangy sweet mayo.', price = 260, image_url = '/assets/images/items/golden-crisp-chicken-06.jpg', prep_time_mins = 5, dietary_tags = 'Vegetarian,GF', is_popular = 0 WHERE restaurant_id = 14 AND name = 'Creamy Homestyle Coleslaw';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 14, 'Cajun Crinkle Fries', 'Sides', 'Extra-crispy crinkle-cut fries dusted with smoky Cajun spice.', 380, 1, '/assets/images/items/golden-crisp-chicken-07.jpg', 8, 'Vegan,Spicy', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 14 AND name = 'Cajun Crinkle Fries');
UPDATE menu_items SET category = 'Sides', description = 'Extra-crispy crinkle-cut fries dusted with smoky Cajun spice.', price = 380, image_url = '/assets/images/items/golden-crisp-chicken-07.jpg', prep_time_mins = 8, dietary_tags = 'Vegan,Spicy', is_popular = 0 WHERE restaurant_id = 14 AND name = 'Cajun Crinkle Fries';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 14, 'Strawberry Cream Shake', 'Drinks', 'Chilled berry ice cream shake topped with silky whipped cream.', 490, 1, '/assets/images/items/golden-crisp-chicken-08.jpg', 5, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 14 AND name = 'Strawberry Cream Shake');
UPDATE menu_items SET category = 'Drinks', description = 'Chilled berry ice cream shake topped with silky whipped cream.', price = 490, image_url = '/assets/images/items/golden-crisp-chicken-08.jpg', prep_time_mins = 5, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 14 AND name = 'Strawberry Cream Shake';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 14, 'Chilled Iced Cola Float', 'Drinks', 'Classic fizzy cola topped with a scoop of vanilla bean ice cream.', 380, 1, '/assets/images/items/golden-crisp-chicken-09.jpg', 4, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 14 AND name = 'Chilled Iced Cola Float');
UPDATE menu_items SET category = 'Drinks', description = 'Classic fizzy cola topped with a scoop of vanilla bean ice cream.', price = 380, image_url = '/assets/images/items/golden-crisp-chicken-09.jpg', prep_time_mins = 4, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 14 AND name = 'Chilled Iced Cola Float';
INSERT INTO menu_items (restaurant_id, name, category, description, price, is_available, image_url, prep_time_mins, dietary_tags, is_popular)
SELECT 14, 'Warm Oreo Lava Cup', 'Desserts', 'Crushed cookies baked over molten chocolate ganache center.', 540, 1, '/assets/images/items/golden-crisp-chicken-10.jpg', 9, 'Vegetarian', 0
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = 14 AND name = 'Warm Oreo Lava Cup');
UPDATE menu_items SET category = 'Desserts', description = 'Crushed cookies baked over molten chocolate ganache center.', price = 540, image_url = '/assets/images/items/golden-crisp-chicken-10.jpg', prep_time_mins = 9, dietary_tags = 'Vegetarian', is_popular = 0 WHERE restaurant_id = 14 AND name = 'Warm Oreo Lava Cup';

-- 6. Seed 28 customer reviews (idempotent)
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 1, @u_ayesha, 'Ayesha Tariq', 5, 'Double Ember Smash Burger', 'Crispy lacy edges on the smash patties and the house sauce ties everything together. Arrived piping hot in 22 minutes!'
WHERE @u_ayesha IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 1 AND user_id = @u_ayesha AND dish_name = 'Double Ember Smash Burger');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 1, @u_bilal, 'Bilal Ahmed', 5, 'Smoked Wings (6 Pcs)', 'Great smoky crust without drowning in sauce. Easily my go-to late-night burger spot in Gulberg.'
WHERE @u_bilal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 1 AND user_id = @u_bilal AND dish_name = 'Smoked Wings (6 Pcs)');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 2, @u_zainab, 'Zainab Malik', 5, 'Woodfire Margherita DOC', 'Proper blistered Neapolitan crust and fresh basil aroma right out of the box. Worth every rupee.'
WHERE @u_zainab IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 2 AND user_id = @u_zainab AND dish_name = 'Woodfire Margherita DOC');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 2, @u_ayesha, 'Ayesha Tariq', 4, 'Classic Tiramisu Jar', 'The Diavola pizza had awesome chili honey heat. Tiramisu was rich and balanced, just wish delivery was 5 minutes quicker.'
WHERE @u_ayesha IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 2 AND user_id = @u_ayesha AND dish_name = 'Classic Tiramisu Jar');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 3, @u_bilal, 'Bilal Ahmed', 5, 'Royal Chicken Dum Biryani', 'Long fragrant basmati grains, balanced spice, and generous chicken pieces. Raita came chilled and sealed neatly.'
WHERE @u_bilal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 3 AND user_id = @u_bilal AND dish_name = 'Royal Chicken Dum Biryani');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 3, @u_zainab, 'Zainab Malik', 4, 'Sindhi Mutton Biryani', 'Authentic plum tang and very tender mutton. Definitely ordering again for Sunday family lunch.'
WHERE @u_zainab IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 3 AND user_id = @u_zainab AND dish_name = 'Sindhi Mutton Biryani');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 4, @u_ayesha, 'Ayesha Tariq', 5, 'Dragon Roll (8 Pcs)', 'Super fresh ingredients, neat rolling, and the unagi glaze wasn\'t overly sweet. Packaging looked premium.'
WHERE @u_ayesha IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 4 AND user_id = @u_ayesha AND dish_name = 'Dragon Roll (8 Pcs)');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 4, @u_zainab, 'Zainab Malik', 4, 'Spicy Salmon Crunch (8 Pcs)', 'Great crunch texture and solid portions. Extra pickled ginger would make it a 5.'
WHERE @u_zainab IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 4 AND user_id = @u_zainab AND dish_name = 'Spicy Salmon Crunch (8 Pcs)');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 5, @u_bilal, 'Bilal Ahmed', 5, 'Spicy Miso Chicken Ramen', 'Broth arrived separately in a leakproof container so noodles stayed bouncy! Deep savory flavor.'
WHERE @u_bilal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 5 AND user_id = @u_bilal AND dish_name = 'Spicy Miso Chicken Ramen');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 5, @u_ayesha, 'Ayesha Tariq', 4, 'Pan-Seared Chicken Gyoza', 'Dumplings were tender with great ginger aroma. Pairing with the chili oil bok choy was perfect.'
WHERE @u_ayesha IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 5 AND user_id = @u_ayesha AND dish_name = 'Pan-Seared Chicken Gyoza');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 6, @u_zainab, 'Zainab Malik', 5, '12-Hour Beef Brisket Platter', 'Smoky bark and melt-in-mouth tenderness. Best authentic BBQ platter around Johar Town.'
WHERE @u_zainab IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 6 AND user_id = @u_zainab AND dish_name = '12-Hour Beef Brisket Platter');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 6, @u_bilal, 'Bilal Ahmed', 4, 'Peshawari Chops (4 Pcs)', 'Well-charred chops with classic pepper kick. Cornbread muffins were a delicious bonus.'
WHERE @u_bilal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 6 AND user_id = @u_bilal AND dish_name = 'Peshawari Chops (4 Pcs)');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 7, @u_ayesha, 'Ayesha Tariq', 5, 'Harissa Salmon Power Bowl', 'Fresh greens, perfectly flaked salmon, and that lemon tahini dressing makes healthy eating genuinely craveable.'
WHERE @u_ayesha IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 7 AND user_id = @u_ayesha AND dish_name = 'Harissa Salmon Power Bowl');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 7, @u_zainab, 'Zainab Malik', 5, 'Green Detox Cold-Press', 'Clean flavors, zero ice dilution, and crisp sweet potato wedges on the side.'
WHERE @u_zainab IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 7 AND user_id = @u_zainab AND dish_name = 'Green Detox Cold-Press');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 8, @u_zainab, 'Zainab Malik', 5, 'San Sebastian Cheesecake', 'Custardy center with the burnt top nailed properly. Warm chocolate pour-over took it over the top.'
WHERE @u_zainab IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 8 AND user_id = @u_zainab AND dish_name = 'San Sebastian Cheesecake');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 8, @u_ayesha, 'Ayesha Tariq', 5, 'Lotus Biscoff Tres Leches', 'Lotus Tres Leches stayed light and not overly sugary. Neat dessert box for gifting too.'
WHERE @u_ayesha IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 8 AND user_id = @u_ayesha AND dish_name = 'Lotus Biscoff Tres Leches');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 9, @u_bilal, 'Bilal Ahmed', 5, 'Spanish Iced Latte', 'Smooth double shot with zero bitterness. Paired with the Chicken Pesto Panini makes my daily WFH lunch.'
WHERE @u_bilal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 9 AND user_id = @u_bilal AND dish_name = 'Spanish Iced Latte');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 9, @u_ayesha, 'Ayesha Tariq', 4, 'Berry Brioche French Toast', 'Fluffy brioche and real berries. Loved the crispy hash browns on the side.'
WHERE @u_ayesha IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 9 AND user_id = @u_ayesha AND dish_name = 'Berry Brioche French Toast');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 10, @u_bilal, 'Bilal Ahmed', 5, 'Desi Chicken Shinwari Karahi', 'No artificial gravy — real tomato, ginger, and green chili heat just like a proper Food Street wok.'
WHERE @u_bilal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 10 AND user_id = @u_bilal AND dish_name = 'Desi Chicken Shinwari Karahi');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 10, @u_zainab, 'Zainab Malik', 4, 'Daal Makhni Tadka', 'Creamy smoked lentil depth and soft roghni naan delivered warm in foil.'
WHERE @u_zainab IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 10 AND user_id = @u_zainab AND dish_name = 'Daal Makhni Tadka');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 11, @u_ayesha, 'Ayesha Tariq', 5, 'Kung Pao Chicken Wok', 'Glossy sauce, crunchy peanuts, and crisp veggies instead of soggy stir-fry. Big portions too!'
WHERE @u_ayesha IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 11 AND user_id = @u_ayesha AND dish_name = 'Kung Pao Chicken Wok');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 11, @u_bilal, 'Bilal Ahmed', 4, 'Fluffy Chicken Gua Bao (2)', 'Soft steamed buns and tangy slaw balanced the savory glaze nicely.'
WHERE @u_bilal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 11 AND user_id = @u_bilal AND dish_name = 'Fluffy Chicken Gua Bao (2)');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 12, @u_zainab, 'Zainab Malik', 5, 'Birria Beef Tacos (3 Pcs)', 'Crispy cheesy shells and deeply spiced consommé dip. Finally proper birria in Lahore!'
WHERE @u_zainab IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 12 AND user_id = @u_zainab AND dish_name = 'Birria Beef Tacos (3 Pcs)');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 12, @u_ayesha, 'Ayesha Tariq', 4, 'Fresh Guacamole & Totopos', 'Chunky bright guac and fresh hibiscus drink. Slightly spicy for kids, awesome for adults.'
WHERE @u_ayesha IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 12 AND user_id = @u_ayesha AND dish_name = 'Fresh Guacamole & Totopos');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 13, @u_bilal, 'Bilal Ahmed', 5, 'Chargrilled Chicken Shawarma', 'Whipped garlic toum is addictive and the pita holds up cleanly without getting soggy.'
WHERE @u_bilal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 13 AND user_id = @u_bilal AND dish_name = 'Chargrilled Chicken Shawarma');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 13, @u_zainab, 'Zainab Malik', 5, 'Pistachio Baklava (3 Pcs)', 'Crisp flaky baklava with generous green pistachios and balanced honey syrup.'
WHERE @u_zainab IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 13 AND user_id = @u_zainab AND dish_name = 'Pistachio Baklava (3 Pcs)');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 14, @u_ayesha, 'Ayesha Tariq', 4, 'Golden Crunch Box (3 Pcs)', 'Ridiculously crunchy coating that stayed crisp through delivery. Great value meal.'
WHERE @u_ayesha IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 14 AND user_id = @u_ayesha AND dish_name = 'Golden Crunch Box (3 Pcs)');
INSERT INTO reviews (restaurant_id, user_id, reviewer_name, rating, dish_name, comment)
SELECT 14, @u_bilal, 'Bilal Ahmed', 5, 'Spicy Korean Tenders (4)', 'Sweet-spicy gochujang glaze coats every bite. Cajun crinkle fries were super fresh.'
WHERE @u_bilal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reviews WHERE restaurant_id = 14 AND user_id = @u_bilal AND dish_name = 'Spicy Korean Tenders (4)');

-- 7. Sync restaurants.rating from live reviews average
UPDATE restaurants r JOIN (SELECT restaurant_id, ROUND(AVG(rating), 1) AS avg_r FROM reviews GROUP BY restaurant_id) rv   ON rv.restaurant_id = r.restaurant_id SET r.rating = rv.avg_r;

-- Verify counts
SELECT COUNT(*) AS total_restaurants FROM restaurants;
SELECT COUNT(*) AS total_menu_items FROM menu_items;
SELECT COUNT(*) AS total_reviews FROM reviews;