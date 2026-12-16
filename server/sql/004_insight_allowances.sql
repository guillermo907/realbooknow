-- Import after 003_users_usage.sql in the existing Jazzbook database.
ALTER TABLE jazzbook_user_access MODIFY plan ENUM('free','pro','unlimited') NOT NULL DEFAULT 'free';
CREATE TABLE IF NOT EXISTS jazzbook_subscriptions (
 id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
 revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
 free_daily INT NOT NULL DEFAULT 1,
 pro_daily INT NOT NULL DEFAULT -1,
 updated_by BIGINT UNSIGNED NULL,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT IGNORE INTO jazzbook_subscriptions(id) VALUES(1);
CREATE TABLE IF NOT EXISTS jazzbook_insight_songs (
 user_id BIGINT UNSIGNED NOT NULL,
 usage_day DATE NOT NULL,
 song_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,usage_day,song_key),
 KEY jazzbook_insight_retention(usage_day),
 CONSTRAINT jazzbook_insight_owner FOREIGN KEY(user_id) REFERENCES jazzbook_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
UPDATE jazzbook_meta SET value=GREATEST(value,4) WHERE name='schema';
