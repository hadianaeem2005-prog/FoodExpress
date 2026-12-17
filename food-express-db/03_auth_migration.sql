-- Auth & Security Migration for FoodExpress
-- Run this in phpMyAdmin on your existing food_express_db database.

ALTER TABLE users
  MODIFY COLUMN phone VARCHAR(30) NOT NULL DEFAULT '',
  MODIFY COLUMN password_hash VARCHAR(255) DEFAULT NULL,
  ADD COLUMN phone_normalized VARCHAR(30) DEFAULT NULL AFTER phone,
  ADD COLUMN auth_provider ENUM('local', 'google') NOT NULL DEFAULT 'local' AFTER is_online,
  ADD COLUMN google_id VARCHAR(255) DEFAULT NULL AFTER auth_provider,
  ADD COLUMN email_verified_at DATETIME DEFAULT NULL AFTER google_id,
  ADD UNIQUE KEY uq_users_phone_normalized (phone_normalized),
  ADD UNIQUE KEY uq_users_google_id (google_id);

-- Mark pre-existing users as verified so existing accounts continue working
UPDATE users
SET email_verified_at = NOW()
WHERE email_verified_at IS NULL;

-- Backfill normalized Pakistani 03XX phones cleanly for existing valid records
UPDATE users
SET phone_normalized = CONCAT('+92', SUBSTRING(REPLACE(REPLACE(phone, '-', ''), ' ', ''), 2))
WHERE phone_normalized IS NULL
  AND REPLACE(REPLACE(phone, '-', ''), ' ', '') REGEXP '^03[0-9]{9}$';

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
