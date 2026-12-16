-- Apply after 004_insight_allowances.sql.
CREATE TABLE IF NOT EXISTS jazzbook_plan_catalog (
 id TINYINT UNSIGNED PRIMARY KEY,
 revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
 payload JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS jazzbook_stripe_prices (
 live_mode TINYINT(1) NOT NULL,
 quote_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 stripe_price VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 PRIMARY KEY (live_mode,quote_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS jazzbook_billing (
 user_id BIGINT UNSIGNED NOT NULL,
 live_mode TINYINT(1) NOT NULL,
 PRIMARY KEY (user_id,live_mode),
 stripe_customer VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
 stripe_subscription VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
 tier ENUM('pro','premium') NULL,
 status VARCHAR(24) NULL,
 period_end BIGINT UNSIGNED NULL,
 monthly_price INT UNSIGNED NULL,
 cancel_at_end TINYINT(1) NOT NULL DEFAULT 0,
 last_refresh BIGINT UNSIGNED NOT NULL DEFAULT 0,
 checkout_intent JSON NULL,
 CONSTRAINT jazzbook_billing_owner FOREIGN KEY (user_id) REFERENCES jazzbook_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Preserve explicitly assigned Pro accounts that had unlimited access under schema 4.
UPDATE jazzbook_user_access a
JOIN jazzbook_subscriptions p ON p.id=1
JOIN jazzbook_meta m ON m.name='schema' AND CAST(m.value AS UNSIGNED)=4
SET a.plan='unlimited', a.revision=a.revision+1
WHERE a.plan='pro' AND p.pro_daily=-1;

UPDATE jazzbook_meta SET value=GREATEST(value,5) WHERE name='schema';
