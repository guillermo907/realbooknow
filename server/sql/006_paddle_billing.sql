-- Apply after 005_billing.sql. Paddle Billing (merchant of record) records.
-- Sandbox and live rows are separate; only verified webhooks write here.
CREATE TABLE IF NOT EXISTS jazzbook_paddle_billing (
 user_id BIGINT UNSIGNED NOT NULL,
 environment ENUM('sandbox','live') NOT NULL,
 PRIMARY KEY (user_id,environment),
 paddle_customer VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
 paddle_subscription VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
 tier ENUM('pro','premium') NULL,
 status VARCHAR(24) NULL,
 period_end BIGINT UNSIGNED NULL,
 cancel_at_end TINYINT(1) NOT NULL DEFAULT 0,
 last_event_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
 UNIQUE KEY jazzbook_paddle_customer (environment,paddle_customer),
 CONSTRAINT jazzbook_paddle_owner FOREIGN KEY (user_id) REFERENCES jazzbook_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Webhook idempotency: Paddle retries deliveries, each event applies once.
CREATE TABLE IF NOT EXISTS jazzbook_paddle_events (
 event_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
 environment ENUM('sandbox','live') NOT NULL,
 event_type VARCHAR(64) NOT NULL,
 occurred_at BIGINT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

UPDATE jazzbook_meta SET value=GREATEST(value,6) WHERE name='schema';
