-- Apply after 006_paddle_billing.sql. One-time purchases remain independent
-- of recurring Paddle subscriptions and are isolated by environment.
CREATE TABLE IF NOT EXISTS jazzbook_paddle_lifetime (
 user_id BIGINT UNSIGNED NOT NULL,
 environment ENUM('sandbox','live') NOT NULL,
 paddle_transaction VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 paddle_customer VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
 plan ENUM('lifetime_core') NOT NULL DEFAULT 'lifetime_core',
 purchased_at BIGINT UNSIGNED NOT NULL,
 features_snapshot BIGINT UNSIGNED NOT NULL,
 PRIMARY KEY (user_id,environment),
 UNIQUE KEY jazzbook_lifetime_transaction (environment,paddle_transaction),
 CONSTRAINT jazzbook_lifetime_owner FOREIGN KEY (user_id) REFERENCES jazzbook_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

UPDATE jazzbook_meta SET value=GREATEST(value,7) WHERE name='schema';
