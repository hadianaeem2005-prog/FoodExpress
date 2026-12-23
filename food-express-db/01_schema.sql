CREATE DATABASE IF NOT EXISTS food_express_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE food_express_db;

-- 1. Users (Customers, Restaurant Owners, Riders, Admins)
CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(30) NOT NULL DEFAULT '',
  phone_normalized VARCHAR(30) DEFAULT NULL UNIQUE,
  password_hash VARCHAR(255) DEFAULT NULL,
  role ENUM('customer', 'restaurant', 'rider', 'admin') NOT NULL DEFAULT 'customer',
  delivery_address VARCHAR(255) DEFAULT NULL,
  is_online TINYINT(1) NOT NULL DEFAULT 1,
  auth_provider ENUM('local', 'google') NOT NULL DEFAULT 'local',
  google_id VARCHAR(255) DEFAULT NULL UNIQUE,
  email_verified_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 1b. Email Verification & Password Reset Codes (6-digit, 10-minute expiry)
CREATE TABLE IF NOT EXISTS auth_codes (
  code_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  email VARCHAR(150) NOT NULL,
  purpose ENUM('email_verify', 'password_reset') NOT NULL,
  code_hash VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  used_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_auth_codes_lookup (email, purpose, used_at),
  CONSTRAINT fk_auth_codes_user FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE
);

-- 1c. Failed Auth Rate Limiting
CREATE TABLE IF NOT EXISTS auth_attempts (
  attempt_id INT AUTO_INCREMENT PRIMARY KEY,
  identifier VARCHAR(190) NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  attempt_type ENUM('login', 'code') NOT NULL,
  failed_count INT NOT NULL DEFAULT 0,
  locked_until DATETIME DEFAULT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_auth_attempt (identifier, ip_address, attempt_type)
);

-- 2. Restaurants
CREATE TABLE IF NOT EXISTS restaurants (
  restaurant_id INT AUTO_INCREMENT PRIMARY KEY,
  owner_id INT DEFAULT NULL,
  name VARCHAR(150) NOT NULL,
  cuisine VARCHAR(100) NOT NULL,
  area_name VARCHAR(100) NOT NULL DEFAULT 'Lahore',
  address VARCHAR(255) NOT NULL,
  rating DECIMAL(2,1) NOT NULL DEFAULT 4.5,
  delivery_time_mins INT NOT NULL DEFAULT 30,
  delivery_fee INT NOT NULL DEFAULT 150,
  is_open TINYINT(1) NOT NULL DEFAULT 1,
  approval_status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Approved',
  image_url VARCHAR(500) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_restaurants_owner FOREIGN KEY (owner_id) REFERENCES users(user_id)
    ON DELETE SET NULL
);

-- 3. Menu Items
CREATE TABLE IF NOT EXISTS menu_items (
  item_id INT AUTO_INCREMENT PRIMARY KEY,
  restaurant_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(80) NOT NULL,
  description VARCHAR(255) DEFAULT NULL,
  price INT NOT NULL,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  image_url VARCHAR(500) DEFAULT NULL,
  prep_time_mins INT NOT NULL DEFAULT 20,
  dietary_tags VARCHAR(200) NOT NULL DEFAULT '',
  is_popular TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_menu_restaurant FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id)
    ON DELETE CASCADE
);

-- 4. Riders
CREATE TABLE IF NOT EXISTS riders (
  rider_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  zone VARCHAR(100) NOT NULL DEFAULT 'Gulberg III, Lahore',
  vehicle_info VARCHAR(100) NOT NULL DEFAULT 'Honda CD-70',
  rating DECIMAL(2,1) NOT NULL DEFAULT 4.9,
  is_online TINYINT(1) NOT NULL DEFAULT 1,
  approval_status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Approved',
  CONSTRAINT fk_riders_user FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE
);

-- 5. Orders
CREATE TABLE IF NOT EXISTS orders (
  order_id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  restaurant_id INT NOT NULL,
  rider_id INT DEFAULT NULL,
  delivery_address VARCHAR(255) NOT NULL,
  payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash on Delivery',
  subtotal INT NOT NULL DEFAULT 0,
  delivery_fee INT NOT NULL DEFAULT 150,
  total_amount INT NOT NULL,
  status ENUM(
    'Placed',
    'Confirmed',
    'Preparing',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
    'Rejected'
  ) NOT NULL DEFAULT 'Placed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES users(user_id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_orders_restaurant FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_orders_rider FOREIGN KEY (rider_id) REFERENCES riders(rider_id)
    ON DELETE SET NULL
);

-- 6. Order Items
CREATE TABLE IF NOT EXISTS order_items (
  order_item_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  item_id INT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price INT NOT NULL,
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(order_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_order_items_item FOREIGN KEY (item_id) REFERENCES menu_items(item_id)
    ON DELETE RESTRICT
);

-- 7. Reviews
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
  CONSTRAINT fk_reviews_restaurant FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE
);